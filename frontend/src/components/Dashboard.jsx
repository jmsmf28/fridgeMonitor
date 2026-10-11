import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, clearToken, isAdmin } from '../api';
import TemperatureChart from './TemperatureChart';
import AddFridgeForm from './AddFridgeForm';
import PairFridgeForm from './PairFridgeForm';
import WhatsAppSettings from './WhatsAppSettings';
import RestaurantProfile from './RestaurantProfile';
import BillingPanel from './BillingPanel';
import SubscriptionGate from './SubscriptionGate';

const POLL_INTERVAL_MS = 30 * 1000; // atualização "quase em tempo real" por polling
                                     // (substituir por WebSockets ao escalar — ver README)

// Estado resumido de uma arca + grupo para a visão "agrupada".
function statusFor(device, logs) {
  const latest = logs?.[logs.length - 1];
  if (!latest) return { label: 'Sem dados', tone: 'neutral', group: 'sem-dados' };

  const minutesAgo = (Date.now() - new Date(latest.recorded_at)) / 60000;
  if (minutesAgo > 10) return { label: 'Offline', tone: 'warning', group: 'atencao' };
  if (!latest.is_valid) return { label: 'Leitura inválida', tone: 'warning', group: 'atencao' };
  if (latest.temperature > device.max_temp || latest.temperature < device.min_temp) {
    return { label: `${latest.temperature}°C — fora do limite`, tone: 'danger', group: 'alerta' };
  }
  return { label: `${latest.temperature}°C`, tone: 'ok', group: 'ok' };
}

// Metadados dos grupos (ordem de exibição: problemas primeiro)
const GROUPS = [
  { key: 'alerta', title: 'Em alerta' },
  { key: 'atencao', title: 'Precisam de atenção' },
  { key: 'sem-dados', title: 'Sem dados' },
  { key: 'ok', title: 'Dentro dos limites' },
];

const fmtTime = (d) => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

// "há X min" a partir de um timestamp
function timeAgo(ts) {
  const mins = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return 'há instantes';
  if (mins === 1) return 'há 1 min';
  if (mins < 60) return `há ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h === 1) return 'há 1 h';
  return `há ${h} h`;
}

export default function Dashboard() {
  const [devices, setDevices] = useState([]);
  const [logsByDevice, setLogsByDevice] = useState({});
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  // Preenchido quando o backend responde 402: a subscrição expirou. Em vez de
  // mostrar o dashboard vazio, mostramos o convite para ativar o plano.
  const [gated, setGated] = useState(null);
  const navigate = useNavigate();

  const loadDevices = useCallback(async () => {
    try {
      const list = await api.getDevices();
      setDevices(list);
      setGated(null);

      const logsEntries = await Promise.all(
        list.map(async (device) => [device.id, await api.getLogs(device.id, 60)])
      );
      setLogsByDevice(Object.fromEntries(logsEntries));
      setLastUpdated(new Date());
    } catch (err) {
      if (err.code === 'SUBSCRIPTION_INACTIVE') {
        setGated(err.subscription || {});
      } else {
        setError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    loadDevices();
    const interval = setInterval(loadDevices, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadDevices]);

  function handleLogout() {
    clearToken();
    navigate('/login');
  }

  if (gated) {
    return (
      <SubscriptionGate state={gated} onLogout={handleLogout} onRetry={loadDevices} />
    );
  }

  async function handleDownloadReport(device) {
    setError('');
    try {
      const now = new Date();
      const blob = await api.downloadDeviceReport(device.id, now.getMonth() + 1, now.getFullYear());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `registo-temperaturas-${device.name}-${now.getFullYear()}-${now.getMonth() + 1}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  // ---- Derivados ----
  const statuses = Object.fromEntries(devices.map((d) => [d.id, statusFor(d, logsByDevice[d.id])]));

  const total = devices.length;
  const online = devices.filter((d) => statuses[d.id].group === 'ok').length;
  const inAlert = devices.filter((d) => statuses[d.id].group === 'alerta').length;
  // Última leitura entre todas as arcas (timestamp mais recente)
  const latestTs = devices.reduce((max, d) => {
    const logs = logsByDevice[d.id] || [];
    const last = logs[logs.length - 1]?.recorded_at;
    return last && (!max || new Date(last) > new Date(max)) ? last : max;
  }, null);

  // Agrupar por estado mantendo a ordem definida
  const groups = GROUPS.map((g) => ({
    ...g,
    devices: devices.filter((d) => statuses[d.id].group === g.key),
  })).filter((g) => g.devices.length > 0);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="title-block">
          <h1>As tuas arcas frigoríficas</h1>
          <p className="light-sub">Monitorização de temperatura em tempo real · conformidade HACCP</p>
        </div>
        <div className="header-actions">
          {lastUpdated && (
            <span className="last-updated">Atualizado às {fmtTime(lastUpdated)}</span>
          )}
          <button className="ghost-button" onClick={loadDevices} title="Atualizar agora">
            ↻ Atualizar
          </button>
          <WhatsAppSettings />
          <RestaurantProfile />
          <Link className="ghost-button" to="/forgot-password" title="Alterar a minha password">
            🔑 Alterar password
          </Link>
          {isAdmin() && (
            <Link className="ghost-button" to="/admin">🛠 Painel Admin</Link>
          )}
          <button className="ghost-button" onClick={handleLogout}>Sair</button>
        </div>
      </header>

      <BillingPanel />

      {/* Stat cards */}
      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-icon">🧊</span>
          <div>
            <div className="stat-value">{total}</div>
            <div className="stat-label">Total de arcas</div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-ok">✓</span>
          <div>
            <div className="stat-value">{online}</div>
            <div className="stat-label">Em linha</div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-danger">⚠</span>
          <div>
            <div className="stat-value">{inAlert}</div>
            <div className="stat-label">Em alerta</div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-warning">🕒</span>
          <div>
            <div className="stat-value">{latestTs ? fmtTime(new Date(latestTs)) : '—'}</div>
            <div className="stat-label">Última leitura</div>
          </div>
        </div>
      </div>

      <div className="add-fridge-row">
        <PairFridgeForm onPaired={loadDevices} />
        <AddFridgeForm onCreated={loadDevices} />
      </div>

      {error && <p className="error-text">{error}</p>}

      {devices.length === 0 && !error && <p>Ainda não tens nenhuma arca registada.</p>}

      {groups.map((group) => {
        const dotTone = group.key === 'ok' ? 'tone-ok' : group.key === 'atencao' ? 'tone-warning' : group.key === 'alerta' ? 'tone-danger' : 'tone-neutral';
        return (
          <section key={group.key} className="device-group">
            <h3 className="group-title">
              <span className={`group-dot ${dotTone}`} />
              {group.title}
              <span className="group-count">· {group.devices.length}</span>
            </h3>
            <div className="device-grid">
              {group.devices.map((device) => {
                const status = statuses[device.id];
                const logs = logsByDevice[device.id] || [];
                const latest = logs[logs.length - 1];
                return (
                  <article key={device.id} className={`device-card tone-${status.tone}`}>
                    <div className="device-card-header">
                      <h2>{device.name}</h2>
                      <span className={`status-pill tone-${status.tone}`}>
                        <span className="dot" /> {status.label}
                      </span>
                    </div>
                    <p className="device-range">
                      {device.device_type === 'freezer' ? 'Congelação' : 'Refrigeração'} · Limite: {device.min_temp}°C a {device.max_temp}°C
                    </p>
                    <p className="last-read">
                      Última leitura: {latest ? timeAgo(latest.recorded_at) : '—'}
                    </p>
                    <div className="mini-chart">
                      <TemperatureChart
                        logs={logs}
                        minTemp={device.min_temp}
                        maxTemp={device.max_temp}
                      />
                    </div>
                    <button className="ghost-button pdf-button" onClick={() => handleDownloadReport(device)}>
                      📄 Registo HACCP (PDF do mês)
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
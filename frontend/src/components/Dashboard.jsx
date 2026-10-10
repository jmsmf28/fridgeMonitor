import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, clearToken } from '../api';
import TemperatureChart from './TemperatureChart';
import AddFridgeForm from './AddFridgeForm';
import WhatsAppSettings from './WhatsAppSettings';

const POLL_INTERVAL_MS = 30 * 1000; // atualização "quase em tempo real" por polling
                                     // (substituir por WebSockets ao escalar — ver README)

export default function Dashboard() {
  const [devices, setDevices] = useState([]);
  const [logsByDevice, setLogsByDevice] = useState({});
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadDevices = useCallback(async () => {
    try {
      const list = await api.getDevices();
      setDevices(list);

      const logsEntries = await Promise.all(
        list.map(async (device) => [device.id, await api.getLogs(device.id, 60)])
      );
      setLogsByDevice(Object.fromEntries(logsEntries));
    } catch (err) {
      setError(err.message);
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

  function statusFor(device) {
    const logs = logsByDevice[device.id] || [];
    const latest = logs[logs.length - 1];
    if (!latest) return { label: 'Sem dados', tone: 'neutral' };

    const minutesAgo = (Date.now() - new Date(latest.recorded_at)) / 60000;
    if (minutesAgo > 10) return { label: 'Offline', tone: 'warning' };
    if (!latest.is_valid) return { label: 'Leitura inválida', tone: 'warning' };
    if (latest.temperature > device.max_temp || latest.temperature < device.min_temp) {
      return { label: `${latest.temperature}°C — fora do limite`, tone: 'danger' };
    }
    return { label: `${latest.temperature}°C`, tone: 'ok' };
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>As tuas arcas frigoríficas</h1>
        <div className="header-actions">
          <WhatsAppSettings />
          <button className="ghost-button" onClick={handleLogout}>Sair</button>
        </div>
      </header>

      <div className="add-fridge-row">
        <AddFridgeForm onCreated={loadDevices} />
      </div>

      {error && <p className="error-text">{error}</p>}

      {devices.length === 0 && !error && <p>Ainda não tens nenhuma arca registada.</p>}

      <div className="device-grid">
        {devices.map((device) => {
          const status = statusFor(device);
          return (
            <article key={device.id} className={`device-card tone-${status.tone}`}>
              <div className="device-card-header">
                <h2>{device.name}</h2>
                <span className={`status-pill tone-${status.tone}`}>{status.label}</span>
              </div>
              <p className="device-range">
                {device.device_type === 'freezer' ? 'Congelação' : 'Refrigeração'} · Limite: {device.min_temp}°C a {device.max_temp}°C
              </p>
              <TemperatureChart
                logs={logsByDevice[device.id] || []}
                minTemp={device.min_temp}
                maxTemp={device.max_temp}
              />
              <button className="ghost-button pdf-button" onClick={() => handleDownloadReport(device)}>
                📄 Registo HACCP (PDF do mês)
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

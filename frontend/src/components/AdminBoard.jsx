import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, clearToken } from '../api';
import ChangePasswordForm from './ChangePasswordForm';
import ClientDetail from './admin/ClientDetail';
import { ProvisionDeviceForm } from './admin/DeviceForms';
import { timeAgo, planLabel, planTone } from './admin/helpers';

// Formulário de "novo cliente" (restaurante + dono)
function AddClientForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!restaurantName.trim() || !email.trim()) {
      setError('Preenche o nome do restaurante e o email.');
      return;
    }
    if (password.length < 8) {
      setError('A password deve ter pelo menos 8 caracteres.');
      return;
    }
    setLoading(true);
    try {
      await api.createClient({ restaurantName: restaurantName.trim(), email: email.trim(), password });
      setRestaurantName('');
      setEmail('');
      setPassword('');
      setOpen(false);
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button className="ghost-button add-fridge-toggle" onClick={() => setOpen(true)}>
        + Adicionar cliente
      </button>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <div className="device-card-header">
        <h2>Novo cliente</h2>
        <button type="button" className="ghost-button" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>

      <label htmlFor="client-restaurant">Nome do restaurante</label>
      <input
        id="client-restaurant"
        type="text"
        placeholder="Restaurante Exemplo"
        value={restaurantName}
        onChange={(e) => setRestaurantName(e.target.value)}
        required
      />

      <label htmlFor="client-email">Email do dono</label>
      <input
        id="client-email"
        type="email"
        placeholder="dono@exemplo.pt"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <label htmlFor="client-password">Password (mín. 8 caracteres)</label>
      <input
        id="client-password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      {error && <p className="error-text">{error}</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A criar…' : 'Criar cliente'}
      </button>
    </form>
  );
}

export default function AdminBoard() {
  const [clients, setClients] = useState(null);
  const [unclaimed, setUnclaimed] = useState([]);
  const [showPool, setShowPool] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const navigate = useNavigate();

  const loadClients = useCallback(async () => {
    setError('');
    try {
      const list = await api.listClients();
      setClients(list);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadUnclaimed = useCallback(async () => {
    try {
      setUnclaimed(await api.adminUnclaimedDevices());
    } catch {
      /* secção secundária — falha silenciosa */
    }
  }, []);

  useEffect(() => {
    loadClients();
    loadUnclaimed();
  }, [loadClients, loadUnclaimed]);

  function handleLogout() {
    clearToken();
    navigate('/login');
  }

  const totalClients = clients?.length ?? 0;
  const totalDevices = clients?.reduce((sum, c) => sum + Number(c.device_count), 0) ?? 0;
  const unclaimedCount = unclaimed.length;

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="title-block">
          <h1>🛠 Painel de Admin</h1>
          <p className="light-sub">Clientes, arcas e leituras de todos os restaurantes.</p>
        </div>
        <div className="header-actions">
          <ChangePasswordForm />
          <button className="ghost-button" onClick={handleLogout}>
            Sair
          </button>
        </div>
      </header>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-icon">🏢</span>
          <div>
            <div className="stat-value">{totalClients}</div>
            <div className="stat-label">Clientes</div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-ok">🧊</span>
          <div>
            <div className="stat-value">{totalDevices}</div>
            <div className="stat-label">Total de arcas</div>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon tone-warning">🔗</span>
          <div>
            <div className="stat-value">{unclaimedCount}</div>
            <div className="stat-label">Por emparelhar</div>
          </div>
        </div>
      </div>

      <div className="add-fridge-row">
        <AddClientForm onCreated={loadClients} />
        <button
          className="ghost-button add-fridge-toggle"
          onClick={() => setShowPool((v) => !v)}
        >
          🔗 Arcas por emparelhar ({unclaimedCount})
        </button>
      </div>

      {showPool && (
        <section className="client-row">
          <div className="client-summary">
            <div className="client-info">
              <h3>Provisionamento (fábrica)</h3>
              <p className="light-sub">
                Arcas sem dono, prontas a emparelhar com o código da etiqueta.
              </p>
            </div>
            <button className="ghost-button" onClick={loadUnclaimed}>↻ Atualizar</button>
          </div>

          <div className="admin-devices">
            <ProvisionDeviceForm onProvisioned={loadUnclaimed} />
            {unclaimed.length === 0 ? (
              <p className="light-sub">Não há arcas por emparelhar.</p>
            ) : (
              <ul className="pool-list">
                {unclaimed.map((d) => (
                  <li key={d.id} className="pool-item">
                    <span>#{d.id} · {d.name}</span>
                    <span className="status-pill">
                      {d.has_code ? 'Com código' : 'Código usado'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {error && <p className="error-text">{error}</p>}

      {clients === null && !error && <p className="light-sub">A carregar clientes…</p>}
      {clients && clients.length === 0 && !error && <p>Ainda não existem clientes.</p>}

      {clients &&
        clients.map((client) => {
          const isOpen = openId === client.id;
          return (
            <section key={client.id} className="client-row">
              <div className="client-summary">
                <div className="client-info">
                  <h3>{client.name}</h3>
                  <p className="light-sub">
                    {client.device_count} {Number(client.device_count) === 1 ? 'arca' : 'arcas'} ·{' '}
                    {client.whatsapp_number || 'sem WhatsApp'} · {timeAgo(client.last_seen_at)}
                  </p>
                  <p className="light-sub">
                    <span className={`plan-pill tone-${planTone(client)}`}>{planLabel(client)}</span>
                  </p>
                </div>
                <button
                  className="ghost-button"
                  onClick={() => setOpenId(isOpen ? null : client.id)}
                >
                  {isOpen ? 'Fechar' : 'Ver arcas & leituras'}
                </button>
              </div>
              {isOpen && (
                <ClientDetail
                  client={client}
                  onClientUpdated={(updated) =>
                    setClients((list) =>
                      list.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
                    )
                  }
                  onClientDeleted={(deletedId) => {
                    setClients((list) => list.filter((c) => c.id !== deletedId));
                    setOpenId(null);
                  }}
                />
              )}
            </section>
          );
        })}
    </div>
  );
}

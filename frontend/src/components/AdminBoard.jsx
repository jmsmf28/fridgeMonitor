import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, clearToken } from '../api';
import TemperatureChart from './TemperatureChart';
import ChangePasswordForm from './ChangePasswordForm';

// "há X min" a partir de um timestamp (mesmo helper do Dashboard)
function timeAgo(ts) {
  if (!ts) return 'sem atividade';
  const mins = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return 'há instantes';
  if (mins === 1) return 'há 1 min';
  if (mins < 60) return `há ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h === 1) return 'há 1 h';
  const d = Math.floor(h / 24);
  if (d === 1) return 'há 1 dia';
  return `há ${d} dias`;
}

// Estado do plano de um cliente (para o admin ver quem está a pagar / em teste).
const PLAN_LABELS = {
  trialing: 'Em teste',
  active: 'Ativo',
  demo: 'Demonstração',
  past_due: 'Em atraso',
  canceled: 'Cancelado',
  unpaid: 'Por pagar',
  incomplete: 'Incompleto',
};

function planLabel(client) {
  if (!client.subscription_status) return 'Sem plano';
  return PLAN_LABELS[client.subscription_status] || client.subscription_status;
}

function planTone(client) {
  const s = client.subscription_status;
  if (s === 'active' || s === 'trialing') {
    // Um teste já expirado deixa de dar acesso.
    const expired =
      s === 'trialing' &&
      client.current_period_end &&
      new Date(client.current_period_end).getTime() < Date.now();
    return expired ? 'warning' : 'ok';
  }
  if (s === 'demo') return 'neutral';
  if (!s) return 'neutral';
  return 'danger';
}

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

// Formulário de "nova arca" para um cliente (mostra o token uma única vez)
function AddDeviceForm({ restaurantId, onCreated }) {
  const [name, setName] = useState('');
  const [deviceType, setDeviceType] = useState('refrigeration');
  const [minTemp, setMinTemp] = useState(0);
  const [maxTemp, setMaxTemp] = useState(5);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);

  function handleTypeChange(type) {
    setDeviceType(type);
    if (type === 'freezer') {
      setMinTemp(-30);
      setMaxTemp(-18);
    } else {
      setMinTemp(0);
      setMaxTemp(5);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Dá um nome à arca (ex: "Arca 1 - Cozinha").');
      return;
    }
    if (Number(minTemp) >= Number(maxTemp)) {
      setError('O limite mínimo tem de ser menor que o máximo.');
      return;
    }
    setLoading(true);
    try {
      const device = await api.adminCreateDevice(restaurantId, {
        name: name.trim(),
        deviceType,
        minTemp: Number(minTemp),
        maxTemp: Number(maxTemp),
      });
      setCreated(device);
      setName('');
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <div className="add-fridge-card">
        <h2>Arca "{created.name}" criada</h2>
        <p className="device-range">
          Copia este token agora — não voltará a ser mostrado. Cola-o em <code>DEVICE_TOKEN</code> no
          firmware do ESP32.
        </p>
        <code className="token-box">{created.device_token}</code>
        <button className="primary-button" onClick={() => setCreated(null)}>
          Concluído
        </button>
      </div>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <h2>Nova arca</h2>

      <label htmlFor="admin-fridge-name">Nome</label>
      <input
        id="admin-fridge-name"
        type="text"
        placeholder="Arca 1 - Cozinha"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <label>Tipo de equipamento</label>
      <div className="type-toggle">
        <button
          type="button"
          className={deviceType === 'refrigeration' ? 'active' : ''}
          onClick={() => handleTypeChange('refrigeration')}
        >
          Refrigeração (0°C–5°C)
        </button>
        <button
          type="button"
          className={deviceType === 'freezer' ? 'active' : ''}
          onClick={() => handleTypeChange('freezer')}
        >
          Congelação (≤ -18°C)
        </button>
      </div>

      <div className="range-fields">
        <div>
          <label htmlFor="admin-fridge-min">Temp. mínima (°C)</label>
          <input
            id="admin-fridge-min"
            type="number"
            step="0.5"
            value={minTemp}
            onChange={(e) => setMinTemp(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="admin-fridge-max">Temp. máxima (°C)</label>
          <input
            id="admin-fridge-max"
            type="number"
            step="0.5"
            value={maxTemp}
            onChange={(e) => setMaxTemp(e.target.value)}
          />
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A criar…' : 'Criar arca'}
      </button>
    </form>
  );
}

// Provisionar uma arca de fábrica (sem dono). Mostra o código de
// emparelhamento (para a etiqueta) e o device_token (para o firmware).
function ProvisionDeviceForm({ onProvisioned }) {
  const [label, setLabel] = useState('');
  const [deviceType, setDeviceType] = useState('refrigeration');
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const device = await api.adminProvisionDevice({ label: label.trim(), deviceType });
      setCreated(device);
      setLabel('');
      onProvisioned?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <div className="add-fridge-card">
        <h2>Arca de fábrica #{created.id} criada</h2>
        <p className="device-range">
          Imprime o <strong>código de emparelhamento</strong> na etiqueta do equipamento e grava o{' '}
          <strong>device token</strong> no firmware. O token nunca vai para o cliente.
        </p>
        <label>Código de emparelhamento (etiqueta)</label>
        <code className="token-box">{created.pairing_code}</code>
        <label>Device token (firmware)</label>
        <code className="token-box">{created.device_token}</code>
        <button className="primary-button" onClick={() => setCreated(null)}>Concluído</button>
      </div>
    );
  }

  return (
    <form className="add-fridge-card" onSubmit={handleSubmit}>
      <h2>Provisionar arca (fábrica)</h2>
      <p className="device-range">
        Cria uma arca sem dono, pronta a ser emparelhada por um cliente com o código da etiqueta.
      </p>

      <label htmlFor="prov-label">Etiqueta interna (opcional)</label>
      <input
        id="prov-label"
        type="text"
        placeholder="Lote 2026-01 / caixa 12"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />

      <label>Tipo de equipamento</label>
      <div className="type-toggle">
        <button
          type="button"
          className={deviceType === 'refrigeration' ? 'active' : ''}
          onClick={() => setDeviceType('refrigeration')}
        >
          Refrigeração
        </button>
        <button
          type="button"
          className={deviceType === 'freezer' ? 'active' : ''}
          onClick={() => setDeviceType('freezer')}
        >
          Congelação
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A gerar…' : 'Gerar código + token'}
      </button>
    </form>
  );
}

// Mapeia o cliente (colunas snake_case da API) para os campos do formulário
// (camelCase que a PATCH espera). Só inclui o que o formulário edita.
const EMPTY_PROFILE = {
  name: '',
  legalName: '',
  taxId: '',
  addressLine: '',
  postalCode: '',
  city: '',
  country: 'Portugal',
  contactName: '',
  contactRole: '',
  phone: '',
  billingEmail: '',
};

function profileFromClient(client) {
  return {
    name: client.name ?? '',
    legalName: client.legal_name ?? '',
    taxId: client.tax_id ?? '',
    addressLine: client.address_line ?? '',
    postalCode: client.postal_code ?? '',
    city: client.city ?? '',
    country: client.country ?? 'Portugal',
    contactName: client.contact_name ?? '',
    contactRole: client.contact_role ?? '',
    phone: client.phone ?? '',
    billingEmail: client.billing_email ?? '',
  };
}

// Dados de perfil/faturação do cliente. O cliente preenche-os em "Os meus
// dados"; o admin pode aqui retificá-los (ex.: corrigir um NIF errado).
function ClientProfileBlock({ client, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => profileFromClient(client));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function startEdit() {
    setForm(profileFromClient(client));
    setError('');
    setSaved(false);
    setEditing(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaved(false);
    if (!form.name.trim()) {
      setError('O nome do restaurante é obrigatório.');
      return;
    }
    setLoading(true);
    try {
      const updated = await api.adminUpdateClient(client.id, form);
      setForm(profileFromClient(updated));
      onSaved?.(updated);
      setSaved(true);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (editing) {
    return (
      <form className="add-fridge-card profile-card" onSubmit={handleSave}>
        <div className="device-card-header">
          <h2>Editar dados de faturação</h2>
          <button type="button" className="ghost-button" onClick={() => setEditing(false)}>
            Cancelar
          </button>
        </div>

        <label htmlFor="cp-name">Nome do restaurante</label>
        <input id="cp-name" value={form.name} onChange={set('name')} required />

        <label htmlFor="cp-legal">Razão social / nome fiscal</label>
        <input id="cp-legal" value={form.legalName} onChange={set('legalName')} />

        <div className="profile-grid">
          <div>
            <label htmlFor="cp-tax">NIF / NIPC</label>
            <input id="cp-tax" value={form.taxId} onChange={set('taxId')} inputMode="numeric" />
          </div>
          <div>
            <label htmlFor="cp-phone">Telefone</label>
            <input id="cp-phone" type="tel" value={form.phone} onChange={set('phone')} />
          </div>
        </div>

        <label htmlFor="cp-address">Morada</label>
        <input id="cp-address" value={form.addressLine} onChange={set('addressLine')} />

        <div className="profile-grid">
          <div>
            <label htmlFor="cp-postal">Código postal</label>
            <input id="cp-postal" value={form.postalCode} onChange={set('postalCode')} />
          </div>
          <div>
            <label htmlFor="cp-city">Cidade</label>
            <input id="cp-city" value={form.city} onChange={set('city')} />
          </div>
        </div>

        <label htmlFor="cp-country">País</label>
        <input id="cp-country" value={form.country} onChange={set('country')} />

        <div className="profile-grid">
          <div>
            <label htmlFor="cp-contact">Pessoa de contacto</label>
            <input id="cp-contact" value={form.contactName} onChange={set('contactName')} />
          </div>
          <div>
            <label htmlFor="cp-role">Função</label>
            <input id="cp-role" value={form.contactRole} onChange={set('contactRole')} />
          </div>
        </div>

        <label htmlFor="cp-email">Email de faturação</label>
        <input
          id="cp-email"
          type="email"
          value={form.billingEmail}
          onChange={set('billingEmail')}
        />

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A guardar…' : 'Guardar dados'}
        </button>
      </form>
    );
  }

  const address = [
    client.address_line,
    [client.postal_code, client.city].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ');

  const hasAny =
    client.legal_name ||
    client.tax_id ||
    address ||
    client.contact_name ||
    client.phone ||
    client.billing_email ||
    client.whatsapp_number;

  return (
    <div className="client-profile">
      <div className="client-profile-head">
        <h4>Dados de faturação</h4>
        <button className="ghost-button" onClick={startEdit}>
          ✎ Editar dados
        </button>
      </div>

      {saved && <p className="success-text">Dados atualizados.</p>}

      {!hasAny ? (
        <p className="light-sub">
          Sem dados de faturação. O cliente pode preenchê-los no dashboard em "Os meus dados".
        </p>
      ) : (
        <dl>
          {client.legal_name && (
            <>
              <dt>Razão social</dt>
              <dd>{client.legal_name}</dd>
            </>
          )}
          {client.tax_id && (
            <>
              <dt>NIF</dt>
              <dd>{client.tax_id}</dd>
            </>
          )}
          {address && (
            <>
              <dt>Morada</dt>
              <dd>
                {address}
                {client.country ? `, ${client.country}` : ''}
              </dd>
            </>
          )}
          {client.contact_name && (
            <>
              <dt>Contacto</dt>
              <dd>
                {client.contact_name}
                {client.contact_role ? ` (${client.contact_role})` : ''}
              </dd>
            </>
          )}
          {client.phone && (
            <>
              <dt>Telefone</dt>
              <dd>{client.phone}</dd>
            </>
          )}
          {client.billing_email && (
            <>
              <dt>Email de faturação</dt>
              <dd>{client.billing_email}</dd>
            </>
          )}
          {client.whatsapp_number && (
            <>
              <dt>WhatsApp</dt>
              <dd>{client.whatsapp_number}</dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}

// Detalhe de um cliente: as suas arcas + mini-gráficos de leituras
function ClientDetail({ client, onClientUpdated }) {
  const [devices, setDevices] = useState(null);
  const [logsByDevice, setLogsByDevice] = useState({});
  const [error, setError] = useState('');
  const [showAddDevice, setShowAddDevice] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await api.adminDevices(client.id);
      setDevices(list);
      const entries = await Promise.all(
        list.map(async (d) => [d.id, await api.adminLogs(client.id, d.id, 60)])
      );
      setLogsByDevice(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message);
    }
  }, [client.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (devices === null && !error) {
    return <p className="light-sub">A carregar arcas…</p>;
  }

  return (
    <div className="admin-devices">
      <ClientProfileBlock client={client} onSaved={onClientUpdated} />
      {error && <p className="error-text">{error}</p>}

      {!showAddDevice && (
        <button
          className="ghost-button add-fridge-toggle"
          onClick={() => setShowAddDevice(true)}
        >
          + Adicionar arca a este cliente
        </button>
      )}
      {showAddDevice && (
        <AddDeviceForm
          restaurantId={client.id}
          onCreated={() => {
            setShowAddDevice(false);
            load();
          }}
        />
      )}

      {devices && devices.length === 0 && (
        <p className="light-sub">Este cliente ainda não tem arcas registadas.</p>
      )}

      {devices && devices.length > 0 && (
        <div className="device-grid">
          {devices.map((device) => {
            const logs = logsByDevice[device.id] || [];
            const latest = logs[logs.length - 1];
            return (
              <article key={device.id} className="device-card">
                <div className="device-card-header">
                  <h2>{device.name}</h2>
                  {!device.is_active && <span className="status-pill tone-warning">Inativa</span>}
                </div>
                <p className="device-range">
                  {device.device_type === 'freezer' ? 'Congelação' : 'Refrigeração'} · Limite:{' '}
                  {device.min_temp}°C a {device.max_temp}°C
                </p>
                <p className="last-read">
                  Última leitura: {latest ? timeAgo(latest.recorded_at) : '—'}
                </p>
                <div className="mini-chart">
                  <TemperatureChart logs={logs} minTemp={device.min_temp} maxTemp={device.max_temp} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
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
                />
              )}
            </section>
          );
        })}
    </div>
  );
}
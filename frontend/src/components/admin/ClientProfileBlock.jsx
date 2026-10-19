import { useState } from 'react';
import { api } from '../../api';

// Mapeia o cliente (colunas snake_case da API) para os campos do formulário
// (camelCase que a PATCH espera). Só inclui o que o formulário edita.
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
export default function ClientProfileBlock({ client, onSaved }) {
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

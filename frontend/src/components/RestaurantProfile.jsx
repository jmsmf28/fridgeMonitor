import { useEffect, useState } from 'react';
import { api } from '../api';

// Dados de perfil/faturação do restaurante. Usados nas faturas e nos contactos;
// o cliente é o único autor (o admin vê-os, só de leitura).
const EMPTY = {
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

export default function RestaurantProfile() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSaved(false);
    api
      .getRestaurant()
      .then((r) =>
        setForm({
          ...EMPTY,
          ...Object.fromEntries(
            Object.keys(EMPTY).map((k) => [k, r[k] ?? EMPTY[k]])
          ),
        })
      )
      .catch(() => {});
  }, [open]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaved(false);
    setLoading(true);
    try {
      const updated = await api.updateRestaurant(form);
      setForm((f) => ({ ...f, ...updated }));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button className="ghost-button" onClick={() => setOpen(true)}>
        🏢 Os meus dados
      </button>
    );
  }

  return (
    <form className="add-fridge-card profile-card" onSubmit={handleSave}>
      <div className="device-card-header">
        <h2>Os meus dados</h2>
        <button type="button" className="ghost-button" onClick={() => setOpen(false)}>
          Fechar
        </button>
      </div>
      <p className="device-range">
        Usamos estes dados para as faturas e contactos. Só o essencial é obrigatório.
      </p>

      <label htmlFor="rp-name">Nome do restaurante</label>
      <input id="rp-name" value={form.name} onChange={set('name')} required />

      <label htmlFor="rp-legal">Razão social / nome fiscal</label>
      <input
        id="rp-legal"
        value={form.legalName}
        onChange={set('legalName')}
        placeholder="Ex: Tasco do Bairro, Lda"
      />

      <div className="profile-grid">
        <div>
          <label htmlFor="rp-tax">NIF / NIPC</label>
          <input id="rp-tax" value={form.taxId} onChange={set('taxId')} inputMode="numeric" />
        </div>
        <div>
          <label htmlFor="rp-phone">Telefone</label>
          <input id="rp-phone" type="tel" value={form.phone} onChange={set('phone')} />
        </div>
      </div>

      <label htmlFor="rp-address">Morada</label>
      <input
        id="rp-address"
        value={form.addressLine}
        onChange={set('addressLine')}
        placeholder="Rua e número"
      />

      <div className="profile-grid">
        <div>
          <label htmlFor="rp-postal">Código postal</label>
          <input id="rp-postal" value={form.postalCode} onChange={set('postalCode')} />
        </div>
        <div>
          <label htmlFor="rp-city">Cidade</label>
          <input id="rp-city" value={form.city} onChange={set('city')} />
        </div>
      </div>

      <label htmlFor="rp-country">País</label>
      <input id="rp-country" value={form.country} onChange={set('country')} />

      <div className="profile-grid">
        <div>
          <label htmlFor="rp-contact">Pessoa de contacto</label>
          <input id="rp-contact" value={form.contactName} onChange={set('contactName')} />
        </div>
        <div>
          <label htmlFor="rp-role">Função</label>
          <input
            id="rp-role"
            value={form.contactRole}
            onChange={set('contactRole')}
            placeholder="Ex: Gerente"
          />
        </div>
      </div>

      <label htmlFor="rp-email">Email de faturação</label>
      <input
        id="rp-email"
        type="email"
        value={form.billingEmail}
        onChange={set('billingEmail')}
        placeholder="faturas@restaurante.pt"
      />

      {error && <p className="error-text">{error}</p>}
      {saved && <p className="success-text">Dados guardados.</p>}

      <button type="submit" className="primary-button" disabled={loading}>
        {loading ? 'A guardar…' : 'Guardar dados'}
      </button>
    </form>
  );
}

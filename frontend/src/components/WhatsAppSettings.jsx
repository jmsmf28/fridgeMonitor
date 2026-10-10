import { useEffect, useState } from 'react';
import { api } from '../api';

export default function WhatsAppSettings() {
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    api.getRestaurant().then((r) => setNumber(r.whatsapp_number || '')).catch(() => {});
  }, [open]);

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaved(false);
    setLoading(true);
    try {
      await api.updateWhatsapp(number.trim());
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
        📱 Alertas WhatsApp
      </button>
    );
  }

  return (
    <form className="whatsapp-settings-card" onSubmit={handleSave}>
      <label htmlFor="wa-number">Número de WhatsApp para alertas</label>
      <input
        id="wa-number"
        type="tel"
        placeholder="+351912345678"
        value={number}
        onChange={(e) => setNumber(e.target.value)}
      />
      <p className="device-range">Formato internacional, com indicativo do país (ex: +351...).</p>

      {error && <p className="error-text">{error}</p>}
      {saved && <p className="success-text">Número guardado.</p>}

      <div className="whatsapp-actions">
        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A guardar…' : 'Guardar'}
        </button>
        <button type="button" className="ghost-button" onClick={() => setOpen(false)}>
          Fechar
        </button>
      </div>
    </form>
  );
}

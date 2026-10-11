import { useState } from 'react';
import { api } from '../api';

// Painel para o utilizador autenticado (neste caso o admin) mudar a SUA própria
// password. Exige a password atual. Os clientes que a esqueceram usam o email
// (/forgot-password); o admin não define passwords de clientes.
export default function ChangePasswordForm() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function reset() {
    setCurrent('');
    setNext('');
    setConfirm('');
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaved(false);

    if (next.length < 8) {
      setError('A nova password deve ter pelo menos 8 caracteres.');
      return;
    }
    if (next !== confirm) {
      setError('A confirmação não coincide com a nova password.');
      return;
    }

    setLoading(true);
    try {
      await api.changePassword(current, next);
      setSaved(true);
      reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button className="ghost-button" onClick={() => setOpen(true)}>
        🔑 Alterar password
      </button>
    );
  }

  return (
    <form className="whatsapp-settings-card change-password-card" onSubmit={handleSave}>
      <h2 className="card-title">Alterar password</h2>

      <label htmlFor="cp-current">Password atual</label>
      <input
        id="cp-current"
        type="password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        required
        autoComplete="current-password"
      />

      <label htmlFor="cp-new">Nova password</label>
      <input
        id="cp-new"
        type="password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        required
        minLength={8}
        autoComplete="new-password"
      />

      <label htmlFor="cp-confirm">Confirmar nova password</label>
      <input
        id="cp-confirm"
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        required
        minLength={8}
        autoComplete="new-password"
      />
      <p className="field-hint">Mínimo de 8 caracteres.</p>

      {error && <p className="error-text">{error}</p>}
      {saved && <p className="success-text">Password alterada.</p>}

      <div className="whatsapp-actions">
        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A guardar…' : 'Guardar'}
        </button>
        <button
          type="button"
          className="ghost-button"
          onClick={() => {
            reset();
            setError('');
            setSaved(false);
            setOpen(false);
          }}
        >
          Fechar
        </button>
      </div>
    </form>
  );
}

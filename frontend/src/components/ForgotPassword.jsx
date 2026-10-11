import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import AuthShell from './AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // A resposta é sempre a mesma (não revelamos se o email existe).
  if (sent) {
    return (
      <AuthShell title="Verifica o teu email" subtitle="Se a conta existir, enviámos instruções.">
        <p className="auth-note">
          Abre o link que enviámos para <strong>{email}</strong> para definires uma nova password.
          O link é válido durante 1 hora.
        </p>
        <div className="auth-links">
          <Link to="/login">Voltar ao login</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Alterar a password" subtitle="Enviamos-te um link por email para definires uma nova.">
      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A enviar…' : 'Enviar link'}
        </button>
      </form>

      <div className="auth-links">
        <Link to="/login">Voltar ao login</Link>
      </div>
    </AuthShell>
  );
}

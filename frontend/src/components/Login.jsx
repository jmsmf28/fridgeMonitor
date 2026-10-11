import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, setToken } from '../api';
import AuthShell from './AuthShell';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login(email, password);
      setToken(data.token);
      // Guarda a flag de admin para gate do painel de admin (só isto — nunca
      // a usar como autorização real; a autorização é sempre validada no backend).
      const admin = Boolean(data.user?.isAdmin);
      sessionStorage.setItem('isAdmin', admin ? '1' : '');
      // O admin é um super-utilizador sem restaurante nem arcas: entra direto
      // no painel de administração, não no dashboard de dono.
      navigate(admin ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Registo de Temperaturas" subtitle="Entra para veres as arcas do teu restaurante">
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

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A entrar…' : 'Entrar'}
        </button>
      </form>

      <div className="auth-links">
        <Link to="/register">Criar conta</Link>
        <Link className="muted-link" to="/forgot-password">Esqueci a password</Link>
        <Link className="muted-link" to="/demo">Ver demonstração</Link>
      </div>
    </AuthShell>
  );
}

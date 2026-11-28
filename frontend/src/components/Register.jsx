import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import AuthShell from './AuthShell';

export default function Register() {
  const [restaurantName, setRestaurantName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.register(email, password, restaurantName, accepted);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // O registo não devolve token: a conta só fica utilizável depois de o email
  // ser confirmado, por isso mostramos instruções em vez de entrar.
  if (done) {
    return (
      <AuthShell title="Confirma o teu email" subtitle="Falta só um passo.">
        <p className="auth-note">
          Enviámos um link de confirmação para <strong>{email}</strong>. Abre-o para ativares a
          conta e depois entra com a tua password.
        </p>
        <p className="auth-note">
          Não recebeste nada? Verifica a pasta de spam ou tenta novamente dentro de alguns minutos.
        </p>
        <div className="auth-links">
          <Link to="/login">Ir para o login</Link>
          <a className="muted-link" href="/">Voltar ao início</a>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Criar conta" subtitle="Monitoriza as temperaturas do teu restaurante">
      <form onSubmit={handleSubmit}>
        <label htmlFor="restaurantName">Nome do restaurante</label>
        <input
          id="restaurantName"
          value={restaurantName}
          onChange={(e) => setRestaurantName(e.target.value)}
          required
          autoComplete="organization"
        />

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
          minLength={8}
          autoComplete="new-password"
        />
        <p className="field-hint">Mínimo de 8 caracteres.</p>

        <div className="consent-row">
          <input
            id="terms"
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            required
          />
          <label htmlFor="terms">
            Li e aceito os <Link to="/termos">Termos de Serviço</Link> e a{' '}
            <Link to="/privacidade">Política de Privacidade</Link>.
          </label>
        </div>

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A criar conta…' : 'Criar conta'}
        </button>

        <div className="auth-links">
          <Link to="/login">Já tenho conta</Link>
          <Link className="muted-link" to="/demo">Experimentar sem conta</Link>
        </div>
      </form>
    </AuthShell>
  );
}
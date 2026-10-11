import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import AuthShell from './AuthShell';

// Pede uma conta de demonstração (14 dias, sem cartão). Sem provedor de email
// configurado o backend devolve as credenciais na resposta — mostramo-las aqui.
export default function Demo() {
  const [email, setEmail] = useState('');
  const [creds, setCreds] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.createDemo(email);
      setCreds(data.demo || { sentTo: email });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (creds) {
    return (
      <AuthShell title="Demonstração pronta 🎉" subtitle="Tens 14 dias para explorar tudo.">
        {creds.email ? (
          <>
            <p className="auth-note">Entra com estas credenciais temporárias:</p>
            <span className="token-box">Email: {creds.email}</span>
            <span className="token-box">Password: {creds.password}</span>
          </>
        ) : (
          <p className="auth-note">
            Enviámos as credenciais de acesso para <strong>{creds.sentTo}</strong>.
          </p>
        )}
        <div className="auth-links">
          <Link to="/login">Entrar na demonstração</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Testar demonstração" subtitle="14 dias, sem cartão e sem compromisso.">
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
        <p className="field-hint">
          Criamos um restaurante de exemplo com duas arcas e leituras simuladas.
        </p>

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A preparar…' : 'Criar demonstração'}
        </button>
      </form>

      <div className="auth-links">
        <Link to="/register">Criar conta a sério</Link>
        <Link className="muted-link" to="/login">Já tenho conta</Link>
      </div>
    </AuthShell>
  );
}

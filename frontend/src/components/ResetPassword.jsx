import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import AuthShell from './AuthShell';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('As passwords não coincidem.');
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <AuthShell title="Link inválido" subtitle="Falta o código de recuperação.">
        <p className="auth-note">Pede um novo link de recuperação para continuares.</p>
        <div className="auth-links">
          <Link to="/forgot-password">Recuperar password</Link>
        </div>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell title="Password alterada ✓" subtitle="Já podes entrar.">
        <p className="auth-note">A tua password foi atualizada com sucesso.</p>
        <div className="auth-links">
          <Link to="/login">Entrar</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Nova password" subtitle="Escolhe uma password nova para a tua conta.">
      <form onSubmit={handleSubmit}>
        <label htmlFor="password">Nova password</label>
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

        <label htmlFor="confirm">Repetir password</label>
        <input
          id="confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
        />

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'A guardar…' : 'Definir password'}
        </button>
      </form>
    </AuthShell>
  );
}

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import AuthShell from './AuthShell';

// Consome o link do email (?token=...) e confirma a conta.
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState(token ? 'loading' : 'error');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .verifyEmail(token)
      .then(() => !cancelled && setState('ok'))
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state === 'loading') {
    return (
      <AuthShell title="A confirmar…" subtitle="Um instante.">
        <p className="auth-note">Estamos a validar o teu link de confirmação.</p>
      </AuthShell>
    );
  }

  if (state === 'ok') {
    return (
      <AuthShell title="Email confirmado ✓" subtitle="A tua conta está ativa.">
        <p className="auth-note">Já podes entrar com o email e a password que escolheste.</p>
        <div className="auth-links">
          <Link to="/login">Entrar</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Link inválido" subtitle="Não foi possível confirmar a conta.">
      <p className="auth-note">
        O link pode ter expirado (validade de 24 horas) ou já ter sido utilizado. Pede um novo
        registo para receber outro email de confirmação.
      </p>
      <div className="auth-links">
        <Link to="/register">Criar conta novamente</Link>
        <Link className="muted-link" to="/login">Ir para o login</Link>
      </div>
    </AuthShell>
  );
}

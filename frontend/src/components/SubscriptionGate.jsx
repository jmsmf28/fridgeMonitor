import { useState } from 'react';
import { api } from '../api';

const fmtDate = (d) => new Date(d).toLocaleDateString('pt-PT');

// Ecrã mostrado quando o backend responde 402 (subscrição inativa). Explica o
// que aconteceu e oferece o caminho de saída: ativar o plano.
export default function SubscriptionGate({ state, onLogout, onRetry }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function activate() {
    setError('');
    setBusy(true);
    try {
      const { url } = await api.billingCheckout();
      window.location.href = url;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const expired = state?.currentPeriodEnd ? fmtDate(state.currentPeriodEnd) : null;
  const wasDemo = state?.isDemo;

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">❄️</div>
        <h1>{wasDemo ? 'A tua demonstração terminou' : 'Subscrição inativa'}</h1>
        <p className="subtitle">
          {expired
            ? `O período de acesso terminou a ${expired}.`
            : 'O acesso às tuas arcas está em pausa.'}
        </p>

        <p className="auth-note">
          As leituras continuam a ser registadas e o teu histórico está guardado — só o acesso ao
          painel ficou bloqueado. Ativa um plano para voltares a ver tudo.
        </p>

        {error && <p className="error-text">{error}</p>}

        <button className="primary-button" disabled={busy} onClick={activate}>
          {busy ? 'A abrir…' : 'Ativar subscrição'}
        </button>

        <div className="auth-links">
          {/* O webhook do Stripe pode chegar uns segundos depois do regresso do
              checkout; este botão volta a tentar sem obrigar a novo login. */}
          {onRetry && (
            <button className="link-button" onClick={onRetry}>
              Já ativei — tentar novamente
            </button>
          )}
          <button className="link-button muted-link" onClick={onLogout}>Terminar sessão</button>
        </div>
      </div>
    </div>
  );
}

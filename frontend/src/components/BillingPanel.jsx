import { useEffect, useState } from 'react';
import { api } from '../api';

const STATUS_LABELS = {
  trialing: 'Período de teste',
  active: 'Subscrição ativa',
  demo: 'Demonstração',
  past_due: 'Pagamento em atraso',
  canceled: 'Subscrição cancelada',
  unpaid: 'Pagamento por regularizar',
  incomplete: 'Subscrição por concluir',
};

const fmtDate = (d) => new Date(d).toLocaleDateString('pt-PT');

// Faixa de estado da subscrição + ações de compra/gestão.
// Não faz nada se o Stripe não estiver configurado no backend (a app continua
// a funcionar; apenas não há pagamentos).
export default function BillingPanel() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .billingStatus()
      .then(setState)
      .catch(() => setState({ configured: false, active: true }));
  }, []);

  async function go(action) {
    setError('');
    setBusy(true);
    try {
      const { url } = await action();
      window.location.href = url; // redireciona para o Stripe (checkout / portal)
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!state || !state.configured) return null;

  const { status, active, isDemo, currentPeriodEnd, hasSubscription, plan } = state;
  const tone = active ? (isDemo ? 'neutral' : 'ok') : 'danger';
  const label = isDemo
    ? 'Demonstração'
    : STATUS_LABELS[status] || (active ? 'Subscrição ativa' : 'Sem subscrição ativa');

  // Aviso de upgrade: quando o cliente já está no topo do escalão (ou passou),
  // mais uma arca muda o preço — avisamos antes.
  const nearLimit = plan && plan.max != null && plan.deviceCount >= plan.max;

  return (
    <div className={`billing-card${active ? '' : ' billing-expired'}`}>
      <div className="billing-bar">
        <div className="billing-info">
          <h3>Subscrição</h3>
          <p className="light-sub">
            <span className={`plan-pill tone-${tone}`}>{label}</span>
            {currentPeriodEnd && (
              <>
                {' '}
                {active ? 'Válida até' : 'Terminou a'} {fmtDate(currentPeriodEnd)}
              </>
            )}
          </p>
          {plan && !isDemo && (
            <p className="plan-line">
              Plano {plan.label}
              {plan.monthly != null && ` · ${plan.monthly} €/mês`} · {plan.deviceCount}{' '}
              {plan.deviceCount === 1 ? 'arca' : 'arcas'}
            </p>
          )}
          {nearLimit && (
            <p className="plan-hint">
              Estás no limite deste plano. Mais uma arca passa para o escalão seguinte.
            </p>
          )}
        </div>

        <div className="billing-actions">
          {hasSubscription ? (
            <button className="ghost-button" disabled={busy} onClick={() => go(api.billingPortal)}>
              Gerir subscrição
            </button>
          ) : (
            <button className="primary-button" disabled={busy} onClick={() => go(api.billingCheckout)}>
              {busy ? 'A abrir…' : 'Ativar subscrição'}
            </button>
          )}
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

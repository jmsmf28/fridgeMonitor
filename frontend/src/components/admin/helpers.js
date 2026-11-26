// Peças partilhadas do painel de admin: formatação de tempo e estado do plano.

// "há X min" a partir de um timestamp (mesmo helper do Dashboard)
export function timeAgo(ts) {
  if (!ts) return 'sem atividade';
  const mins = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return 'há instantes';
  if (mins === 1) return 'há 1 min';
  if (mins < 60) return `há ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h === 1) return 'há 1 h';
  const d = Math.floor(h / 24);
  if (d === 1) return 'há 1 dia';
  return `há ${d} dias`;
}

// Estado do plano de um cliente (para o admin ver quem está a pagar / em teste).
const PLAN_LABELS = {
  trialing: 'Em teste',
  active: 'Ativo',
  demo: 'Demonstração',
  past_due: 'Em atraso',
  canceled: 'Cancelado',
  unpaid: 'Por pagar',
  incomplete: 'Incompleto',
};

export function planLabel(client) {
  if (!client.subscription_status) return 'Sem plano';
  return PLAN_LABELS[client.subscription_status] || `Desconhecido (${client.subscription_status})`;
}

export function planTone(client) {
  const s = client.subscription_status;
  if (s === 'active' || s === 'trialing') {
    // Um teste já expirado (ou sem data de fim, por segurança) deixa de dar acesso.
    if (s === 'trialing' && !client.current_period_end) return 'warning';

    const expired =
      s === 'trialing' &&
      new Date(client.current_period_end).getTime() < Date.now();
    return expired ? 'warning' : 'ok';
  }
  if (s === 'demo') return 'neutral';
  if (!s) return 'neutral';
  return 'danger';
}

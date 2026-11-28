// const API_BASE = import.meta.env.VITE_API_URL || 'https://api.teurestaurante.pt';
const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:3000";
//const API_BASE = "http://127.0.0.1:3000";

function getToken() {
  return sessionStorage.getItem("token");
}

// sessionStorage em vez de localStorage: o token não sobrevive ao fechar
// o separador, reduzindo a janela de exposição em computadores partilhados.
export function setToken(token) {
  sessionStorage.setItem("token", token);
}

export function clearToken() {
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("isAdmin");
}

// True se o utilizador autenticado é administrador (definido no login).
export function isAdmin() {
  return sessionStorage.getItem("isAdmin") === "1";
}

async function request(path, options = {}, requireAuth = true) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(requireAuth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401 && requireAuth) {
    clearToken();
    window.location.href = "/login";
    return;
  }

  // 402 = subscrição inativa (o backend usa Payment Required de propósito para
  // não colidir com o 401 do re-login). Sinaliza à UI sem forçar logout.
  if (res.status === 402) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data.error || "Subscrição inativa.");
    err.code = data.code || "SUBSCRIPTION_INACTIVE";
    err.subscription = data;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Preserva o `code` do backend (ex.: EMAIL_NOT_VERIFIED) para a UI poder
    // reagir de forma específica sem comparar strings de mensagem.
    const err = new Error(data.error || "Erro no pedido.");
    if (data.code) err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  login: (email, password) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }, false),

  register: (email, password, restaurantName, acceptedTerms) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, restaurantName, acceptedTerms }),
    }, false),

  verifyEmail: (token) =>
    request("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }, false),

  resendVerification: (email) =>
    request("/api/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    }, false),

  forgotPassword: (email) =>
    request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }, false),

  resetPassword: (token, password) =>
    request("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }, false),

  // Cria uma conta de demonstração (14 dias) e envia as credenciais por email.
  createDemo: (email) =>
    request("/api/auth/demo", { method: "POST", body: JSON.stringify({ email }) }, false),

  // Muda a password do utilizador com sessão iniciada (exige a atual).
  changePassword: (currentPassword, newPassword) =>
    request("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // ---- Faturação (Stripe) ----
  billingStatus: () => request("/api/billing/status"),

  // Escalões de preço (público — usado pela landing).
  billingPlans: () => request("/api/billing/plans", {}, false),

  billingCheckout: () => request("/api/billing/checkout", { method: "POST" }),

  billingPortal: () => request("/api/billing/portal", { method: "POST" }),

  getDevices: () => request("/api/devices"),

  createDevice: (payload) =>
    request("/api/devices", { method: "POST", body: JSON.stringify(payload) }),

  // Emparelha uma arca pré-provisionada com o código da etiqueta.
  claimDevice: (payload) =>
    request("/api/devices/claim", { method: "POST", body: JSON.stringify(payload) }),

  getLogs: (deviceId, limit = 100) =>
    request(`/api/devices/${deviceId}/logs?limit=${limit}`),

  getRestaurant: () => request("/api/restaurant"),

  updateWhatsapp: (whatsappNumber) =>
    request("/api/restaurant/whatsapp", {
      method: "PATCH",
      body: JSON.stringify({ whatsappNumber }),
    }),

  // Perfil / faturação do restaurante (morada, NIF, contactos…).
  updateRestaurant: (payload) =>
    request("/api/restaurant", { method: "PATCH", body: JSON.stringify(payload) }),

  // ---- Painel de admin ----
  listClients: () => request("/api/admin/clients"),

  createClient: (payload) =>
    request("/api/admin/clients", { method: "POST", body: JSON.stringify(payload) }),

  // O admin retifica o perfil/faturação de um cliente (patch parcial).
  adminUpdateClient: (restaurantId, payload) =>
    request(`/api/admin/clients/${restaurantId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  adminDevices: (restaurantId) => request(`/api/admin/clients/${restaurantId}/devices`),

  adminCreateDevice: (restaurantId, payload) =>
    request(`/api/admin/clients/${restaurantId}/devices`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  adminLogs: (restaurantId, deviceId, limit = 100) =>
    request(`/api/admin/clients/${restaurantId}/devices/${deviceId}/logs?limit=${limit}`),

  // Provisionar arcas sem dono (fábrica) e listar as por emparelhar.
  adminProvisionDevice: (payload) =>
    request("/api/admin/devices", { method: "POST", body: JSON.stringify(payload) }),

  adminUnclaimedDevices: () => request("/api/admin/devices/unclaimed"),

  // Elimina um cliente e todos os dados associados
  deleteClient: (restaurantId) =>
    request(`/api/admin/clients/${restaurantId}`, { method: "DELETE" }),

  // Devolve um Blob (PDF), não JSON — não pode passar por request().
  async downloadDeviceReport(deviceId, month, year) {
    const token = getToken();
    const res = await fetch(
      `${API_BASE}/api/devices/${deviceId}/report/pdf?month=${month}&year=${year}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Não foi possível gerar o relatório.");
    }
    return res.blob();
  },
};

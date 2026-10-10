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

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401) {
    clearToken();
    window.location.href = "/login";
    return;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Erro no pedido.");
  return data;
}

export const api = {
  login: (email, password) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (email, password, restaurantName) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, restaurantName }),
    }),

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

  // ---- Painel de admin ----
  listClients: () => request("/api/admin/clients"),

  createClient: (payload) =>
    request("/api/admin/clients", { method: "POST", body: JSON.stringify(payload) }),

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

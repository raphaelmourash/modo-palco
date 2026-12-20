import axios from "axios";

const KEY_STORAGE = "modo_palco_key";
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* cota cheia */
  }
};

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3001/api",
  timeout: 15000,
});

api.interceptors.request.use((cfg) => {
  const key = localStorage.getItem(KEY_STORAGE);
  if (key) cfg.headers["x-api-key"] = key;
  return cfg;
});

export const getWriteKey = () => localStorage.getItem(KEY_STORAGE) || "";
export const setWriteKey = (k) =>
  k ? localStorage.setItem(KEY_STORAGE, k) : localStorage.removeItem(KEY_STORAGE);

export function errorMessage(err) {
  if (err?.response?.status === 401) {
    return "Chave de ediÃ§Ã£o ausente ou invÃ¡lida (Ã­cone de engrenagem no topo).";
  }
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    (err?.code === "ERR_NETWORK" ? "Sem conexÃ£o com a API." : err?.message) ||
    "Erro inesperado"
  );
}

// ---------- Roteiros ----------
export async function fetchMasses() {
  try {
    const { data } = await api.get("/masses");
    write("modo_palco_masses", data);
    return { data, offline: false };
  } catch (err) {
    const cached = read("modo_palco_masses");
    if (cached) return { data: cached, offline: true };
    throw err;
  }
}

export const createMass = async (body) => (await api.post("/masses", body)).data;
export const updateMass = async (id, body) => (await api.put(`/masses/${id}`, body)).data;
export const deleteMass = (id) => api.delete(`/masses/${id}`);
export const duplicateMass = async (id) => (await api.post(`/masses/${id}/duplicate`)).data;

export async function fetchMassById(id) {
  const { data } = await api.get(`/masses/${id}`);
  write(`modo_palco_mass_${id}`, data); // cÃ³pia para usar sem internet
  return data;
}

export const getCachedMass = (id) => read(`modo_palco_mass_${id}`);

export const addMassItem = async (massId, body) =>
  (await api.post(`/masses/${massId}/items`, body)).data;
export const updateMassItem = async (itemId, body) =>
  (await api.patch(`/mass-items/${itemId}`, body)).data;
export const removeMassItem = (itemId) => api.delete(`/mass-items/${itemId}`);
export const reorderMass = async (massId, order) =>
  (await api.put(`/masses/${massId}/order`, { order })).data;
export const saveSlideDurations = (itemId, slideDurations) =>
  updateMassItem(itemId, { slideDurations });

// ---------- Cantos ----------
export const fetchSongs = async (q = "") =>
  (await api.get("/songs", { params: q ? { q } : {} })).data;
export const fetchSong = async (id) => (await api.get(`/songs/${id}`)).data;
export const createSong = async (body) => (await api.post("/songs", body)).data;
export const updateSong = async (id, body) => (await api.put(`/songs/${id}`, body)).data;
export const deleteSong = (id, force = false) =>
  api.delete(`/songs/${id}`, { params: force ? { force: true } : {} });

// ---------- ImportaÃ§Ã£o de letras (provedores abertos, sÃ³ letra) ----------
export const searchLyrics = async ({ q, provider = "lrclib", artist, title }) => {
  const params =
    provider === "lyricsovh"
      ? { provider, artist, title: title ?? q, q }
      : { q, provider, artist, title };
  const { data } = await api.get("/import/search", { params });
  return Array.isArray(data) ? data : (data?.results ?? []);
};

// ---------- PreferÃªncias do palco (por roteiro) ----------
export const loadPrefs = (massId) => read(`modo_palco_prefs_${massId}`) || {};
export const savePrefs = (massId, prefs) => write(`modo_palco_prefs_${massId}`, prefs);
export const loadView = () => read("modo_palco_view") || {};
export const saveView = (v) => write("modo_palco_view", v);
// ---------- Liturgia ----------
export async function obterSugestoesLiturgicas(massId, params = {}) {
  const { data } = await api.get(`/masses/${massId}/sugestoes-liturgicas`, {
    params,
  });
  return data;
}

export async function revisarLiturgiaMassa(massId, body = {}) {
  const { data } = await api.post(`/masses/${massId}/revisar-liturgia`, body);
  return data;
}
export const fetchLiturgyContext = async ({ date, massType = "day", locale = "pt-BR", occasion = null }) => {
const params = { date, massType, locale };
if (occasion) params.occasion = occasion;
const { data } = await api.get("/liturgy/context", { params });
return data;
};

export const fetchLiturgySuggestions = async (payload) => {
const { data } = await api.post("/liturgy/suggestions", payload);
return data;
};
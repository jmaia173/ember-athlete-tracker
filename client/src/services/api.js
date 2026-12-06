// Data layer (client): all HTTP calls to the Ember API live here.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const TOKEN_KEY = 'ember_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Please try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong');
  }
  return data;
}

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  me: () => request('/auth/me'),
};

export const sessionsApi = {
  list: () => request('/sessions'),
  create: (payload) => request('/sessions', { method: 'POST', body: payload }),
  update: (id, payload) => request(`/sessions/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => request(`/sessions/${id}`, { method: 'DELETE' }),
};

export const checkInsApi = {
  list: () => request('/checkins'),
  save: (payload) => request('/checkins', { method: 'POST', body: payload }),
  remove: (id) => request(`/checkins/${id}`, { method: 'DELETE' }),
};

export const loadApi = {
  weekly: ({ today, tzOffset }) => {
    const params = new URLSearchParams({ today, tzOffset });
    return request(`/load/weekly?${params.toString()}`);
  },
  history: ({ today, tzOffset, weeks = 4 }) => {
    const params = new URLSearchParams({ today, tzOffset, weeks });
    return request(`/load/history?${params.toString()}`);
  },
};

export const readinessApi = {
  get: () => request('/readiness'),
};

export const alertsApi = {
  list: () => request('/alerts'),
};

// Athlete side: approve, deny, or revoke coach access.
export const accessApi = {
  list: () => request('/access'),
  approve: (id) => request(`/access/${id}/approve`, { method: 'POST' }),
  remove: (id) => request(`/access/${id}`, { method: 'DELETE' }),
};

// Coach side: request access and read approved athletes (read-only).
export const coachApi = {
  requestAccess: (email) => request('/coach/requests', { method: 'POST', body: { email } }),
  requests: () => request('/coach/requests'),
  cancel: (id) => request(`/coach/requests/${id}`, { method: 'DELETE' }),
  athletes: () => request('/coach/athletes'),
};

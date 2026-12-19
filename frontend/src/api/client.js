const BASE_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/+$/, '')}/api`
  : '/api';

function getToken() {
  return localStorage.getItem('dsa_token') || sessionStorage.getItem('dsa_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 65000);

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Server took too long to respond. Please try again in a moment.');
    }
    throw new Error('Unable to reach the backend server. Please check your connection or backend URL.');
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401 || res.status === 403) {
    if (!path.startsWith('/auth/')) {
      localStorage.removeItem('dsa_token');
      localStorage.removeItem('dsa_user');
      sessionStorage.removeItem('dsa_token');
      sessionStorage.removeItem('dsa_user');
      sessionStorage.removeItem('dsa_guest');
      window.location.href = '/login';
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  guestLogin: () => request('/auth/guest', { method: 'POST' }),
  me: () => request('/auth/me'),

  // Sheets & Questions
  getSheets: () => request('/sheets'),
  getQuestions: (sheetId) => request(sheetId ? `/sheets/${sheetId}/questions` : '/sheet-questions'),
  getQuestionDetail: (id) => request(`/sheet-questions/${id}`),
  getEditorial: (id) => request(`/sheet-questions/${id}/editorial`),

  // Progress
  updateProgress: (id, body) => request(`/sheet-questions/${id}/progress`, { method: 'PUT', body: JSON.stringify(body) }),

  // Attempts
  getAttempts: (id) => request(`/sheet-questions/${id}/attempts`),
  recordAttempt: (id, body) => request(`/sheet-questions/${id}/attempts`, { method: 'POST', body: JSON.stringify(body) }),
  executeCode: (id, body) => request(`/sheet-questions/${id}/execute`, { method: 'POST', body: JSON.stringify(body) }),
  getAttemptStats: (range = 'all') => request(`/attempts/statistics?range=${range}`),

  // Dashboard
  getOverview: (range = 'all') => request(`/dashboard/overview?range=${range}`),
  getDashboardSheets: (range = 'all') => request(`/dashboard/sheets?range=${range}`),
  getDifficulty: (range = 'all') => request(`/dashboard/difficulty?range=${range}`),
  getTopics: (range = 'all') => request(`/dashboard/topics?range=${range}`),
  getWeakAreas: (range = 'all') => request(`/dashboard/weak-areas?range=${range}`),
  getRecentActivity: (limit = 10) => request(`/dashboard/recent-activity?limit=${limit}`),
};

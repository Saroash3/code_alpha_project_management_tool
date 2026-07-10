const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('pm_token');
}

function setSession(token, user) {
  localStorage.setItem('pm_token', token);
  localStorage.setItem('pm_user', JSON.stringify(user));
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('pm_user'));
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem('pm_token');
  localStorage.removeItem('pm_user');
}

async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearSession();
      if (!location.pathname.endsWith('login.html')) {
        location.href = '/login.html';
      }
    }
    throw new Error(data.message || 'Something went wrong');
  }

  return data;
}

async function apiUpload(path, formData) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearSession();
      if (!location.pathname.endsWith('login.html')) {
        location.href = '/login.html';
      }
    }
    throw new Error(data.message || 'Something went wrong');
  }

  return data;
}

function requireAuthOrRedirect() {
  if (!getToken()) {
    location.href = '/login.html';
    return false;
  }
  return true;
}

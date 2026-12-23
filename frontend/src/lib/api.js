export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(payload.message || `Request failed (${response.status})`, response.status);
  return payload;
}

export function query(params) {
  const values = Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null);
  return values.length ? `?${new URLSearchParams(values)}` : '';
}

export function dateLabel(value) {
  return value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

export function initials(value) {
  return (value || '?').trim().slice(0, 2).toUpperCase();
}

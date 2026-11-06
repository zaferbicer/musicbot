const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

export interface SessionUser {
  id: string;
  username: string;
}

export interface AuthResponse {
  token: string;
  user: SessionUser;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  if (!response.ok) throw new Error((await response.json()).error ?? 'Request failed');
  return response.json();
}

export function login(username: string) {
  return apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username })
  });
}

export function createRoom(token: string, payload: { name: string; visibility: string; mediaUrl: string; mediaProvider: string }) {
  return apiFetch<{ room: Room }>('/api/rooms', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export function joinRoom(token: string, roomIdOrInvite: string) {
  return apiFetch<{ room: Room }>(`/api/rooms/${roomIdOrInvite}/join`, { method: 'POST' }, token);
}

export interface Room {
  id: string;
  name: string;
  visibility: 'public' | 'private';
  invite_code: string;
  media_url: string;
  media_provider: 'youtube' | 'mp4';
}


export async function uploadMp4(token: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await fetch(`${API_URL}/api/uploads/mp4`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form
  });
  if (!response.ok) throw new Error((await response.json()).error ?? 'Upload failed');
  return response.json() as Promise<{ mediaProvider: 'mp4'; mediaUrl: string }>;
}

import { io, Socket } from 'socket.io-client';

function resolveSocketUrl(): string {
  const explicit = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  const apiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (apiUrl) return apiUrl.replace(/\/api$/, '');
  return 'http://localhost:4000';
}

export const SOCKET_BASE_URL = resolveSocketUrl();

export const socket: Socket = io(SOCKET_BASE_URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  transports: ['websocket', 'polling'],
});

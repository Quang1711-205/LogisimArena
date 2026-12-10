import { User } from '../types/auth';

const ACCESS_TOKEN_KEY = 'logisim_token';
const REFRESH_TOKEN_KEY = 'logisim_refresh_token';
const USER_KEY = 'logisim_user';

export const AUTH_EXPIRED_EVENT = 'logisim:auth-expired';

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setAuthSession(user: User, accessToken: string, refreshToken?: string | null) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function updateStoredTokens(accessToken: string, refreshToken?: string | null, user?: User | null) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function clearAuthSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function notifyAuthExpired() {
  clearAuthSession();
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
}

export function getHomeRouteForRole(role?: string | null): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'TEACHER') return '/teacher/rooms';
  if (role === 'STUDENT') return '/student';
  return '/login';
}


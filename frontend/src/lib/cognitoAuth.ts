/**
 * Lightweight Cognito Hosted UI OAuth2 PKCE helper for VITE_AUTH_MODE=cognito.
 * Requires VITE_COGNITO_DOMAIN (e.g. https://blanketrun-prod.auth.ap-south-1.amazoncognito.com)
 * and VITE_COGNITO_CLIENT_ID. Unused when VITE_AUTH_MODE=dev.
 */

const TOKEN_STORAGE_KEY = 'blanketrun_cognito_tokens';
const VERIFIER_STORAGE_KEY = 'blanketrun_pkce_verifier';

interface StoredCognitoTokens {
  idToken: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

function getCognitoConfig() {
  const domain = (import.meta.env.VITE_COGNITO_DOMAIN || '').replace(/\/$/, '');
  const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID || '';
  const redirectUri =
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:5173/';
  return { domain, clientId, redirectUri };
}

export function isCognitoConfigured(): boolean {
  const { domain, clientId } = getCognitoConfig();
  return Boolean(domain && clientId);
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

function readStoredTokens(): StoredCognitoTokens | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredCognitoTokens;
  } catch {
    return null;
  }
}

function saveStoredTokens(tokens: StoredCognitoTokens): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  }
}

export async function completeCognitoCallbackIfPresent(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  if (!code) return false;

  const { domain, clientId, redirectUri } = getCognitoConfig();
  const verifier = window.sessionStorage.getItem(VERIFIER_STORAGE_KEY);
  if (!domain || !clientId || !verifier) return false;

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  const res = await fetch(`${domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`Cognito token exchange failed (${res.status})`);
  }

  const data = (await res.json()) as {
    id_token: string;
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };

  saveStoredTokens({
    idToken: data.id_token,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  });

  window.sessionStorage.removeItem(VERIFIER_STORAGE_KEY);
  params.delete('code');
  params.delete('state');
  const nextSearch = params.toString();
  const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
  window.history.replaceState({}, '', cleanUrl);
  return true;
}

export async function getCognitoIdToken(): Promise<string | null> {
  const stored = readStoredTokens();
  if (!stored) return null;

  if (Date.now() < stored.expiresAt - 60_000) {
    return stored.idToken;
  }

  const { domain, clientId } = getCognitoConfig();
  if (!stored.refreshToken || !domain || !clientId) {
    return null;
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: stored.refreshToken,
  });

  const res = await fetch(`${domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }

  const data = (await res.json()) as {
    id_token: string;
    access_token: string;
    expires_in?: number;
  };

  const refreshed: StoredCognitoTokens = {
    idToken: data.id_token,
    accessToken: data.access_token,
    refreshToken: stored.refreshToken,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  saveStoredTokens(refreshed);
  return refreshed.idToken;
}

export async function startCognitoSignIn(): Promise<void> {
  const { domain, clientId, redirectUri } = getCognitoConfig();
  if (!domain || !clientId) {
    throw new Error('Cognito environment variables (VITE_COGNITO_DOMAIN, VITE_COGNITO_CLIENT_ID) are not set.');
  }

  const { verifier, challenge } = await createPkcePair();
  window.sessionStorage.setItem(VERIFIER_STORAGE_KEY, verifier);

  const authUrl = new URL(`${domain}/oauth2/authorize`);
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('code_challenge', challenge);

  window.location.assign(authUrl.toString());
}

export function signOutCognito(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(VERIFIER_STORAGE_KEY);

  const { domain, clientId, redirectUri } = getCognitoConfig();
  if (domain && clientId) {
    const logoutUrl = new URL(`${domain}/logout`);
    logoutUrl.searchParams.set('client_id', clientId);
    logoutUrl.searchParams.set('logout_uri', redirectUri);
    window.location.assign(logoutUrl.toString());
  }
}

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
  isDemo?: boolean;
}

function getCognitoConfig() {
  const domain = (import.meta.env.VITE_COGNITO_DOMAIN || '').replace(/\/$/, '');
  const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID || '';
  const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID || '';
  const demoEmail = (import.meta.env.VITE_DEMO_EMAIL || '').trim();
  const demoPassword = import.meta.env.VITE_DEMO_PASSWORD || '';
  const region = userPoolId.includes('_') ? userPoolId.split('_')[0]! : 'ap-southeast-2';
  const idpEndpoint = `https://cognito-idp.${region}.amazonaws.com/`;
  const redirectUri =
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:5173/';
  return { domain, clientId, userPoolId, demoEmail, demoPassword, region, idpEndpoint, redirectUri };
}

export function isCognitoConfigured(): boolean {
  const { clientId } = getCognitoConfig();
  return Boolean(clientId);
}

export function isDemoSignInConfigured(): boolean {
  const { clientId, demoEmail, demoPassword } = getCognitoConfig();
  return Boolean(clientId && demoEmail && demoPassword);
}

export function isDemoSession(): boolean {
  return Boolean(readStoredTokens()?.isDemo);
}

interface CognitoErrorPayload {
  __type?: string;
  message?: string;
  Message?: string;
}

async function callCognitoIdp<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  const { idpEndpoint } = getCognitoConfig();
  const res = await fetch(idpEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as T & CognitoErrorPayload;
  if (!res.ok) {
    const rawMsg = data.message || data.Message || `Authentication failed (${res.status})`;
    const err = new Error(rawMsg) as Error & { code?: string };
    err.code = data.__type?.split('#').pop();
    throw err;
  }
  return data;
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

  const { clientId } = getCognitoConfig();
  if (!stored.refreshToken || !clientId) {
    return null;
  }

  try {
    const data = await callCognitoIdp<{
      AuthenticationResult?: {
        IdToken?: string;
        AccessToken?: string;
        ExpiresIn?: number;
      };
    }>('InitiateAuth', {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: clientId,
      AuthParameters: {
        REFRESH_TOKEN: stored.refreshToken,
      },
    });

    const auth = data.AuthenticationResult;
    if (!auth?.IdToken || !auth?.AccessToken) {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }

    const refreshed: StoredCognitoTokens = {
      idToken: auth.IdToken,
      accessToken: auth.AccessToken,
      refreshToken: stored.refreshToken,
      expiresAt: Date.now() + (auth.ExpiresIn ?? 3600) * 1000,
      isDemo: stored.isDemo,
    };
    saveStoredTokens(refreshed);
    return refreshed.idToken;
  } catch {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }
}

export async function signInWithPassword(
  email: string,
  password: string,
  opts?: { isDemo?: boolean },
): Promise<void> {
  const { clientId } = getCognitoConfig();
  if (!clientId) {
    throw new Error('Cognito client ID is not configured.');
  }

  const data = await callCognitoIdp<{
    AuthenticationResult?: {
      IdToken?: string;
      AccessToken?: string;
      RefreshToken?: string;
      ExpiresIn?: number;
    };
    ChallengeName?: string;
  }>('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: clientId,
    AuthParameters: {
      USERNAME: email.trim().toLowerCase(),
      PASSWORD: password,
    },
  });

  if (data.ChallengeName) {
    throw new Error(`Additional authentication step required (${data.ChallengeName}).`);
  }

  const auth = data.AuthenticationResult;
  if (!auth?.IdToken || !auth?.AccessToken) {
    throw new Error('Cognito did not return valid session tokens.');
  }

  saveStoredTokens({
    idToken: auth.IdToken,
    accessToken: auth.AccessToken,
    refreshToken: auth.RefreshToken,
    expiresAt: Date.now() + (auth.ExpiresIn ?? 3600) * 1000,
    isDemo: opts?.isDemo,
  });
}

export async function signInAsDemo(): Promise<void> {
  const { demoEmail, demoPassword } = getCognitoConfig();
  if (!demoEmail || !demoPassword) {
    throw new Error('Demo access is not configured for this environment.');
  }
  await signInWithPassword(demoEmail, demoPassword, { isDemo: true });
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<{ userConfirmed: boolean }> {
  const { clientId } = getCognitoConfig();
  if (!clientId) {
    throw new Error('Cognito client ID is not configured.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const data = await callCognitoIdp<{ UserConfirmed?: boolean }>('SignUp', {
    ClientId: clientId,
    Username: normalizedEmail,
    Password: password,
    UserAttributes: [
      { Name: 'email', Value: normalizedEmail },
      { Name: 'name', Value: name.trim() },
    ],
  });

  return { userConfirmed: Boolean(data.UserConfirmed) };
}

export async function confirmSignUpCode(email: string, code: string): Promise<void> {
  const { clientId } = getCognitoConfig();
  if (!clientId) {
    throw new Error('Cognito client ID is not configured.');
  }

  await callCognitoIdp('ConfirmSignUp', {
    ClientId: clientId,
    Username: email.trim().toLowerCase(),
    ConfirmationCode: code.trim(),
  });
}

export async function resendSignUpCode(email: string): Promise<void> {
  const { clientId } = getCognitoConfig();
  if (!clientId) {
    throw new Error('Cognito client ID is not configured.');
  }

  await callCognitoIdp('ResendConfirmationCode', {
    ClientId: clientId,
    Username: email.trim().toLowerCase(),
  });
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
  const stored = readStoredTokens();
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(VERIFIER_STORAGE_KEY);

  // Skip GlobalSignOut for the shared demo guest account so concurrent demo visitors stay signed in.
  if (stored?.accessToken && !stored.isDemo) {
    void callCognitoIdp('GlobalSignOut', { AccessToken: stored.accessToken }).catch(() => {});
  }
}

import crypto from 'crypto';
import type { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'Solvix_auth';
export const OAUTH_STATE_COOKIE_NAME = 'Solvix_oauth_state';

export interface SessionUser {
  sub: string;
  email: string;
  name: string;
  picture?: string | null;
}

export interface SessionPayload {
  user: SessionUser;
  expiresAt: number;
  provider?: 'supabase' | 'auth0';
}

const globalForSecret = globalThis as typeof globalThis & {
  __solvixDevSessionSecret?: string;
};

function getSessionSecret(): string | null {
  const configured =
    process.env.AUTH_SESSION_SECRET ||
    process.env.AUTH0_SECRET ||
    process.env.AUTH0_CLIENT_SECRET;

  if (configured && configured.length >= 16) {
    return configured;
  }

  if (process.env.NODE_ENV !== 'production') {
    if (!globalForSecret.__solvixDevSessionSecret) {
      globalForSecret.__solvixDevSessionSecret = crypto.randomBytes(32).toString('hex');
    }
    return globalForSecret.__solvixDevSessionSecret;
  }

  return null;
}

export function isSessionSigningConfigured(): boolean {
  return getSessionSecret() !== null;
}

function signData(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

export function createSessionToken(payload: SessionPayload): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error(
      'Session signing secret is missing. Set AUTH_SESSION_SECRET in your environment (at least 16 characters).'
    );
  }

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signData(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;

  const secret = getSessionSecret();
  if (!secret) return null;

  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0) return null;

  const encoded = token.slice(0, dotIndex);
  const signature = token.slice(dotIndex + 1);
  if (!encoded || !signature) return null;

  const expected = signData(encoded, secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed !== 'object' || !parsed.user?.sub) {
      return null;
    }
    if (typeof parsed.expiresAt === 'number' && parsed.expiresAt < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

type CookieStore = Awaited<ReturnType<typeof cookies>>;

export function getVerifiedSession(cookieStore: CookieStore): SessionPayload | null {
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}

export function setSessionCookie(
  cookieStore: CookieStore,
  payload: SessionPayload,
  maxAgeSeconds: number
): void {
  const token = createSessionToken(payload);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: maxAgeSeconds,
    path: '/',
  });
}

export function clearSessionCookie(cookieStore: CookieStore): void {
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function getAuthConfigStatus() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const auth0Domain = process.env.AUTH0_DOMAIN || process.env.NEXT_PUBLIC_AUTH0_DOMAIN;
  const auth0ClientId = process.env.AUTH0_CLIENT_ID || process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID;
  const auth0ClientSecret = process.env.AUTH0_CLIENT_SECRET;

  return {
    supabaseConfigured: Boolean(
      supabaseUrl &&
        supabaseAnonKey &&
        !supabaseUrl.includes('your-project.supabase.co')
    ),
    auth0Configured: Boolean(
      auth0Domain &&
        auth0ClientId &&
        auth0ClientSecret &&
        !auth0Domain.includes('your-tenant.us.auth0.com')
    ),
    sessionSigningConfigured: isSessionSigningConfigured(),
  };
}

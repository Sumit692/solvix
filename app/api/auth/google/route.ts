import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getAuthConfigStatus, OAUTH_STATE_COOKIE_NAME } from '@/lib/session';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const mode = searchParams.get('mode');
  const fallbackPage = mode === 'signup' ? '/register' : '/login';

  const config = getAuthConfigStatus();
  if (!config.auth0Configured) {
    return NextResponse.redirect(
      new URL(`${fallbackPage}?error=oauth_not_configured`, request.url)
    );
  }

  if (!config.sessionSigningConfigured) {
    return NextResponse.redirect(
      new URL(`${fallbackPage}?error=session_not_configured`, request.url)
    );
  }

  const domain = (process.env.AUTH0_DOMAIN || process.env.NEXT_PUBLIC_AUTH0_DOMAIN)!;
  const clientId = (process.env.AUTH0_CLIENT_ID || process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID)!;
  const baseUrl = process.env.APP_BASE_URL || origin;
  const redirectUri = `${baseUrl.replace(/\/$/, '')}/api/auth/callback`;

  const state = crypto.randomBytes(24).toString('base64url');
  const cookieStore = await cookies();
  cookieStore.set(OAUTH_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'openid profile email',
    connection: 'google-oauth2',
    state,
  });

  if (mode === 'signup') {
    params.set('screen_hint', 'signup');
  }

  return NextResponse.redirect(`https://${domain}/authorize?${params.toString()}`);
}

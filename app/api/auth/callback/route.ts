import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  getAuthConfigStatus,
  OAUTH_STATE_COOKIE_NAME,
  setSessionCookie,
} from '@/lib/session';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  if (error) {
    console.error('OAuth error:', error, searchParams.get('error_description'));
    return NextResponse.redirect(new URL('/login?error=oauth_failed', request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=no_code', request.url));
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE_NAME);

  if (!state || !expectedState) {
    return NextResponse.redirect(new URL('/login?error=invalid_state', request.url));
  }

  const stateBuf = Buffer.from(state, 'utf8');
  const expectedBuf = Buffer.from(expectedState, 'utf8');
  if (stateBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(stateBuf, expectedBuf)) {
    return NextResponse.redirect(new URL('/login?error=invalid_state', request.url));
  }

  const config = getAuthConfigStatus();
  if (!config.auth0Configured) {
    return NextResponse.redirect(new URL('/login?error=oauth_not_configured', request.url));
  }

  if (!config.sessionSigningConfigured) {
    return NextResponse.redirect(new URL('/login?error=session_not_configured', request.url));
  }

  try {
    const domain = (process.env.AUTH0_DOMAIN || process.env.NEXT_PUBLIC_AUTH0_DOMAIN)!;
    const clientId = (process.env.AUTH0_CLIENT_ID || process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID)!;
    const clientSecret = process.env.AUTH0_CLIENT_SECRET!;
    const baseUrl = (process.env.APP_BASE_URL || origin).replace(/\/$/, '');

    const tokenResponse = await fetch(`https://${domain}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${baseUrl}/api/auth/callback`,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error('Token exchange error:', tokenData);
      return NextResponse.redirect(
        new URL('/login?error=token_exchange_failed', request.url)
      );
    }

    const userInfoResponse = await fetch(`https://${domain}/userinfo`, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!userInfoResponse.ok) {
      return NextResponse.redirect(new URL('/login?error=userinfo_failed', request.url));
    }

    const userInfo = await userInfoResponse.json().catch(() => null);
    if (!userInfo?.sub || !userInfo?.email) {
      return NextResponse.redirect(new URL('/login?error=userinfo_failed', request.url));
    }

    const expiresIn =
      typeof tokenData.expires_in === 'number' && tokenData.expires_in > 0
        ? tokenData.expires_in
        : 86400;

    setSessionCookie(
      cookieStore,
      {
        user: {
          sub: String(userInfo.sub),
          email: String(userInfo.email),
          name: String(
            userInfo.name || userInfo.nickname || userInfo.email.split('@')[0]
          ),
          picture: typeof userInfo.picture === 'string' ? userInfo.picture : null,
        },
        expiresAt: Date.now() + expiresIn * 1000,
        provider: 'auth0',
      },
      expiresIn
    );

    return NextResponse.redirect(new URL('/home', request.url));
  } catch (err) {
    console.error('OAuth callback error:', err);
    return NextResponse.redirect(new URL('/login?error=callback_failed', request.url));
  }
}

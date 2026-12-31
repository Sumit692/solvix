import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getAuthConfigStatus, setSessionCookie } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const config = getAuthConfigStatus();
    if (!config.supabaseConfigured) {
      return NextResponse.json(
        {
          error:
            'Email login is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.',
        },
        { status: 503 }
      );
    }

    if (!config.sessionSigningConfigured) {
      return NextResponse.json(
        {
          error:
            'Server session signing is not configured. Set AUTH_SESSION_SECRET in your environment.',
        },
        { status: 503 }
      );
    }

    const loginResponse = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        },
        body: JSON.stringify({ email, password }),
        signal: AbortSignal.timeout(10000),
      }
    );

    const loginData = await loginResponse.json().catch(() => ({}));

    if (!loginResponse.ok) {
      console.error('Supabase login error:', loginData);
      return NextResponse.json(
        {
          error:
            loginData.error_description ||
            loginData.msg ||
            'Invalid email or password',
        },
        { status: 401 }
      );
    }

    const user = loginData.user;
    if (!user?.id || !user?.email) {
      return NextResponse.json(
        { error: 'Unexpected authentication response' },
        { status: 502 }
      );
    }

    const expiresIn =
      typeof loginData.expires_in === 'number' && loginData.expires_in > 0
        ? loginData.expires_in
        : 3600;

    const sessionUser = {
      sub: String(user.id),
      email: String(user.email),
      name: String(user.user_metadata?.name || user.email.split('@')[0]),
      picture: null,
    };

    const cookieStore = await cookies();
    setSessionCookie(
      cookieStore,
      {
        user: sessionUser,
        expiresAt: Date.now() + expiresIn * 1000,
        provider: 'supabase',
      },
      expiresIn
    );

    return NextResponse.json({
      success: true,
      user: sessionUser,
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Unable to sign in right now. Please try again.' },
      { status: 500 }
    );
  }
}

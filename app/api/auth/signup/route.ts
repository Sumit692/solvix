import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getAuthConfigStatus, setSessionCookie } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    const config = getAuthConfigStatus();
    if (!config.supabaseConfigured) {
      return NextResponse.json(
        {
          error:
            'Email signup is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.',
        },
        { status: 503 }
      );
    }

    const signupResponse = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/signup`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        },
        body: JSON.stringify({
          email,
          password,
          data: {
            name: name || email.split('@')[0],
          },
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    const signupData = await signupResponse.json().catch(() => ({}));

    if (!signupResponse.ok) {
      console.error('Signup error:', signupData);
      const errorMessage =
        signupData.error_description ||
        signupData.msg ||
        signupData.error ||
        'Failed to create account';

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    const session = signupData.session;
    const user = signupData.user;

    if (!session) {
      return NextResponse.json({
        success: true,
        message: 'Account created! Please check your email to verify your account before signing in.',
        requiresLogin: true,
      });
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

    const expiresIn =
      typeof session.expires_in === 'number' && session.expires_in > 0
        ? session.expires_in
        : 3600;

    const sessionUser = {
      sub: String(user.id),
      email: String(user.email),
      name: String(user.user_metadata?.name || name || email.split('@')[0]),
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
    console.error('Signup error:', error);
    return NextResponse.json(
      { error: 'Unable to create account right now. Please try again.' },
      { status: 500 }
    );
  }
}

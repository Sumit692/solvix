import { NextRequest, NextResponse } from 'next/server';
import { getAuthConfigStatus } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const config = getAuthConfigStatus();
    if (!config.supabaseConfigured) {
      return NextResponse.json(
        {
          error:
            'Password reset is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.',
        },
        { status: 503 }
      );
    }

    const origin = (process.env.APP_BASE_URL || new URL(request.url).origin).replace(/\/$/, '');
    const recoverUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(`${origin}/login`)}`;

    const res = await fetch(recoverUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      console.error('Password reset error:', data);
    }

    // Always return a generic success message to prevent email enumeration
    return NextResponse.json({
      success: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      { error: 'Unable to send reset email right now. Please try again.' },
      { status: 500 }
    );
  }
}

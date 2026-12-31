import { beforeAll, describe, expect, it } from 'vitest';
import { createSessionToken, verifySessionToken } from '@/lib/session';

beforeAll(() => {
  process.env.AUTH_SESSION_SECRET = 'vitest-session-secret-key-at-least-32-chars';
});

describe('session token signing and verification', () => {
  it('round-trips a valid signed session token', () => {
    const payload = {
      user: {
        sub: 'user_123',
        email: 'farmer@example.com',
        name: 'Test User',
        picture: null,
      },
      expiresAt: Date.now() + 60_000,
      provider: 'supabase' as const,
    };

    const token = createSessionToken(payload);
    const verified = verifySessionToken(token);

    expect(verified).not.toBeNull();
    expect(verified?.user.email).toBe('farmer@example.com');
    expect(verified?.provider).toBe('supabase');
  });

  it('rejects unsigned JSON cookies', () => {
    const forged = JSON.stringify({
      user: { sub: 'hacker', email: 'x@y.z', name: 'Forged' },
      expiresAt: Date.now() + 60_000,
    });
    expect(verifySessionToken(forged)).toBeNull();
  });

  it('rejects tampered tokens and expired sessions', () => {
    const valid = createSessionToken({
      user: { sub: 'user_1', email: 'a@b.com', name: 'A' },
      expiresAt: Date.now() + 60_000,
    });
    const [body, sig] = valid.split('.');
    const tamperedBody = Buffer.from(
      JSON.stringify({
        user: { sub: 'admin', email: 'admin@b.com', name: 'Admin' },
        expiresAt: Date.now() + 60_000,
      }),
      'utf8'
    ).toString('base64url');

    expect(verifySessionToken(`${tamperedBody}.${sig}`)).toBeNull();
    expect(verifySessionToken(`${body}.invalid-signature`)).toBeNull();

    const expired = createSessionToken({
      user: { sub: 'user_1', email: 'a@b.com', name: 'A' },
      expiresAt: Date.now() - 1_000,
    });
    expect(verifySessionToken(expired)).toBeNull();
  });
});

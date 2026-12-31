import { createRemoteJWKSet, jwtVerify } from 'jose';

let cachedDomain: string | null = null;
let cachedJWKS: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJWKS(domain: string) {
  if (!cachedJWKS || cachedDomain !== domain) {
    cachedDomain = domain;
    cachedJWKS = createRemoteJWKSet(
      new URL(`https://${domain}/.well-known/jwks.json`)
    );
  }
  return cachedJWKS;
}

export function isM2MAuthConfigured(): boolean {
  const domain = process.env.AUTH0_DOMAIN;
  return Boolean(domain && !domain.includes('your-tenant.us.auth0.com'));
}

export async function verifyM2MToken(request: Request) {
  const domain = process.env.AUTH0_DOMAIN;
  if (!domain || domain.includes('your-tenant.us.auth0.com')) {
    throw new Error('AUTH0_DOMAIN is not configured');
  }

  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or malformed Authorization header');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new Error('Empty bearer token');
  }

  try {
    const jwks = getJWKS(domain);
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://${domain}/`,
      algorithms: ['RS256'],
    });

    return payload;
  } catch (error) {
    console.error('M2M Token Verification Failed:', error);
    throw new Error('Invalid token');
  }
}

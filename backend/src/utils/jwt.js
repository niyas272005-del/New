import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'auth_token';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  }
  return secret;
}

export function signAuthToken(userId, tokenVersion = 0, role = 'USER') {
  return jwt.sign({ sub: userId, tv: tokenVersion, role }, getJwtSecret(), {
    expiresIn: '7d',
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    // Cross-site cookies (e.g. Vercel frontend -> Render backend) require SameSite=None + Secure
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
    path: '/',
    maxAge: TOKEN_TTL_MS,
  };
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
}

export function clearAuthCookie(res) {
  const { maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
}

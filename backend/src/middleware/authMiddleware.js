import { ROLES, User } from '../models/User.js';
import { AUTH_COOKIE_NAME, clearAuthCookie, verifyAuthToken } from '../utils/jwt.js';

export async function authenticateToken(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return res.status(401).json({ message: 'Please log in to continue.' });
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      clearAuthCookie(res);
      return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ message: 'Account not found. Please log in again.' });
    }

    // Check deactivation before tokenVersion so already logged-in deactivated users receive HTTP 403
    if (user.isActive === false) {
      clearAuthCookie(res);
      return res.status(403).json({
        code: 'ACCOUNT_DEACTIVATED',
        message: 'Your account has been deactivated. Please contact the administrator.',
      });
    }

    const tokenVersion = payload.tv ?? 0;
    const currentVersion = user.tokenVersion ?? 0;
    if (tokenVersion !== currentVersion) {
      clearAuthCookie(res);
      return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
    }

    // Always derive the effective role from MongoDB rather than trusting token claims alone
    user.role = user.role === ROLES.ADMIN ? ROLES.ADMIN : ROLES.USER;
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Please log in to continue.' });
    }

    const currentRole = req.user.role === ROLES.ADMIN ? ROLES.ADMIN : ROLES.USER;
    if (!allowedRoles.includes(currentRole)) {
      return res.status(403).json({ message: 'Forbidden: You do not have permission to access this resource.' });
    }

    return next();
  };
}

export const requireAdmin = requireRole(ROLES.ADMIN);
export const requireUser = requireRole(ROLES.USER, ROLES.ADMIN);

// Backward-compatible alias for existing imports
export const requireAuth = authenticateToken;

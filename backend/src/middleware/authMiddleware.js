import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, clearAuthCookie, verifyAuthToken } from '../utils/jwt.js';

export async function requireAuth(req, res, next) {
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

    const tokenVersion = payload.tv ?? 0;
    const currentVersion = user.tokenVersion ?? 0;
    if (tokenVersion !== currentVersion) {
      clearAuthCookie(res);
      return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

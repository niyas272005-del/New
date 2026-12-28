import crypto from 'node:crypto';
import { ROLES, User } from '../models/User.js';
import { sendPasswordResetEmail } from '../utils/email.js';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../utils/jwt.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const FORGOT_PASSWORD_RESPONSE = 'If this email is registered, a reset link has been sent.';
const INVALID_RESET_TOKEN_MESSAGE = 'This reset link is invalid, already used, or has expired.';

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function getClientUrl() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  const firstOrigin = raw
    .split(',')
    .map((origin) => origin.trim())
    .find(Boolean);
  return (firstOrigin || 'http://localhost:5173').replace(/\/+$/, '');
}

export async function signup(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : undefined;

    if (!name) {
      return res.status(400).json({ message: 'Please enter your name.' });
    }
    if (name.length > 80) {
      return res.status(400).json({ message: 'Name must be 80 characters or fewer.' });
    }
    if (!email || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email is already registered.' });
    }

    // Always assign USER role and active status on public registration; ignore client-supplied values
    const user = await User.create({ name, email, password, role: ROLES.USER, isActive: true });
    const token = signAuthToken(user._id.toString(), user.tokenVersion ?? 0, ROLES.USER);
    setAuthCookie(res, token);

    return res.status(201).json({ user: user.toSafeObject() });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'An account with this email is already registered.' });
    }
    if (err?.name === 'ValidationError') {
      const firstError = Object.values(err.errors)[0];
      return res.status(400).json({ message: firstError?.message || 'Invalid signup details.' });
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !EMAIL_PATTERN.test(email) || !password) {
      return res.status(400).json({ message: 'Please enter a valid email and password.' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Wrong email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Wrong email or password.' });
    }

    if (user.isActive === false) {
      clearAuthCookie(res);
      return res.status(403).json({
        code: 'ACCOUNT_DEACTIVATED',
        message: 'Your account has been deactivated. Please contact the administrator.',
      });
    }

    const currentRole = user.role === ROLES.ADMIN ? ROLES.ADMIN : ROLES.USER;
    const token = signAuthToken(user._id.toString(), user.tokenVersion ?? 0, currentRole);
    setAuthCookie(res, token);

    return res.status(200).json({ user: user.toSafeObject() });
  } catch (err) {
    return next(err);
  }
}

export function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({ message: 'Logged out successfully.' });
}

export function getMe(req, res) {
  return res.status(200).json({ user: req.user.toSafeObject() });
}

export async function forgotPassword(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!email || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email }).select(
      '+passwordResetTokenHash +passwordResetExpiresAt'
    );

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      // Overwriting existing fields automatically invalidates any previous reset token
      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = expiresAt;
      await user.save({ validateModifiedOnly: true });

      const resetUrl = `${getClientUrl()}/reset-password?token=${rawToken}`;

      try {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl,
        });
      } catch (emailErr) {
        console.error('Failed to send password reset email:', emailErr.message);
        // Clear the token if the email could not be sent
        await User.updateOne(
          { _id: user._id, passwordResetTokenHash: tokenHash },
          { $set: { passwordResetTokenHash: null, passwordResetExpiresAt: null } }
        );
      }
    }

    // Always return the same message so attackers cannot enumerate registered emails
    return res.status(200).json({ message: FORGOT_PASSWORD_RESPONSE });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : undefined;

    if (!rawToken) {
      return res.status(400).json({ message: INVALID_RESET_TOKEN_MESSAGE });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const tokenHash = hashResetToken(rawToken);

    // Atomically consume the token so it can only ever be used once
    const user = await User.findOneAndUpdate(
      {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      },
      { returnDocument: 'after' }
    );

    if (!user) {
      return res.status(400).json({ message: INVALID_RESET_TOKEN_MESSAGE });
    }

    // Hash new password via pre('save') hook and invalidate all existing JWT sessions
    user.password = password;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    clearAuthCookie(res);

    return res.status(200).json({
      message: 'Your password has been reset. You can now log in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
}

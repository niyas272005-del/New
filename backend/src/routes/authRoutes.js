import { Router } from 'express';
import {
  forgotPassword,
  getMe,
  login,
  logout,
  resetPassword,
  signup,
} from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import {
  forgotPasswordRateLimiter,
  loginRateLimiter,
  resetPasswordRateLimiter,
} from '../middleware/rateLimiters.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', loginRateLimiter, login);
router.post('/logout', logout);
router.get('/me', authenticateToken, getMe);
router.post('/forgot-password', forgotPasswordRateLimiter, forgotPassword);
router.post('/reset-password', resetPasswordRateLimiter, resetPassword);

export default router;

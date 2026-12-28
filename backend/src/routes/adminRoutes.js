import { Router } from 'express';
import {
  createUser,
  deleteUser,
  getAdminOverview,
  getUserById,
  listUsers,
  updateUser,
  updateUserRole,
  updateUserStatus,
} from '../controllers/adminController.js';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// Every route under /api/admin requires a valid JWT AND the ADMIN role from MongoDB
router.use(authenticateToken, requireAdmin);

router.get('/overview', getAdminOverview);
router.get('/users', listUsers);
router.get('/users/:id', getUserById);
router.post('/users', createUser);
router.put('/users/:id', updateUser);
router.patch('/users/:id', updateUser);
router.patch('/users/:id/role', updateUserRole);
router.patch('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);

export default router;

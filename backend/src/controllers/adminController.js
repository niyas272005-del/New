import mongoose from 'mongoose';
import { ROLES, User } from '../models/User.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isProtectedPrimaryAdmin(target) {
  if (target.isPrimaryAdmin) {
    return true;
  }
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(configuredEmail && target.email === configuredEmail && target.role === ROLES.ADMIN);
}

export async function getAdminOverview(req, res, next) {
  try {
    const [totalUsers, adminCount, inactiveUsers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: ROLES.ADMIN }),
      User.countDocuments({ isActive: false }),
    ]);

    return res.status(200).json({
      overview: {
        totalUsers,
        adminCount,
        userCount: Math.max(0, totalUsers - adminCount),
        activeUsers: Math.max(0, totalUsers - inactiveUsers),
        inactiveUsers,
        availableRoles: Object.values(ROLES),
        currentAdmin: req.user.toSafeObject(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const query = {};

    const search = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: pattern }, { email: pattern }];
    }

    const roleFilter = typeof req.query?.role === 'string' ? req.query.role.trim().toUpperCase() : '';
    if (roleFilter === ROLES.ADMIN || roleFilter === ROLES.USER) {
      query.role = roleFilter;
    }

    const statusFilter =
      typeof req.query?.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    if (statusFilter === 'active') {
      query.isActive = { $ne: false };
    } else if (statusFilter === 'inactive') {
      query.isActive = false;
    }

    const hasPagination = req.query?.page !== undefined || req.query?.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
    const limit = hasPagination
      ? Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 10))
      : 1000;
    const skip = hasPagination ? (page - 1) * limit : 0;

    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query)
        .select('name email role isPrimaryAdmin isActive createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    const totalPages = hasPagination ? Math.max(1, Math.ceil(total / limit)) : 1;

    return res.status(200).json({
      users: users.map((user) => user.toSafeObject()),
      pagination: {
        page: hasPagination ? page : 1,
        limit: hasPagination ? limit : total || 1,
        total,
        totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUserById(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const target = await User.findById(id).select(
      'name email role isPrimaryAdmin isActive createdAt updatedAt'
    );
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.status(200).json({ user: target.toSafeObject() });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole =
      typeof req.body?.role === 'string' ? req.body.role.trim().toUpperCase() : ROLES.USER;
    const isActive = req.body?.isActive === undefined ? true : req.body.isActive;

    if (!name) {
      return res.status(400).json({ message: 'Full name is required.' });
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
    if (!Object.values(ROLES).includes(requestedRole)) {
      return res.status(400).json({ message: 'Role must be either ADMIN or USER.' });
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive must be a boolean value.' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ message: 'An account with this email is already registered.' });
    }

    // Never allow creating a second primary admin account
    const user = await User.create({
      name,
      email,
      password,
      role: requestedRole,
      isPrimaryAdmin: false,
      isActive,
    });

    return res.status(201).json({
      message: `Created ${user.role} account for ${user.email}.`,
      user: user.toSafeObject(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'An account with this email is already registered.' });
    }
    if (err?.name === 'ValidationError') {
      const firstError = Object.values(err.errors)[0];
      return res.status(400).json({ message: firstError?.message || 'Invalid user details.' });
    }
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!name) {
      return res.status(400).json({ message: 'Name is required.' });
    }
    if (name.length > 80) {
      return res.status(400).json({ message: 'Name must be 80 characters or fewer.' });
    }
    if (!email || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (email !== target.email) {
      const duplicate = await User.findOne({ email, _id: { $ne: target._id } }).lean();
      if (duplicate) {
        return res.status(409).json({ message: 'An account with this email is already registered.' });
      }
    }

    target.name = name;
    target.email = email;
    await target.save();

    return res.status(200).json({
      message: `Updated ${target.email}.`,
      user: target.toSafeObject(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'An account with this email is already registered.' });
    }
    if (err?.name === 'ValidationError') {
      const firstError = Object.values(err.errors)[0];
      return res.status(400).json({ message: firstError?.message || 'Invalid user details.' });
    }
    return next(err);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const nextRole =
      typeof req.body?.role === 'string' ? req.body.role.trim().toUpperCase() : '';
    if (!Object.values(ROLES).includes(nextRole)) {
      return res.status(400).json({ message: 'Role must be either ADMIN or USER.' });
    }

    if (req.user._id.toString() === id) {
      return res.status(400).json({ message: 'You cannot change your own role.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (isProtectedPrimaryAdmin(target) && nextRole !== ROLES.ADMIN) {
      return res.status(403).json({ message: 'The primary admin account cannot be demoted.' });
    }

    if (target.role === nextRole) {
      return res.status(200).json({
        message: `${target.email} already has the ${nextRole} role.`,
        user: target.toSafeObject(),
      });
    }

    target.role = nextRole;
    // Invalidate existing sessions so the user signs in fresh with their updated role
    target.tokenVersion = (target.tokenVersion ?? 0) + 1;
    await target.save();

    return res.status(200).json({
      message: `Updated ${target.email} role to ${nextRole}. Existing sessions were signed out.`,
      user: target.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (typeof req.body?.isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive must be a boolean value.' });
    }

    const { isActive } = req.body;

    if (req.user._id.toString() === id && isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (isProtectedPrimaryAdmin(target) && isActive === false) {
      return res.status(403).json({ message: 'The primary admin account cannot be deactivated.' });
    }

    target.isActive = isActive;
    // Bump tokenVersion on deactivation so old sessions cannot be reused even after reactivation
    if (isActive === false) {
      target.tokenVersion = (target.tokenVersion ?? 0) + 1;
    }
    await target.save();

    return res.status(200).json({
      message: isActive
        ? `${target.email} has been activated.`
        : `${target.email} has been deactivated.`,
      user: target.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (req.user._id.toString() === id) {
      return res.status(400).json({ message: 'You cannot delete your own account.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (isProtectedPrimaryAdmin(target)) {
      return res.status(403).json({ message: 'The primary admin account cannot be deleted.' });
    }

    await User.deleteOne({ _id: target._id, isPrimaryAdmin: { $ne: true } });

    return res.status(200).json({
      message: `Deleted user ${target.email}.`,
      deletedUserId: target._id.toString(),
    });
  } catch (err) {
    return next(err);
  }
}

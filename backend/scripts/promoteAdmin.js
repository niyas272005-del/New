import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { ROLES, User } from '../src/models/User.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function promoteAdmin() {
  const rawEmail = process.env.ADMIN_EMAIL;
  const adminEmail = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (!adminEmail || !EMAIL_PATTERN.test(adminEmail)) {
    throw new Error(
      'ADMIN_EMAIL is missing or invalid. Set ADMIN_EMAIL in backend/.env or pass it when running this script.'
    );
  }

  await connectDB();

  // Drop legacy single-admin index if present
  const existingIndexes = await User.collection.indexes();
  if (existingIndexes.some((idx) => idx.name === 'unique_single_admin')) {
    await User.collection.dropIndex('unique_single_admin');
  }
  await User.syncIndexes();

  const targetUser = await User.findOne({ email: adminEmail });
  if (!targetUser) {
    throw new Error(
      `No registered account found for ${adminEmail}. Register this account first through the signup page, then re-run this script.`
    );
  }

  if (targetUser.role === ROLES.ADMIN && targetUser.isPrimaryAdmin) {
    console.log(`${adminEmail} is already the primary ADMIN account. No changes made.`);
    return;
  }

  const existingPrimary = await User.findOne({
    isPrimaryAdmin: true,
    _id: { $ne: targetUser._id },
  }).select('email');

  if (existingPrimary) {
    throw new Error(
      `Refusing to designate ${adminEmail} as primary admin: another primary admin account already exists.`
    );
  }

  await User.updateOne(
    { _id: targetUser._id },
    { $set: { role: ROLES.ADMIN, isPrimaryAdmin: true, isActive: true }, $inc: { tokenVersion: 1 } }
  );

  console.log(
    `Successfully designated ${adminEmail} as primary ADMIN. Any previous session for this account has been signed out—please log in again.`
  );
}

promoteAdmin()
  .catch((err) => {
    console.error('Admin promotion failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

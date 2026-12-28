import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { ROLES, User } from '../src/models/User.js';

async function migrateRoles() {
  await connectDB();

  // Assign USER to any legacy account missing a valid role value
  const roleResult = await User.collection.updateMany(
    {
      $or: [
        { role: { $exists: false } },
        { role: null },
        { role: { $nin: Object.values(ROLES) } },
      ],
    },
    { $set: { role: ROLES.USER } }
  );

  // Assign isActive: true to any legacy account missing a boolean isActive value
  const activeResult = await User.collection.updateMany(
    {
      $or: [
        { isActive: { $exists: false } },
        { isActive: null },
        { isActive: { $not: { $type: 'bool' } } },
      ],
    },
    { $set: { isActive: true } }
  );

  // Ensure isPrimaryAdmin defaults to false on legacy documents
  await User.collection.updateMany(
    {
      $or: [
        { isPrimaryAdmin: { $exists: false } },
        { isPrimaryAdmin: null },
      ],
    },
    { $set: { isPrimaryAdmin: false } }
  );

  // Drop the legacy single-admin index so authorized admins can manage additional ADMIN accounts
  const existingIndexes = await User.collection.indexes();
  if (existingIndexes.some((idx) => idx.name === 'unique_single_admin')) {
    await User.collection.dropIndex('unique_single_admin');
    console.log('Dropped legacy index: unique_single_admin');
  }

  // Promote existing sole ADMIN account (or ADMIN_EMAIL match) to primary admin if none is designated yet
  const hasPrimary = await User.countDocuments({ isPrimaryAdmin: true });
  if (hasPrimary === 0) {
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    let candidate = configuredEmail
      ? await User.findOne({ email: configuredEmail, role: ROLES.ADMIN })
      : null;

    if (!candidate) {
      const admins = await User.find({ role: ROLES.ADMIN }).sort({ createdAt: 1 }).limit(1);
      candidate = admins[0] || null;
    }

    if (candidate) {
      await User.updateOne({ _id: candidate._id }, { $set: { isPrimaryAdmin: true } });
      console.log(`Designated primary admin: ${candidate.email}`);
    }
  }

  // Ensure the unique_primary_admin partial index is active
  await User.syncIndexes();

  const [totalUsers, adminCount, primaryCount, inactiveCount] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: ROLES.ADMIN }),
    User.countDocuments({ isPrimaryAdmin: true }),
    User.countDocuments({ isActive: false }),
  ]);

  console.log(`Migration complete: updated ${roleResult.modifiedCount} legacy role(s) to USER.`);
  console.log(`Migration complete: updated ${activeResult.modifiedCount} legacy account(s) to isActive: true.`);
  console.log(
    `Database summary: ${totalUsers} total user(s), ${adminCount} ADMIN account(s), ${primaryCount} primary admin, ${inactiveCount} inactive account(s).`
  );
}

migrateRoles()
  .catch((err) => {
    console.error('Role migration failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

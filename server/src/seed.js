/**
 * npm run seed        -> creates the admin account and default settings
 * npm run seed:demo   -> also adds sample tutors and tuition requirements (marked isSample)
 * npm run seed -- --clear-demo -> removes sample data
 */
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { User, Tutor, Requirement } from './models/index.js';
import { getSettings } from './utils/helpers.js';
import fs from 'node:fs/promises';
import { migrateContent } from './migrate-content.js';
import { interpolate } from '../../shared/catalog.js';
import { getCatalog } from './services/content.js';

const { tutors: SAMPLE_TUTORS, requirements: SAMPLE_REQS, account } = JSON.parse(await fs.readFile(new URL('../data/demo-data.json', import.meta.url), 'utf8'));

async function run() {
  await mongoose.connect(config.mongoUri);
  await Tutor.syncIndexes();
  const args = process.argv.slice(2);

  if (!(await User.exists({ role: 'admin' }))) {
    await User.create({
      name: config.admin.name,
      email: config.admin.email,
      phone: config.admin.phone,
      role: 'admin',
      passwordHash: await bcrypt.hash(config.admin.password, 10),
    });
    console.log(`Admin created: ${config.admin.email}`);
  } else console.log('Admin already exists.');
  await migrateContent(JSON.parse(await fs.readFile(new URL('../data/site-content.json', import.meta.url), 'utf8')));
  const { levelForClass } = await getCatalog();
  const s = await getSettings();
  console.log(`Settings: fee ₹${s.registrationFee}, UPI ${s.upiId}`);

  if (args.includes('--clear-demo')) {
    const users = await User.find({ email: /@sample\.tutorsetu\.in$/ }).select('_id');
    await Tutor.deleteMany({ isSample: true });
    await Requirement.deleteMany({ parent: { $in: users.map((u) => u._id) } });
    await User.deleteMany({ _id: { $in: users.map((u) => u._id) } });
    console.log('Sample data removed.');
  }

  if (args.includes('--demo')) {
    const hash = await bcrypt.hash(account.password, 10);
    for (const [i, t] of SAMPLE_TUTORS.entries()) {
      const email = `tutor${i + 1}@${account.domain}`;
      if (await User.exists({ email })) continue;
      const u = await User.create({ name: t[0], email, phone: `98${String(10000000 + i).slice(0, 8)}`, role: 'tutor', passwordHash: hash });
      await Tutor.create({
        user: u._id, gender: t[1], qualification: t[2], experienceYears: t[3], levels: t[4], boards: t[5], subjects: t[6],
        city: t[7], area: t[8], pincode: t[9], feeMin: t[10], ratingAvg: 0, ratingCount: 0,
        about: interpolate(account.aboutTemplate, { years: t[3], subjects: t[6].join(' and '), boards: t[5].join(', '), city: t[7] }),
        mode: account.mode, feePaid: false, aadhaarStatus: 'not_submitted', status: 'payment_pending', isSample: true,
      });
    }
    const pEmail = `parent@${account.domain}`;
    let parent = await User.findOne({ email: pEmail });
    if (!parent) parent = await User.create({ name: account.parentName, email: pEmail, phone: account.parentPhone, role: 'parent', passwordHash: hash });
    if (!(await Requirement.exists({ parent: parent._id }))) {
      for (const q of SAMPLE_REQS) {
        await Requirement.create({
          parent: parent._id, studentClass: q[0], level: levelForClass(q[0]), board: q[1], subjects: q[2],
          city: q[3], area: q[4], pincode: q[5], budget: q[6], mode: q[7], daysPerWeek: q[8],
          isSample: true,
        });
      }
    }
    console.log('Sample tutors and requirements added. Demo account details are in data/demo-data.json.');
  }
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

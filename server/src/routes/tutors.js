import { Router } from 'express';
import { z } from 'zod';
import { Tutor, Payment, Review } from '../models/index.js';
import { requireAuth, loadTutor } from '../middleware/auth.js';
import { ah, parse, HttpError, publicTutor, recomputeStatus, getSettings } from '../utils/helpers.js';
import { getCatalog } from '../services/content.js';
import { tutorProfileSchema } from './auth.js';
import { confirmProfileUpload } from '../services/profile-uploads.js';
import { uploadIdSchema } from '../services/uploads.js';
import { gcsHelper } from '../helpers/GcsHelper.js';
import { liveTutorFilter, applyCityFilter, locationRegex } from '../utils/visibility.js';

const r = Router();
const tutorOnly = [...requireAuth('tutor'), loadTutor];

/* ---------- Public search ---------- */
r.get(
  '/',
  ah(async (req, res) => {
    const { level, board, subject, q, city, mode, sort = 'rating' } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
    const filter = await applyCityFilter(await liveTutorFilter(), city);
    if (level) filter.levels = level;
    if (board) filter.boards = board;
    if (subject) {
      const entry = (await getCatalog()).SUBJECT_PAGES.find((item) => item.name === subject || item.aliases?.includes(subject));
      filter.subjects = entry?.aliases?.length ? { $in: [entry.name, ...entry.aliases] } : subject;
    }
    if (mode && mode !== 'any') filter.mode = { $in: [mode, 'both'] };
    if (q) {
      const s = String(q).trim();
      if (/^\d{3,6}$/.test(s)) filter.$or = [{ pincode: new RegExp('^' + s) }, { servicePincodes: new RegExp('^' + s) }];
      else {
        const rx = locationRegex(s);
        filter.$or = [{ city: rx }, { area: rx }];
      }
    }
    const order = sort === 'fee' ? { feeMin: 1 } : sort === 'experience' ? { experienceYears: -1 } : { ratingAvg: -1, ratingCount: -1 };
    const [items, total] = await Promise.all([
      Tutor.find(filter).populate('user', 'name').sort(order).skip((page - 1) * limit).limit(limit),
      Tutor.countDocuments(filter),
    ]);
    res.json({ items: items.map((t) => publicTutor(t)), total, page, pages: Math.ceil(total / limit) });
  })
);

/* ---------- Tutor's own profile ---------- */
r.get(
  '/me/profile',
  tutorOnly,
  ah(async (req, res) => {
    const t = req.tutor;
    const [payments, settings] = await Promise.all([
      Payment.find({ tutor: t._id }).sort({ createdAt: -1 }).select('-screenshot -screenshotGcs -pendingTutor -submissionKey'),
      getSettings(),
    ]);
    res.json({
      profile: {
        ...publicTutor(await t.populate('user', 'name phone'), { withContact: true }),
        servicePincodes: t.servicePincodes,
        aadhaarLast4: t.aadhaarLast4,
        aadhaarStatus: t.aadhaarStatus,
        aadhaarVersion: t.aadhaarVersion || 0,
        aadhaarNote: t.aadhaarNote,
        feePaid: t.feePaid,
        status: t.status,
      },
      payments,
      fee: { amount: settings.registrationFee, upiId: settings.upiId, upiName: settings.upiName },
    });
  })
);

r.put(
  '/me/profile',
  tutorOnly,
  ah(async (req, res) => {
    const data = parse(tutorProfileSchema(await getCatalog()), req.body);
    Object.assign(req.tutor, data);
    await req.tutor.save();
    res.json({ ok: true });
  })
);

r.post('/me/photo', tutorOnly, ah(async (req, res) => {
    const { uploadId } = parse(z.object({ uploadId: uploadIdSchema }), req.body);
    const tutor = await confirmProfileUpload({ purpose: 'profile-photo', uploadId, user: req.user, tutor: req.tutor });
    res.json({ photo: publicTutor(tutor).photo });
}));

r.post('/me/aadhaar', tutorOnly, ah(async (req, res) => {
    const { uploadId, last4 } = parse(z.object({ uploadId: uploadIdSchema, last4: z.string().regex(/^\d{4}$/, 'enter the last 4 digits') }), req.body);
    const tutor = await confirmProfileUpload({ purpose: 'aadhaar', uploadId, last4, user: req.user, tutor: req.tutor });
    res.json({ aadhaarStatus: tutor.aadhaarStatus, status: tutor.status });
}));

// Profile photos are public, as were the legacy /uploads/public images. The bucket stays private.
r.get('/:id/photo', ah(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new HttpError(404, 'Photo not found.');
    const tutor = await Tutor.findById(req.params.id);
    if (!tutor?.photoGcs) throw new HttpError(404, 'Photo not found.');
    const url = await gcsHelper.getReadUrl(tutor.photoGcs, { name: 'profile-photo' });
    res.set('Cache-Control', 'no-store').redirect(302, url);
}));

/* ---------- Public profile ---------- */
r.get(
  '/:id',
  ah(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new HttpError(404, 'Tutor not found.');
    const t = await Tutor.findOne({ ...await liveTutorFilter(), _id: req.params.id }).populate('user', 'name');
    if (!t) throw new HttpError(404, 'Tutor not found.');
    const reviews = await Review.find({ tutor: t._id }).populate('parent', 'name').sort({ createdAt: -1 }).limit(20);
    res.json({
      tutor: publicTutor(t),
      reviews: reviews.map((x) => ({
        id: x._id,
        rating: x.rating,
        comment: x.comment,
        by: x.parent?.name?.split(' ')[0] || 'Parent',
        at: x.createdAt,
      })),
    });
  })
);

export default r;

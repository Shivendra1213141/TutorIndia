import { Router } from 'express';
import { z } from 'zod';
import { Payment, Tutor } from '../models/index.js';
import { requireAuth, loadTutor } from '../middleware/auth.js';
import { ah, parse, HttpError, getSettings } from '../utils/helpers.js';
import { gcsHelper } from '../helpers/GcsHelper.js';
import { issueUpload, ownedUpload, verifyUpload, finishUpload, ensureCanSubmitPayment } from '../services/uploads.js';
import { UPLOAD_POLICIES } from '../../../shared/uploads.js';

const r = Router();
const tutorOnly = [...requireAuth('tutor'), loadTutor];
const confirmationSchema = z.object({
    uploadId: z.string().regex(/^[a-f\d]{24}$/i),
    upiRef: z.string().trim().regex(/^[A-Za-z0-9]{8,30}$/, 'enter the UTR / transaction ID shown in your UPI app').transform((value) => value.toUpperCase()),
    payerUpi: z.string().trim().max(80).default(''),
});

r.get('/settings', ah(async (_req, res) => {
    const s = await getSettings();
    res.json({
        registrationFee: s.registrationFee, upiId: s.upiId, upiName: s.upiName,
        supportPhone: s.supportPhone, supportEmail: s.supportEmail, whatsappGroupUrl: s.whatsappGroupUrl,
        screenshotUpload: gcsHelper.uploadRules(UPLOAD_POLICIES['payment-proof'].contentTypes),
    });
}));

// Compatibility endpoint delegates to the same upload-ticket service as every other file.
r.post('/uploads', tutorOnly, ah(async (req, res) => {
    const ticket = await issueUpload({ user: req.user, tutor: req.tutor, input: { ...req.body, purpose: 'payment-proof' } });
    res.set('Cache-Control', 'no-store').status(201).json(ticket);
}));

async function submissionResponse(payment, tutor, res, created = false) {
    if (payment.screenshotGcs) {
        await finishUpload(payment._id, {}, payment.screenshotGcs);
    }
    // A retry also repairs a failed profile update after the payment was persisted.
    // Conditional updates cannot overwrite an admin's concurrent approval or suspension.
    if (payment.status === 'pending') {
        await Tutor.updateOne({ _id: tutor._id, feePaid: { $ne: true } }, { $set: { feeSubmitted: true } });
        await Tutor.updateOne({ _id: tutor._id, feePaid: { $ne: true }, status: { $ne: 'suspended' } }, { $set: { status: 'under_review' } });
    }
    const current = await Tutor.findById(tutor._id);
    res.status(created ? 201 : 200).json({
        payment: { id: payment._id, status: payment.status, amount: payment.amount },
        status: current?.status || tutor.status,
    });
}

async function confirm(req, res) {
    const body = parse(confirmationSchema, req.body);
    const ownedPayment = async () => {
        const existing = await Payment.findOne({ _id: body.uploadId, user: req.user._id, tutor: req.tutor._id });
        if (existing && (existing.upiRef !== body.upiRef || existing.payerUpi !== body.payerUpi)) {
            throw new HttpError(409, 'This upload has already been submitted with different payment details.');
        }
        return existing;
    };
    const existing = await ownedPayment();
    if (existing) return submissionResponse(existing, req.tutor, res);
    const upload = await ownedUpload({ uploadId: body.uploadId, user: req.user, tutor: req.tutor, purpose: 'payment-proof' });
    await ensureCanSubmitPayment(req.tutor);
    if (await Payment.exists({ upiRef: new RegExp(`^${body.upiRef}$`, 'i'), status: { $ne: 'rejected' } })) {
        throw new HttpError(409, 'This transaction ID has already been submitted.');
    }
    const screenshotGcs = await verifyUpload(upload);
    let payment;
    try {
        payment = await Payment.create({
            _id: upload._id, tutor: req.tutor._id, user: req.user._id,
            amount: upload.amount, upiRef: body.upiRef, payerUpi: body.payerUpi,
            screenshot: `gs://${screenshotGcs.bucket}/${screenshotGcs.object}`, screenshotGcs,
            pendingTutor: String(req.tutor._id), submissionKey: body.upiRef,
        });
    } catch (error) {
        if (error.code !== 11000) throw error;
        const retried = await ownedPayment();
        if (retried) return submissionResponse(retried, req.tutor, res);
        throw new HttpError(409, 'A payment for this tutor or transaction has already been submitted.');
    }
    return submissionResponse(payment, req.tutor, res, true);
}

/** The browser calls this only after GCS acknowledges its direct PUT upload. */
r.post('/confirm', tutorOnly, ah(confirm));
// Existing JSON API consumers can confirm at POST /payments as well; multipart upload is retired.
r.post('/', tutorOnly, ah(confirm));

export default r;

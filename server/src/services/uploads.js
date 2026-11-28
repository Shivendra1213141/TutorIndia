import mongoose from 'mongoose';
import { z } from 'zod';
import { Upload, Payment } from '../models/index.js';
import { gcsHelper } from '../helpers/GcsHelper.js';
import { HttpError, getSettings, parse } from '../utils/helpers.js';
import { UPLOAD_POLICIES } from '../../../shared/uploads.js';

export const uploadIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

export async function ensureCanSubmitPayment(tutor) {
    if (tutor.feePaid) throw new HttpError(400, 'Your registration fee is already approved.');
    if (await Payment.exists({ tutor: tutor._id, status: 'pending' })) {
        throw new HttpError(409, 'You already have a payment under review.');
    }
}

export async function issueUpload({ user, tutor, input }) {
    const body = parse(z.object({
        purpose: z.enum(Object.keys(UPLOAD_POLICIES)), contentType: z.string(),
        size: z.number().int().positive(), amount: z.number().int().min(0).optional(),
    }), input);
    const policy = UPLOAD_POLICIES[body.purpose];
    gcsHelper.validateFile(body, policy.contentTypes);
    const context = {};
    if (body.purpose === 'payment-proof') {
        await ensureCanSubmitPayment(tutor);
        const settings = await getSettings();
        if (body.amount !== settings.registrationFee) {
            throw new HttpError(409, 'The registration fee changed. Refresh your dashboard before submitting.');
        }
        context.amount = settings.registrationFee;
    } else {
        if (body.purpose === 'aadhaar' && tutor.aadhaarStatus === 'verified') {
            throw new HttpError(400, 'Your Aadhaar is already verified.');
        }
        context.targetVersion = tutor[body.purpose === 'profile-photo' ? 'photoVersion' : 'aadhaarVersion'] || 0;
    }
    const uploadId = new mongoose.Types.ObjectId();
    const signed = await gcsHelper.createUpload({
        uploadId, ownerId: tutor._id, prefix: policy.prefix,
        contentType: body.contentType, size: body.size, contentTypes: policy.contentTypes,
    });
    await Upload.create({
        _id: uploadId, tutor: tutor._id, user: user._id, purpose: body.purpose,
        bucket: signed.bucket, object: signed.object, contentType: body.contentType, size: body.size,
        expiresAt: signed.expiresAt, ...context,
    });
    return { uploadId: String(uploadId), uploadUrl: signed.uploadUrl, method: signed.method, headers: signed.headers, expiresAt: signed.expiresAt };
}

export async function ownedUpload({ uploadId, user, tutor, purpose }) {
    const upload = await Upload.findOne({ _id: uploadId, user: user._id, tutor: tutor._id });
    if (!upload) throw new HttpError(404, 'Upload request not found.');
    if ((upload.purpose || 'payment-proof') !== purpose) throw new HttpError(400, 'This upload was issued for a different purpose.');
    return upload;
}

export function ensureNotExpired(upload) {
    if (upload.expiresAt <= new Date()) throw new HttpError(410, 'This upload request expired. Please select the file again.');
}

export async function verifyUpload(upload) {
    ensureNotExpired(upload);
    const policy = UPLOAD_POLICIES[upload.purpose || 'payment-proof'];
    return gcsHelper.verifyUpload(upload, { contentTypes: policy.contentTypes });
}

export async function finishUpload(uploadId, confirmation = {}, reference) {
    await Upload.updateOne({ _id: uploadId, confirmedAt: { $exists: false } }, {
        $set: { confirmedAt: new Date(), confirmation, ...(reference ? { reference } : {}) },
    });
}

export function versionFilter(field, value = 0) {
    return value ? { [field]: value } : { $or: [{ [field]: 0 }, { [field]: { $exists: false } }] };
}

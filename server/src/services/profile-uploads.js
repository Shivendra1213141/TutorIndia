import { Tutor } from '../models/index.js';
import { HttpError, tutorStatusExpression } from '../utils/helpers.js';
import { ownedUpload, verifyUpload, finishUpload, versionFilter } from './uploads.js';

export async function confirmProfileUpload({ purpose, uploadId, last4, user, tutor }) {
    const upload = await ownedUpload({ uploadId, user, tutor, purpose });
    const identity = purpose === 'aadhaar';
    const field = identity ? 'aadhaarGcs' : 'photoGcs';
    const version = identity ? 'aadhaarVersion' : 'photoVersion';
    const confirmation = identity ? { last4 } : {};
    if (upload.confirmedAt) {
        if (identity && upload.confirmation?.last4 !== last4) {
            throw new HttpError(409, 'This document was already confirmed with different details.');
        }
        // A completed request cannot restore an older file over a newer upload.
        return tutor;
    }
    const alreadyApplied = (current) => current?.[field]?.object === upload.object && current[field].bucket === upload.bucket;
    const complete = async (current) => {
        if (identity && current.aadhaarLast4 !== last4) {
            throw new HttpError(409, 'This document was already confirmed with different details.');
        }
        await finishUpload(upload._id, confirmation, current[field]);
        return current;
    };
    if (alreadyApplied(tutor)) return complete(tutor);
    if (identity && tutor.aadhaarStatus === 'verified') throw new HttpError(400, 'Your Aadhaar is already verified.');
    const reference = await verifyUpload(upload);
    const filter = { _id: tutor._id, ...versionFilter(version, upload.targetVersion || 0) };
    if (identity) filter.aadhaarStatus = { $ne: 'verified' };
    const update = identity ? [
        { $set: {
            aadhaarGcs: { $literal: reference }, aadhaarFile: `gs://${reference.bucket}/${reference.object}`,
            aadhaarLast4: last4, aadhaarStatus: 'pending', aadhaarNote: '',
            aadhaarVersion: { $add: [{ $ifNull: ['$aadhaarVersion', 0] }, 1] },
        } },
        { $set: { status: tutorStatusExpression() } },
    ] : {
        $set: { photoGcs: reference, photo: `gs://${reference.bucket}/${reference.object}` },
        $inc: { photoVersion: 1 },
    };
    const updated = await Tutor.findOneAndUpdate(filter, update, { new: true, runValidators: true });
    if (updated) return complete(updated);
    const current = await Tutor.findById(tutor._id);
    if (alreadyApplied(current)) return complete(current);
    throw new HttpError(409, 'Your profile or verification changed. Reload before uploading again.');
}

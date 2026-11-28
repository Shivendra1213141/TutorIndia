import { UPLOAD_POLICIES } from '../../../shared/uploads.js';

const confirmationPaths = {
    'profile-photo': '/tutors/me/photo',
    aadhaar: '/tutors/me/aadhaar',
    'payment-proof': '/payments/confirm',
};

/** The file body goes straight to GCS, without application credentials. */
export async function uploadFile({ file, purpose, context = {}, request, fetchUpload = fetch }) {
    const policy = UPLOAD_POLICIES[purpose];
    if (!policy) throw new Error('Unsupported upload purpose.');
    if (!file || !file.size) throw new Error('Choose a file to upload.');
    if (!policy.contentTypes.includes(file.type)) throw new Error('This file type is not supported for this upload.');
    const ticket = await request('/uploads', {
        method: 'POST', body: { ...context, purpose, contentType: file.type, size: file.size },
    });
    let response;
    try {
        response = await fetchUpload(ticket.uploadUrl, {
            method: ticket.method, headers: ticket.headers, body: file, credentials: 'omit',
        });
    } catch {
        throw new Error('The file upload could not finish. Check your connection and try again.');
    }
    if (!response.ok) throw new Error('The file upload failed. Please try again.');
    return { uploadId: ticket.uploadId, expiresAt: ticket.expiresAt };
}

/** Reuse the successful upload ticket if the confirmation request needs retrying. */
export function confirmFileUpload({ uploadId, purpose, metadata = {}, request }) {
    const path = confirmationPaths[purpose];
    if (!path) throw new Error('Unsupported upload purpose.');
    return request(path, { method: 'POST', body: { ...metadata, uploadId } });
}

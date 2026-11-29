import '../test-support/env.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import uploadRoutes from '../src/routes/uploads.js';
import tutorRoutes from '../src/routes/tutors.js';
import adminRoutes from '../src/routes/admin.js';
import { Upload, User, Tutor } from '../src/models/index.js';
import { gcsHelper } from '../src/helpers/GcsHelper.js';
import { HttpError, publicTutor, recomputeStatus } from '../src/utils/helpers.js';
import { signToken } from '../src/middleware/auth.js';
import { uploadFile, confirmFileUpload } from '../../client/src/lib/uploads.js';

async function fixture(t) {
    const user = { _id: '507f1f77bcf86cd799439010', role: 'tutor', isBlocked: false };
    const tutor = {
        _id: '507f1f77bcf86cd799439011', user: user._id, photoVersion: 0, aadhaarVersion: 0,
        aadhaarStatus: 'not_submitted', feePaid: false, feeSubmitted: false, status: 'payment_pending',
    };
    const uploads = new Map(), objects = new Set();
    const state = { verifyCalls: 0, duringVerify: null, failFinish: false };
    t.mock.method(User, 'findById', async () => user);
    t.mock.method(Tutor, 'findOne', async (filter) => filter.user === user._id ? { ...tutor } : null);
    t.mock.method(Tutor, 'findById', async () => ({ ...tutor }));
    t.mock.method(Tutor, 'findOneAndUpdate', async (filter, update) => {
        if (filter.aadhaarStatus?.$ne === tutor.aadhaarStatus) return null;
        if (filter.aadhaarFile !== undefined && filter.aadhaarFile !== tutor.aadhaarFile) return null;
        if (filter.$or && !filter.$or.some((part) => Object.entries(part).every(([key, value]) => typeof value === 'object' ? (tutor[key] === undefined) === !value.$exists : tutor[key] === value))) return null;
        for (const key of ['photoVersion', 'aadhaarVersion']) if (typeof filter[key] === 'number' && tutor[key] !== filter[key]) return null;
        if (Array.isArray(update)) {
            const fields = update[0].$set;
            if (fields.aadhaarGcs) {
                tutor.aadhaarGcs = fields.aadhaarGcs.$literal;
                tutor.aadhaarVersion++;
            }
            for (const key of ['aadhaarFile', 'aadhaarLast4', 'aadhaarStatus', 'aadhaarNote']) if (key in fields) tutor[key] = fields[key];
            recomputeStatus(tutor);
        } else {
            Object.assign(tutor, update.$set);
            for (const [key, value] of Object.entries(update.$inc || {})) tutor[key] = (tutor[key] || 0) + value;
        }
        return { ...tutor };
    });
    t.mock.method(Upload, 'create', async (data) => { uploads.set(String(data._id), data); return data; });
    t.mock.method(Upload, 'findOne', async (filter) => {
        const record = uploads.get(String(filter._id));
        return record && record.user === filter.user && record.tutor === filter.tutor ? record : null;
    });
    t.mock.method(Upload, 'updateOne', async (filter, update) => {
        if (state.failFinish) { state.failFinish = false; throw new HttpError(503, 'Temporary database failure'); }
        const record = uploads.get(String(filter._id));
        if (record && !record.confirmedAt) Object.assign(record, update.$set);
    });
    t.mock.method(gcsHelper, 'createUpload', async (data) => ({
        bucket: 'private-files', object: `${data.prefix}/${data.ownerId}/${data.uploadId}.png`,
        uploadUrl: 'https://storage.googleapis.com/direct-upload', method: 'PUT',
        headers: { 'Content-Type': data.contentType }, expiresAt: new Date(Date.now() + 900000),
    }));
    t.mock.method(gcsHelper, 'verifyUpload', async (record) => {
        state.verifyCalls++;
        if (state.duringVerify) await state.duringVerify();
        if (!objects.has(String(record._id))) throw new HttpError(409, 'Upload not complete');
        return { bucket: record.bucket, object: record.object, contentType: record.contentType, size: record.size, generation: String(1700000000 + state.verifyCalls), md5Hash: 'verified-md5' };
    });
    t.mock.method(gcsHelper, 'getReadUrl', async (reference) => `https://storage.googleapis.com/read?generation=${reference.generation}`);
    const app = express(); app.use(express.json());
    app.use('/uploads', uploadRoutes); app.use('/tutors', tutorRoutes); app.use('/admin', adminRoutes);
    app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));
    const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const base = `http://127.0.0.1:${server.address().port}`;
    const send = (path, body, { method = 'POST', auth = true } = {}) => fetch(base + path, {
        method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${signToken(user)}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const request = async (path, options) => {
        const response = await send(path, options.body, options); const body = await response.json();
        if (!response.ok) throw Object.assign(new Error(body.error), { status: response.status });
        return body;
    };
    const issue = async (purpose) => (await send('/uploads', { purpose, contentType: 'image/png', size: 16 })).json();
    return { user, tutor, uploads, objects, state, send, request, issue };
}

test('profile photos use the shared direct upload flow and become visible only after confirmation', async (t) => {
    const f = await fixture(t);
    const ticket = await uploadFile({ purpose: 'profile-photo', file: { size: 16, type: 'image/png' }, request: f.request,
        fetchUpload: async (_url, options) => {
            assert.equal(options.credentials, 'omit'); assert.equal(options.headers.Authorization, undefined);
            assert.equal(f.tutor.photoGcs, undefined); f.objects.add([...f.uploads.keys()][0]); return { ok: true };
        },
    });
    assert.equal(f.tutor.photoGcs, undefined);
    const result = await confirmFileUpload({ ...ticket, purpose: 'profile-photo', request: f.request });
    assert.match(result.photo, /^\/api\/tutors\/.*\/photo\?v=/);
    assert.equal(f.tutor.photoVersion, 1); assert.ok(f.uploads.get(ticket.uploadId).confirmedAt);
    const photo = await f.send(`/tutors/${f.tutor._id}/photo`, undefined, { method: 'GET', auth: false });
    assert.equal(photo.status, 302); assert.ok(photo.headers.get('location').includes(f.tutor.photoGcs.generation));
    const publicData = publicTutor(f.tutor);
    assert.equal(publicData.photoGcs, undefined); assert.equal(publicData.aadhaarGcs, undefined);
    assert.equal((await f.send('/tutors/me/photo', { uploadId: ticket.uploadId })).status, 200);
    assert.equal(f.tutor.photoVersion, 1); assert.equal(f.state.verifyCalls, 1);
});

test('photo tickets reject PDFs and other users, expire safely, and cannot confirm another purpose', async (t) => {
    const f = await fixture(t);
    const input = { purpose: 'profile-photo', contentType: 'image/png', size: 16 };
    assert.equal((await f.send('/uploads', input, { auth: false })).status, 401);
    f.user.role = 'parent'; assert.equal((await f.send('/uploads', input)).status, 403); f.user.role = 'tutor';
    assert.equal((await f.send('/uploads', { ...input, contentType: 'application/pdf' })).status, 400);
    assert.equal((await f.send('/uploads', { ...input, purpose: 'arbitrary-path' })).status, 400);
    const ticket = await f.issue('profile-photo'); f.objects.add(ticket.uploadId);
    assert.equal((await f.send('/tutors/me/aadhaar', { uploadId: ticket.uploadId, last4: '1234' })).status, 400);
    const owner = f.user._id; f.user._id = '507f1f77bcf86cd799439099';
    assert.equal((await f.send('/tutors/me/photo', { uploadId: ticket.uploadId })).status, 404); f.user._id = owner;
    f.uploads.get(ticket.uploadId).expiresAt = new Date(0);
    assert.equal((await f.send('/tutors/me/photo', { uploadId: ticket.uploadId })).status, 410);
    assert.equal(f.tutor.photoGcs, undefined);
});

test('stale photo tickets and retries cannot overwrite a newer confirmed photo', async (t) => {
    const f = await fixture(t);
    const first = await f.issue('profile-photo'), stale = await f.issue('profile-photo');
    f.objects.add(first.uploadId); f.objects.add(stale.uploadId);
    assert.equal((await f.send('/tutors/me/photo', first)).status, 200);
    assert.equal((await f.send('/tutors/me/photo', stale)).status, 409);
    const latest = await f.issue('profile-photo'); f.objects.add(latest.uploadId);
    await f.send('/tutors/me/photo', latest); const object = f.tutor.photoGcs.object;
    await f.send('/tutors/me/photo', first);
    assert.equal(f.tutor.photoGcs.object, object); assert.equal(f.tutor.photoVersion, 2);
});

test('confirmation retries finish bookkeeping without uploading or applying the file twice', async (t) => {
    const f = await fixture(t), ticket = await f.issue('profile-photo'); f.objects.add(ticket.uploadId);
    f.state.failFinish = true;
    assert.equal((await f.send('/tutors/me/photo', ticket)).status, 503);
    assert.equal(f.tutor.photoVersion, 1); f.uploads.get(ticket.uploadId).expiresAt = new Date(0);
    assert.equal((await f.send('/tutors/me/photo', ticket)).status, 200);
    assert.equal(f.tutor.photoVersion, 1); assert.equal(f.state.verifyCalls, 1);
    assert.ok(f.uploads.get(ticket.uploadId).confirmedAt);
});

test('Aadhaar confirmation stores last four digits privately and stays pending until admin review', async (t) => {
    const f = await fixture(t); const ticket = await f.issue('aadhaar');
    assert.equal((await f.send('/tutors/me/aadhaar', { ...ticket, last4: '1234' })).status, 409);
    f.objects.add(ticket.uploadId);
    assert.equal((await f.send('/tutors/me/aadhaar', { ...ticket, last4: '123456789012' })).status, 400);
    assert.equal((await f.send('/tutors/me/aadhaar', { ...ticket, last4: '1234' })).status, 200);
    assert.equal(f.tutor.aadhaarLast4, '1234'); assert.equal(f.tutor.aadhaarStatus, 'pending');
    assert.equal(f.tutor.aadhaarVersion, 1); assert.equal(publicTutor(f.tutor).aadhaarVerified, false);
    const path = `/admin/files/aadhaar/${f.tutor._id}`;
    assert.equal((await f.send(path, undefined, { method: 'GET', auth: false })).status, 401);
    assert.equal((await f.send(path, undefined, { method: 'GET' })).status, 403);
    f.user.role = 'admin';
    const read = await f.send(path, undefined, { method: 'GET' }); assert.equal(read.status, 302);
    assert.equal(read.headers.get('cache-control'), 'private, no-store');
    assert.equal((await f.send(`/admin/tutors/${f.tutor._id}/aadhaar`, { action: 'verify', version: 1 }, { method: 'PATCH' })).status, 200);
    assert.equal(f.tutor.aadhaarStatus, 'verified');
    f.user.role = 'tutor';
    assert.equal((await f.send('/tutors/me/aadhaar', { ...ticket, last4: '1234' })).status, 200);
    assert.equal(f.tutor.aadhaarStatus, 'verified');
    assert.equal((await f.send('/tutors/me/aadhaar', { ...ticket, last4: '9999' })).status, 409);
    assert.equal((await f.send('/uploads', { purpose: 'aadhaar', contentType: 'image/png', size: 16 })).status, 400);
});

test('stale Aadhaar reviews and verification concurrent with confirmation cannot change the document', async (t) => {
    const f = await fixture(t); const first = await f.issue('aadhaar'); f.objects.add(first.uploadId);
    await f.send('/tutors/me/aadhaar', { ...first, last4: '1234' });
    const second = await f.issue('aadhaar'); f.objects.add(second.uploadId);
    await f.send('/tutors/me/aadhaar', { ...second, last4: '5678' });
    f.user.role = 'admin';
    assert.equal((await f.send(`/admin/tutors/${f.tutor._id}/aadhaar`, { action: 'verify', version: 1 }, { method: 'PATCH' })).status, 409);
    assert.equal(f.tutor.aadhaarStatus, 'pending'); f.user.role = 'tutor';
    const third = await f.issue('aadhaar'); f.objects.add(third.uploadId);
    f.state.duringVerify = () => { f.tutor.aadhaarStatus = 'verified'; };
    assert.equal((await f.send('/tutors/me/aadhaar', { ...third, last4: '9999' })).status, 409);
    assert.equal(f.tutor.aadhaarLast4, '5678'); assert.equal(f.tutor.aadhaarStatus, 'verified');
});

import '../test-support/env.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import paymentRoutes from '../src/routes/payments.js';
import adminRoutes from '../src/routes/admin.js';
import { Payment, PaymentUpload, Settings, Tutor, User } from '../src/models/index.js';
import { gcsHelper } from '../src/helpers/GcsHelper.js';
import { HttpError } from '../src/utils/helpers.js';
import { signToken } from '../src/middleware/auth.js';
import { uploadFile, confirmFileUpload } from '../../client/src/lib/uploads.js';
import uploadRoutes from '../src/routes/uploads.js';

async function harness(t) {
    const user = { _id: '507f1f77bcf86cd799439010', role: 'tutor', isBlocked: false };
    const tutor = { _id: '507f1f77bcf86cd799439011', feePaid: false, feeSubmitted: false, status: 'payment_pending', aadhaarStatus: 'not_submitted', save: async () => {} };
    const payments = new Map(), uploads = new Map(), objects = new Set();
    const state = { failProfileUpdate: false, verify: null, amount: 300, verifyCalls: 0 };
    t.mock.method(User, 'findById', async () => user);
    t.mock.method(Tutor, 'findOne', async () => tutor);
    t.mock.method(Tutor, 'findById', async () => tutor);
    t.mock.method(Tutor, 'updateOne', async (filter, update) => {
        if (state.failProfileUpdate) { state.failProfileUpdate = false; throw new HttpError(503, 'Temporary database failure.'); }
        if (!tutor.feePaid && (!filter.status || tutor.status !== 'suspended')) Object.assign(tutor, update.$set);
    });
    t.mock.method(Settings, 'findOne', async () => ({ registrationFee: state.amount }));
    t.mock.method(PaymentUpload, 'create', async (data) => { uploads.set(String(data._id), data); return data; });
    t.mock.method(PaymentUpload, 'findOne', async (filter) => {
        const upload = uploads.get(String(filter._id));
        return upload && String(upload.user) === String(filter.user) && String(upload.tutor) === String(filter.tutor) ? upload : null;
    });
    t.mock.method(PaymentUpload, 'updateOne', async (filter, update) => Object.assign(uploads.get(String(filter._id)), update.$set));
    t.mock.method(Payment, 'findOne', async (filter) => {
        const payment = payments.get(String(filter._id));
        return payment && String(payment.user) === String(filter.user) && String(payment.tutor) === String(filter.tutor) ? payment : null;
    });
    t.mock.method(Payment, 'findById', async (id) => payments.get(String(id)));
    t.mock.method(Payment, 'exists', async (filter) => [...payments.values()].some((payment) => filter.tutor
        ? String(payment.tutor) === String(filter.tutor) && payment.status === 'pending'
        : filter.upiRef.test(payment.upiRef) && payment.status !== 'rejected'));
    t.mock.method(Payment, 'create', async (data) => {
        if (payments.has(String(data._id)) || [...payments.values()].some((p) => p.pendingTutor === data.pendingTutor || p.submissionKey === data.submissionKey)) {
            throw Object.assign(new Error('Duplicate key'), { code: 11000 });
        }
        const payment = { ...data, status: 'pending', save: async () => {} };
        payments.set(String(payment._id), payment); return payment;
    });
    t.mock.method(gcsHelper, 'createUpload', async (data) => ({
        bucket: 'private-bucket', object: `payment-screenshots/${data.ownerId}/${data.uploadId}.png`,
        uploadUrl: 'https://storage.googleapis.com/private-bucket/signed', method: 'PUT',
        headers: { 'Content-Type': data.contentType, 'x-goog-if-generation-match': '0' }, expiresAt: new Date(Date.now() + 900000),
    }));
    t.mock.method(gcsHelper, 'verifyUpload', async (upload) => {
        state.verifyCalls++;
        if (state.verify) await state.verify(upload);
        if (!objects.has(String(upload._id))) throw new HttpError(409, 'Screenshot upload is not complete.');
        return { bucket: upload.bucket, object: upload.object, contentType: upload.contentType, size: upload.size, generation: '12345678901234567', md5Hash: 'verified-md5' };
    });
    t.mock.method(gcsHelper, 'getReadUrl', async (reference) => `https://storage.googleapis.com/private-bucket/signed-read?generation=${reference.generation}`);
    const app = express(); app.use(express.json()); app.use('/payments', paymentRoutes); app.use('/uploads', uploadRoutes); app.use('/admin', adminRoutes);
    app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));
    const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const base = `http://127.0.0.1:${server.address().port}`;
    const send = (path, body, options = {}) => fetch(base + path, {
        method: options.method || 'POST', redirect: 'manual', headers: {
            'Content-Type': 'application/json', ...(options.auth === false ? {} : { Authorization: `Bearer ${signToken(user)}` }),
        }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const request = async (path, options) => {
        const response = await send(path, options.body, options);
        const data = await response.json();
        if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
        return data;
    };
    const issue = async () => (await send('/payments/uploads', { contentType: 'image/png', size: 16, amount: state.amount })).json();
    return { user, tutor, payments, uploads, objects, state, send, request, issue };
}

test('frontend uploads directly to GCS, then confirms a verified pending payment in the database', async (t) => {
    const h = await harness(t);
    const file = { size: 16, type: 'image/png' };
    const ticket = await uploadFile({ file, purpose: 'payment-proof', context: { amount: 300 }, request: h.request, fetchUpload: async (url, options) => {
        assert.ok(url.startsWith('https://storage.googleapis.com/')); assert.equal(options.method, 'PUT');
        assert.equal(options.body, file); assert.equal(options.credentials, 'omit');
        assert.equal(options.headers.Authorization, undefined); assert.equal(h.payments.size, 0);
        h.objects.add([...h.uploads.keys()][0]); return { ok: true };
    } });
    assert.equal(h.payments.size, 0);
    h.state.amount = 500; // A fee edit after signing must not change the submitted amount.
    const result = await confirmFileUpload({ ...ticket, purpose: 'payment-proof', metadata: { upiRef: 'ABC12345', payerUpi: '' }, request: h.request });
    assert.equal(result.payment.amount, 300); assert.equal(result.payment.status, 'pending');
    assert.equal(h.tutor.feePaid, false); assert.equal(h.tutor.feeSubmitted, true);
    const payment = [...h.payments.values()][0];
    assert.equal(payment.upiRef, 'ABC12345'); assert.equal(payment.screenshotGcs.generation, '12345678901234567');
    assert.ok(payment.screenshot.startsWith('gs://'));
    assert.ok([...h.uploads.values()][0].confirmedAt);
    assert.equal((await h.send('/payments/confirm', { uploadId: ticket.uploadId, upiRef: 'ABC12345' })).status, 200);
    assert.equal(h.payments.size, 1); assert.equal(h.state.verifyCalls, 1);
});

test('upload routes require a tutor, validate files and fees, and reject missing, foreign and expired uploads', async (t) => {
    const h = await harness(t), body = { contentType: 'image/png', size: 16, amount: 300 };
    assert.equal((await h.send('/payments/uploads', body, { auth: false })).status, 401);
    h.user.role = 'parent'; assert.equal((await h.send('/payments/uploads', body)).status, 403); h.user.role = 'tutor';
    for (const change of [{ contentType: 'text/html' }, { size: 0 }, { size: 5242881 }, { amount: 400 }]) {
        assert.ok((await h.send('/payments/uploads', { ...body, ...change })).status >= 400);
    }
    assert.equal(h.uploads.size, 0);
    const ticket = await h.issue(); const confirm = { uploadId: ticket.uploadId, upiRef: 'ABCDEFGH' };
    assert.equal((await h.send('/payments/confirm', confirm)).status, 409); assert.equal(h.payments.size, 0);
    const oldUser = h.user._id; h.user._id = '507f1f77bcf86cd799439012';
    assert.equal((await h.send('/payments/confirm', confirm)).status, 404); h.user._id = oldUser;
    h.uploads.get(ticket.uploadId).expiresAt = new Date(0);
    assert.equal((await h.send('/payments/confirm', confirm)).status, 410);
    assert.equal((await h.send('/payments/confirm', { screenshot: 'https://arbitrary.example/file', upiRef: 'ABCDEFGH' })).status, 400);
    assert.equal(h.payments.size, 0);
});

test('a failed browser upload never proceeds to confirmation', async () => {
    const paths = [];
    await assert.rejects(uploadFile({ file: { size: 16, type: 'image/png' }, purpose: 'payment-proof', context: { amount: 300 },
        request: async (path) => { paths.push(path); return { uploadUrl: 'https://storage.googleapis.com/upload', method: 'PUT', headers: {} }; },
        fetchUpload: async () => ({ ok: false }),
    }), /upload failed/);
    assert.deepEqual(paths, ['/uploads']);
});

test('concurrent confirmations create one payment; retries repair a failed profile update', async (t) => {
    const h = await harness(t); const ticket = await h.issue(); h.objects.add(ticket.uploadId);
    let release; const gate = new Promise((resolve) => { release = resolve; }); let arrived = 0;
    h.state.verify = async () => { if (++arrived === 2) release(); await gate; };
    const body = { uploadId: ticket.uploadId, upiRef: 'ABCDEFGH' };
    const responses = await Promise.all([h.send('/payments/confirm', body), h.send('/payments/confirm', body)]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201]); assert.equal(h.payments.size, 1);
    h.tutor.feeSubmitted = false; h.state.failProfileUpdate = true;
    assert.equal((await h.send('/payments/confirm', body)).status, 503);
    assert.equal((await h.send('/payments/confirm', body)).status, 200);
    assert.equal(h.tutor.feeSubmitted, true); assert.equal(h.payments.size, 1);
    assert.equal((await h.send('/payments/confirm', { ...body, upiRef: 'DIFFERENT' })).status, 409);
});

test('only admins can open GCS proofs; rejection releases duplicate-submission keys', async (t) => {
    const h = await harness(t); const ticket = await h.issue(); h.objects.add(ticket.uploadId);
    await h.send('/payments/confirm', { uploadId: ticket.uploadId, upiRef: 'ABCDEFGH' });
    const path = `/admin/files/payment/${ticket.uploadId}`;
    assert.equal((await h.send(path, undefined, { method: 'GET' })).status, 403);
    h.user.role = 'admin';
    const view = await h.send(path, undefined, { method: 'GET' });
    assert.equal(view.status, 302); assert.match(view.headers.get('location'), /generation=12345678901234567/);
    assert.equal(view.headers.get('cache-control'), 'private, no-store');
    const rejected = await h.send(`/admin/payments/${ticket.uploadId}`, { action: 'reject', note: 'Please submit a clearer screenshot.' }, { method: 'PATCH' });
    assert.equal(rejected.status, 200);
    const payment = h.payments.get(ticket.uploadId); assert.equal(payment.pendingTutor, undefined); assert.equal(payment.submissionKey, undefined);
    h.user.role = 'tutor'; const retry = await h.issue(); h.objects.add(retry.uploadId);
    assert.equal((await h.send('/payments/confirm', { uploadId: retry.uploadId, upiRef: 'ABCDEFGH' })).status, 201);
});

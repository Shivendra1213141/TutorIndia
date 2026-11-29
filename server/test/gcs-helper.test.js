import '../test-support/env.js';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { generateKeyPairSync } from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import { GcsHelper } from '../src/helpers/GcsHelper.js';

const settings = { bucket: 'private-payments', maxUploadBytes: 5242880, uploadUrlTtlSeconds: 900, readUrlTtlSeconds: 120 };
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);

test('the real Google SDK signs upload constraints locally without contacting GCS', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const storage = new Storage({ projectId: 'test-project', credentials: {
        client_email: 'test@test-project.iam.gserviceaccount.com',
        private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    } });
    const helper = new GcsHelper({ settings, storage });
    const ticket = await helper.createUpload({ uploadId: '507f1f77bcf86cd799439011', ownerId: '507f1f77bcf86cd799439010', prefix: 'payment-screenshots', contentType: 'image/png', size: 16 });
    const url = new URL(ticket.uploadUrl);
    assert.equal(url.hostname, 'storage.googleapis.com');
    assert.equal(url.searchParams.get('X-Goog-Algorithm'), 'GOOG4-RSA-SHA256');
    assert.equal(url.searchParams.get('X-Goog-Expires'), '900');
    assert.equal(url.searchParams.get('X-Goog-Signature').length, 512);
    for (const header of ['content-type','x-goog-content-length-range','x-goog-if-generation-match','x-goog-meta-upload-id']) {
        assert.ok(url.searchParams.get('X-Goog-SignedHeaders').split(';').includes(header));
    }
});
function fixture() {
    const calls = [];
    const upload = { _id: '507f1f77bcf86cd799439011', bucket: settings.bucket, object: 'payment-screenshots/tutor/upload.png', contentType: 'image/png', size: png.length };
    let metadata = { bucket: upload.bucket, name: upload.object, contentType: upload.contentType, size: String(png.length), generation: '17800000000000001', md5Hash: 'md5-from-gcs', metadata: { 'upload-id': upload._id } };
    let bytes = png;
    let providerError;
    const storage = { bucket: (bucket) => ({ file: (object, options) => {
        calls.push({ bucket, object, options });
        return {
            getSignedUrl: async (options) => { calls.push(options); return ['https://storage.googleapis.com/signed']; },
            getMetadata: async () => { if (providerError) throw providerError; return [metadata]; },
            createReadStream: (options) => { calls.push(options); return Readable.from([bytes]); },
        };
    } }) };
    const helper = new GcsHelper({ settings, storage, now: () => 1700000000000 });
    return { helper, upload, calls, changeMetadata: (change) => { metadata = { ...metadata, ...change }; }, changeBytes: (next) => { bytes = next; }, fail: (error) => { providerError = error; } };
}

test('GCS upload URLs bind MIME type, exact size, upload ID and create-only object writes', async () => {
    const f = fixture();
    const ticket = await f.helper.createUpload({ uploadId: f.upload._id, ownerId: '507f1f77bcf86cd799439010', prefix: 'payment-screenshots', contentType: 'image/png', size: png.length });
    const options = f.calls.find((item) => item.action === 'write');
    assert.equal(options.version, 'v4'); assert.equal(options.contentType, 'image/png');
    assert.equal(ticket.headers['x-goog-if-generation-match'], '0');
    assert.equal(ticket.headers['x-goog-content-length-range'], '16,16');
    assert.equal(ticket.headers['x-goog-meta-upload-id'], f.upload._id);
    assert.equal(ticket.expiresAt.getTime(), 1700000900000);
    assert.ok(ticket.object.endsWith(`${f.upload._id}.png`));
    assert.throws(() => f.helper.validateFile({ contentType: 'text/html', size: 10 }), /file type/);
    assert.throws(() => f.helper.validateFile({ contentType: 'image/png', size: 0 }), /bytes/);
    assert.throws(() => f.helper.validateFile({ contentType: 'image/png', size: settings.maxUploadBytes + 1 }), /bytes/);
    assert.throws(() => new GcsHelper({ settings: { ...settings, bucket: '' } }).requireConfigured(), (error) => error.status === 503);
});

test('GCS confirmation verifies metadata and actual bytes and pins the object generation', async () => {
    const f = fixture();
    const result = await f.helper.verifyUpload(f.upload);
    assert.equal(result.generation, '17800000000000001');
    assert.equal(result.md5Hash, 'md5-from-gcs');
    assert.ok(f.calls.some((call) => call.options?.generation === result.generation));
    assert.ok(f.calls.some((call) => call.start === 0 && call.end === 15));
    const url = await f.helper.getReadUrl(result);
    assert.equal(url, 'https://storage.googleapis.com/signed');
    const read = f.calls.find((call) => call.action === 'read');
    assert.equal(read.queryParams.generation, result.generation);
    assert.equal(read.expires, 1700000120000);
});

test('missing objects, changed metadata and disguised file content cannot confirm an upload', async () => {
    for (const change of [{ size: '500' }, { contentType: 'text/html' }, { bucket: 'wrong-bucket' }, { name: 'someone-else.png' }, { metadata: { 'upload-id': 'someone-else' } }, { generation: '' }, { md5Hash: '' }]) {
        const f = fixture(); f.changeMetadata(change);
        await assert.rejects(f.helper.verifyUpload(f.upload), (error) => error.status === 400);
    }
    const disguised = fixture(); disguised.changeBytes(Buffer.from('<script>bad</script>'));
    await assert.rejects(disguised.helper.verifyUpload(disguised.upload), /file contents/);
    const missing = fixture(); missing.fail({ code: 404 });
    await assert.rejects(missing.helper.verifyUpload(missing.upload), (error) => error.status === 409);
    const failed = fixture(); failed.fail(new Error('provider error with secret details'));
    await assert.rejects(failed.helper.verifyUpload(failed.upload), (error) => error.status === 502 && !error.message.includes('secret'));
});

import { Storage } from '@google-cloud/storage';
import { config } from '../config.js';
import { HttpError } from '../utils/helpers.js';
import { DOCUMENT_UPLOAD_TYPES } from '../../../shared/uploads.js';

const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

export class GcsHelper {
    constructor({ settings = config.gcs, storage, now = () => Date.now() } = {}) {
        this.settings = settings;
        this.client = storage;
        this.now = now;
    }

    uploadRules(contentTypes = DOCUMENT_UPLOAD_TYPES) {
        return { maxBytes: this.settings.maxUploadBytes, contentTypes };
    }

    requireConfigured() {
        if (!this.settings.bucket) {
            throw new HttpError(503, 'File storage has not been configured.');
        }
        if (!this.client) {
            this.client = new Storage({
                ...(this.settings.projectId ? { projectId: this.settings.projectId } : {}),
                ...(this.settings.keyFile ? { keyFilename: this.settings.keyFile } : {}),
                ...(this.settings.clientEmail && this.settings.privateKey ? {
                    credentials: { client_email: this.settings.clientEmail, private_key: this.settings.privateKey },
                } : {}),
            });
        }
        return this.client;
    }

    validateFile({ contentType, size }, contentTypes = DOCUMENT_UPLOAD_TYPES) {
        if (!contentTypes.includes(contentType)) {
            throw new HttpError(400, 'This file type is not supported for this upload.');
        }
        if (!Number.isSafeInteger(size) || size <= 0 || size > this.settings.maxUploadBytes) {
            throw new HttpError(400, `The file must be between 1 and ${this.settings.maxUploadBytes} bytes.`);
        }
    }

    async createUpload({ uploadId, ownerId, prefix, contentType, size, contentTypes }) {
        this.validateFile({ contentType, size }, contentTypes);
        if (!/^[a-z0-9-]+$/.test(prefix) || !/^[a-f\d]{24}$/i.test(String(ownerId)) || !/^[a-f\d]{24}$/i.test(String(uploadId))) {
            throw new HttpError(400, 'Invalid upload destination.');
        }
        const storage = this.requireConfigured();
        const bucket = this.settings.bucket;
        const object = `${prefix}/${ownerId}/${uploadId}.${extensions[contentType]}`;
        const expiresAt = new Date(this.now() + this.settings.uploadUrlTtlSeconds * 1000);
        const extensionHeaders = {
            'x-goog-content-length-range': `${size},${size}`,
            'x-goog-if-generation-match': '0',
            'x-goog-meta-upload-id': String(uploadId),
        };
        try {
            const [uploadUrl] = await storage.bucket(bucket).file(object).getSignedUrl({
                version: 'v4', action: 'write', expires: expiresAt, contentType, extensionHeaders,
            });
            return {
                bucket, object, expiresAt, uploadUrl, method: 'PUT',
                headers: { 'Content-Type': contentType, ...extensionHeaders },
            };
        } catch {
            throw new HttpError(502, 'Could not prepare the file upload. Please try again.');
        }
    }

    async verifyUpload(upload, { contentTypes = DOCUMENT_UPLOAD_TYPES } = {}) {
        this.validateFile(upload, contentTypes);
        const storage = this.requireConfigured();
        try {
            const file = storage.bucket(upload.bucket).file(upload.object);
            const [metadata] = await file.getMetadata();
            if (
                metadata.bucket !== upload.bucket || metadata.name !== upload.object ||
                Number(metadata.size) !== upload.size || metadata.contentType !== upload.contentType ||
                metadata.metadata?.['upload-id'] !== String(upload._id) ||
                !/^\d+$/.test(String(metadata.generation)) || !metadata.md5Hash
            ) {
                throw new HttpError(400, 'The uploaded file does not match the upload request.');
            }
            // Check the actual bytes, not just the browser-provided MIME type.
            const pinned = storage.bucket(upload.bucket).file(upload.object, { generation: metadata.generation });
            const chunks = [];
            for await (const chunk of pinned.createReadStream({ start: 0, end: 15, validation: false })) chunks.push(chunk);
            const prefix = Buffer.concat(chunks);
            const matches = {
                'image/jpeg': prefix.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
                'image/png': prefix.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
                'image/webp': prefix.subarray(0, 4).toString() === 'RIFF' && prefix.subarray(8, 12).toString() === 'WEBP',
                'application/pdf': prefix.subarray(0, 5).toString() === '%PDF-',
            };
            if (!matches[upload.contentType]) throw new HttpError(400, 'The file contents do not match its selected type.');
            return {
                bucket: upload.bucket, object: upload.object, generation: String(metadata.generation),
                contentType: metadata.contentType, size: Number(metadata.size), md5Hash: metadata.md5Hash,
            };
        } catch (error) {
            if (error instanceof HttpError) throw error;
            if (Number(error.code) === 404) throw new HttpError(409, 'File upload is not complete. Please retry confirmation.');
            throw new HttpError(502, 'Could not verify the file upload. Please try again.');
        }
    }

    async getReadUrl(reference, { name = 'file' } = {}) {
        const storage = this.requireConfigured();
        try {
            const [url] = await storage.bucket(reference.bucket).file(reference.object, {
                generation: reference.generation,
            }).getSignedUrl({
                version: 'v4', action: 'read', expires: this.now() + this.settings.readUrlTtlSeconds * 1000,
                queryParams: { generation: reference.generation },
                responseType: reference.contentType,
                responseDisposition: `inline; filename="${name.replace(/[^a-z0-9-]/gi, '')}.${extensions[reference.contentType]}"`,
            });
            return url;
        } catch {
            throw new HttpError(502, 'Could not open the stored file. Please try again.');
        }
    }
}

export const gcsHelper = new GcsHelper();

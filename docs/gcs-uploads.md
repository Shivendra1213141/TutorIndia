# Shared browser uploads

Profile photos, Aadhaar documents and payment proofs all follow the same flow: request a signed upload ticket, upload raw file bytes directly from the browser to GCS, then confirm through a domain API. Express receives JSON metadata only.

## Endpoints

`POST /api/uploads` requires an authenticated tutor. Send `{ purpose, contentType, size }`, using one of `profile-photo`, `aadhaar` or `payment-proof`. Payments also require `amount`, taken from the displayed registration fee. The server validates and snapshots the current fee. It chooses the bucket, prefix and object name; callers cannot supply those destinations.

The response is `{ uploadId, uploadUrl, method, headers, expiresAt }`. Upload the raw selected file using the returned method and all returned headers. Do not add application credentials or wrap the file in FormData. After the PUT succeeds, confirm:

| Purpose | Confirmation endpoint | JSON body | Read access |
| --- | --- | --- | --- |
| `profile-photo` | `POST /api/tutors/me/photo` | `{ uploadId }` | Public profile-photo route |
| `aadhaar` | `POST /api/tutors/me/aadhaar` | `{ uploadId, last4 }` | Admin only |
| `payment-proof` | `POST /api/payments/confirm` | `{ uploadId, upiRef, payerUpi }` | Admin only |

`POST /api/payments/uploads` remains a compatibility alias for payment tickets. JSON `POST /api/payments` still accepts payment confirmations. Former multipart uploads are retired.

All frontend file uploads use `client/src/lib/uploads.js`. Successful tickets are retained if API confirmation fails, allowing retries without uploading again. Selecting a different file resets the ticket. Profile photos upload when **Save profile** is selected. Aadhaar/payment forms keep their existing submit actions. The Content editor's local JSON import parses structured content for editing; it does not upload a stored file asset.

## Generalized helper and policies

All Google SDK calls live in `server/src/helpers/GcsHelper.js`:

- `validateFile(file, contentTypes)` checks type and the configured size limit.
- `createUpload({ uploadId, ownerId, prefix, contentType, size, contentTypes })` signs a V4 PUT URL.
- `verifyUpload(upload, { contentTypes })` checks metadata and actual file signatures and returns a generation-pinned reference.
- `getReadUrl(reference, { name })` signs a short-lived read URL for that generation.

The helper contains no tutor, payment or Aadhaar rules. `server/src/services/uploads.js` handles policies, ownership, expiry and completion tracking. Domain controllers decide whether a file may attach to a record and who can read it. `shared/uploads.js` defines supported purposes, MIME types and prefixes. Photo tickets allow images only; document tickets also allow PDF.

Signatures bind exact file size, MIME type, upload ID and `x-goog-if-generation-match: 0`. Confirmation queries GCS independently and checks actual file signatures. A ticket cannot confirm another purpose or belong to another user. Replays do not attach an older file over a newer one. Profile versions guard concurrent replacements. Aadhaar confirmation stays pending until admin review; decisions include the reviewed `aadhaarVersion`, blocking stale approvals and concurrent verification resets.

## Configuration

Set these in `server/.env` or the deployment environment:

```dotenv
GCS_BUCKET=your-private-asset-bucket
GCS_PROJECT_ID=your-google-cloud-project
GCS_UPLOAD_URL_TTL_SECONDS=900
GCS_READ_URL_TTL_SECONDS=120
GCS_MAX_UPLOAD_BYTES=5242880
```

A blank bucket disables new uploads while preserving other app features. Choose one credential source:

- **Application Default Credentials:** leave key fields blank. Use local ADC or an attached service account. IAM signing requires `iam.serviceAccounts.signBlob` permission on the signing account and the IAM Service Account Credentials API.
- **Key file:** set `GCS_KEY_FILE=.secrets/gcs-service-account.json`, relative to `server/`, or an absolute mounted path.
- **Inline key:** set both `GCS_CLIENT_EMAIL` and `GCS_PRIVATE_KEY`. Escaped `\n` becomes newlines. Do not also set a key file.

Use a private bucket with uniform bucket-level access and public access prevention. Give the service account create/read permissions, for example `roles/storage.objectCreator` and `roles/storage.objectViewer`, on the bucket. Prefix-restricted policies must permit `profile-photos/`, `aadhaar-documents/` and `payment-screenshots/`. Credentials never reach the browser.

Replace the origins in `server/data/gcs-cors.example.json` with your actual frontend origins and apply it from the repository root using your own cloud account:

```powershell
gcloud storage buckets update gs://YOUR_BUCKET --cors-file=server/data/gcs-cors.example.json
```

PUT permits direct uploads; GET permits image and document viewing through signed read redirects. Only the profile-photo route is public. Aadhaar/payment read endpoints require admin authentication. See Google's [signed upload example](https://docs.cloud.google.com/storage/docs/samples/storage-generate-upload-signed-url-v4), [request headers](https://docs.cloud.google.com/storage/docs/xml-api/reference-headers) and [CORS documentation](https://docs.cloud.google.com/storage/docs/cross-origin).

## Records and compatibility

Every purpose uses the generic `Upload` schema. It retains the existing `paymentuploads` collection and IDs, so in-flight payment tickets remain valid. Old records without a purpose are treated as payment tickets. `PaymentUpload` remains a compatibility alias. Upload records hold ownership, purpose, expiry, optional target version and completed confirmation details/reference.

Confirmed objects use `Tutor.photoGcs`, `Tutor.aadhaarGcs` or `Payment.screenshotGcs`. References contain bucket, object, generation, type, size and GCS MD5. Public tutor DTOs expose an application photo URL rather than private GCS references. Tutor payment listings omit proof storage metadata.

Existing local photos and private documents remain readable under their original access rules. Keep the old upload volume; no data rewrite is required. New uploads never write files there. Multer and disk-upload middleware have been removed.

Abandoned or superseded files may remain in GCS. Reconcile expired intents with current tutor/payment references before deletion. Do not apply an unconditional age-based delete rule across the asset prefixes, because they also contain confirmed files.

## Checks

Run `npm test` from `server/`. Checks cover real SDK URL signing without cloud requests, formats, direct PUT ordering, permissions, purpose isolation, expiry, retries, concurrent submissions, replacement guards and stale identity review protection. Live uploads need your configured bucket, credentials and CORS.

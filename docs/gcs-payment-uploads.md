# GCS payment uploads

Payment screenshots now use the same generalized upload service as profile photos and Aadhaar documents. See [shared browser uploads](gcs-uploads.md) for configuration, endpoints and access rules.

Existing payment upload and confirmation URLs remain compatible. New frontend uploads request tickets through `POST /api/uploads` with purpose `payment-proof`, upload directly to GCS, then call `POST /api/payments/confirm`.

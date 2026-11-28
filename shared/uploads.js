// Supported formats are a security boundary, not editable website content.
export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const DOCUMENT_UPLOAD_TYPES = [...IMAGE_UPLOAD_TYPES, 'application/pdf'];
export const UPLOAD_POLICIES = {
    'profile-photo': { prefix: 'profile-photos', contentTypes: IMAGE_UPLOAD_TYPES },
    aadhaar: { prefix: 'aadhaar-documents', contentTypes: DOCUMENT_UPLOAD_TYPES },
    'payment-proof': { prefix: 'payment-screenshots', contentTypes: DOCUMENT_UPLOAD_TYPES },
};

const CLAIM_STATUSES = ['Pending', 'Approved', 'Rejected'];
const USER_ROLES = { PATIENT: 'patient', INSURER: 'insurer' };
const ALLOWED_UPLOAD_MIMETYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

module.exports = { CLAIM_STATUSES, USER_ROLES, ALLOWED_UPLOAD_MIMETYPES };

const router = require('express').Router();

const { requireAuth, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { createClaimValidator, updateClaimValidator } = require('../validators/claimValidators');
const claims = require('../controllers/claimController');
const { USER_ROLES } = require('../constants');

router.post(
  '/',
  requireAuth,
  requireRole(USER_ROLES.PATIENT),
  upload.single('document'),
  ...createClaimValidator,
  claims.createClaim,
);

router.get(
  '/mine',
  requireAuth,
  requireRole(USER_ROLES.PATIENT),
  claims.getMyClaims,
);

router.get(
  '/',
  requireAuth,
  requireRole(USER_ROLES.INSURER),
  claims.getAllClaims,
);

router.get(
  '/stats',
  requireAuth,
  requireRole(USER_ROLES.INSURER),
  claims.getClaimsStats,
);

router.get('/:id', requireAuth, claims.getClaimById);

router.patch(
  '/:id',
  requireAuth,
  requireRole(USER_ROLES.INSURER),
  ...updateClaimValidator,
  claims.updateClaim,
);

module.exports = router;

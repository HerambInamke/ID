const router = require('express').Router();

const { requireAuth } = require('../middleware/auth');
const loginLimiter = require('../middleware/rateLimiter');
const { loginValidator } = require('../validators/authValidators');
const auth = require('../controllers/authController');

router.post('/login', loginLimiter, ...loginValidator, auth.login);
router.get('/me', requireAuth, auth.me);

module.exports = router;

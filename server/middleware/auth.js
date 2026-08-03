const jwt = require('jsonwebtoken');

const ApiError = require('../utils/ApiError');

function requireAuth(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization || '').split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new ApiError(401, 'Authentication required');
    }

    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (error) {
    next(error.isOperational ? error : new ApiError(401, 'Invalid or expired token'));
  }
}

const requireRole = (...roles) => (req, res, next) => {
  const hasRole = roles.includes(req.user && req.user.role);

  if (hasRole) {
    return next();
  }

  return next(new ApiError(403, 'You do not have permission for this action'));
};

module.exports = { requireAuth, requireRole };

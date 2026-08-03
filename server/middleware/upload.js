const fs = require('fs');
const path = require('path');
const multer = require('multer');

const { ALLOWED_UPLOAD_MIMETYPES } = require('../constants');
const ApiError = require('../utils/ApiError');

const uploadDirectory = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDirectory),
    filename: (req, file, cb) => {
      const extension = path.extname(file.originalname);
      const fileName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

      cb(null, fileName);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_UPLOAD_MIMETYPES.includes(file.mimetype)) {
      return cb(null, true);
    }

    return cb(new ApiError(400, 'Unsupported file type'));
  },
});

module.exports = upload;

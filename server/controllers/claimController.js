const mongoose = require('mongoose');

const Claim = require('../models/Claim');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const pagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const sendList = async (res, filter, query) => {
  const { page, limit, skip } = pagination(query);

  const [claims, total] = await Promise.all([
    Claim.find(filter)
      .sort({ submissionDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Claim.countDocuments(filter),
  ]);

  res.json({
    data: {
      claims,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
};

const createClaim = asyncHandler(async (req, res) => {
  const claim = await Claim.create({
    patient: req.user.id,
    name: req.body.name,
    email: req.body.email,
    claimAmount: req.body.claimAmount,
    description: req.body.description,
    documentPath: req.file ? `/uploads/${req.file.filename}` : null,
    documentOriginalName: req.file ? req.file.originalname : null,
  });

  res.status(201).json({ data: { claim } });
});

const getMyClaims = asyncHandler(async (req, res) => {
  await sendList(res, { patient: req.user.id }, req.query);
});

const getAllClaims = asyncHandler(async (req, res) => {
  const filter = {};
  const { status, dateFrom, dateTo, minAmount, maxAmount } = req.query;

  if (status) {
    filter.status = status;
  }

  if (dateFrom || dateTo) {
    filter.submissionDate = {};

    if (dateFrom) {
      const date = new Date(dateFrom);

      if (Number.isNaN(date.getTime())) {
        throw new ApiError(400, 'Invalid dateFrom');
      }

      filter.submissionDate.$gte = date;
    }

    if (dateTo) {
      const date = new Date(dateTo);

      if (Number.isNaN(date.getTime())) {
        throw new ApiError(400, 'Invalid dateTo');
      }

      filter.submissionDate.$lte = date;
    }
  }

  if (minAmount !== undefined || maxAmount !== undefined) {
    filter.claimAmount = {};

    if (minAmount !== undefined) {
      const value = Number(minAmount);

      if (!Number.isFinite(value)) {
        throw new ApiError(400, 'Invalid minAmount');
      }

      filter.claimAmount.$gte = value;
    }

    if (maxAmount !== undefined) {
      const value = Number(maxAmount);

      if (!Number.isFinite(value)) {
        throw new ApiError(400, 'Invalid maxAmount');
      }

      filter.claimAmount.$lte = value;
    }
  }

  await sendList(res, filter, req.query);
});

const getClaimById = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new ApiError(400, 'Invalid claim id');
  }

  const claim = await Claim.findById(req.params.id);

  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  if (req.user.role !== 'insurer' && claim.patient.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission for this claim');
  }

  res.json({ data: { claim } });
});

const updateClaim = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new ApiError(400, 'Invalid claim id');
  }

  const claim = await Claim.findById(req.params.id);

  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  ['status', 'approvedAmount', 'insurerComments'].forEach((field) => {
    if (req.body[field] !== undefined) {
      claim[field] = req.body[field];
    }
  });

  if (req.body.status && req.body.status !== 'Pending') {
    claim.reviewedBy = req.user.id;
    claim.reviewedAt = new Date();
  }

  await claim.save();

  res.json({ data: { claim } });
});

module.exports = {
  createClaim,
  getMyClaims,
  getAllClaims,
  getClaimById,
  updateClaim,
};

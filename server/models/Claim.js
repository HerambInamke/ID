const mongoose = require('mongoose');
const { CLAIM_STATUSES } = require('../constants');
const claimSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  claimAmount: { type: Number, required: true, min: 0, index: true },
  category: { type: String, default: 'General', trim: true },
  description: { type: String, required: true, trim: true },
  documentPath: { type: String, default: null }, documentOriginalName: { type: String, default: null },
  status: { type: String, enum: CLAIM_STATUSES, default: 'Pending', index: true },
  approvedAmount: { type: Number, default: null, min: 0 }, insurerComments: { type: String, default: '' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, reviewedAt: { type: Date, default: null },
  submissionDate: { type: Date, default: Date.now, index: true },
}, { timestamps: true });
module.exports = mongoose.model('Claim', claimSchema);
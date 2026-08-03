require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const connectDB = require('../config/db');
const User = require('../models/User');
const { USER_ROLES } = require('../constants');

const users = [
  {
    name: 'Heramb Inamke',
    email: 'patient1@example.com',
    password: 'Patient123!',
    role: USER_ROLES.PATIENT,
  },
  {
    name: 'Patient Two',
    email: 'patient2@example.com',
    password: 'Patient123!',
    role: USER_ROLES.PATIENT,
  },
  {
    name: 'Insurance Reviewer',
    email: 'insurer@example.com',
    password: 'Insurer123!',
    role: USER_ROLES.INSURER,
  },
];

const Claim = require('../models/Claim');

(async () => {
  try {
    await connectDB();

    const userDocs = {};
    for (const entry of users) {
      let user = await User.findOne({ email: entry.email });
      if (!user) {
        user = await User.create({
          ...entry,
          password: await bcrypt.hash(entry.password, 12),
        });
        console.log(`Created user: ${entry.email}`);
      } else {
        user.name = entry.name;
        await user.save();
        console.log(`Ensured user exists and name updated: ${entry.email}`);
      }
      userDocs[entry.email] = user;
    }

    const patient1 = userDocs['patient1@example.com'];
    const patient2 = userDocs['patient2@example.com'];
    const insurer = userDocs['insurer@example.com'];

    // Clear existing claims
    await Claim.deleteMany({});
    console.log('Cleared existing claims.');

    // Define seed claims
    const claims = [
      {
        patient: patient1._id,
        name: patient1.name,
        email: patient1.email,
        claimAmount: 4500,
        category: 'Dental',
        description: 'Outpatient dental treatment, including scaling and filling.',
        documentPath: '/uploads/dental_receipt.pdf',
        documentOriginalName: 'dental_receipt.pdf',
        status: 'Pending',
        submissionDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      },
      {
        patient: patient1._id,
        name: patient1.name,
        email: patient1.email,
        claimAmount: 18500,
        category: 'Diagnostics',
        description: 'MRI Scan of the brain as recommended by neurologist.',
        documentPath: '/uploads/mri_receipt.pdf',
        documentOriginalName: 'mri_receipt.pdf',
        status: 'Approved',
        approvedAmount: 18000,
        insurerComments: 'Approved as per policy terms. Standard co-pay of ₹500 applied.',
        reviewedBy: insurer._id,
        reviewedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
        submissionDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      },
      {
        patient: patient1._id,
        name: patient1.name,
        email: patient1.email,
        claimAmount: 1200,
        category: 'Pharmacy',
        description: 'OTC multivitamin supplements.',
        documentPath: '/uploads/pharmacy_invoice.pdf',
        documentOriginalName: 'pharmacy_invoice.pdf',
        status: 'Rejected',
        approvedAmount: 0,
        insurerComments: 'Over-the-counter vitamins and nutritional supplements are not covered under this plan.',
        reviewedBy: insurer._id,
        reviewedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        submissionDate: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // 6 days ago
      },
      {
        patient: patient2._id,
        name: patient2.name,
        email: patient2.email,
        claimAmount: 32000,
        category: 'Surgery',
        description: 'Daycare surgical procedure for kidney stone removal.',
        documentPath: '/uploads/surgery_invoice.pdf',
        documentOriginalName: 'surgery_invoice.pdf',
        status: 'Approved',
        approvedAmount: 32000,
        insurerComments: 'Pre-authorized treatment. Fully approved.',
        reviewedBy: insurer._id,
        reviewedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago
        submissionDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      },
      {
        patient: patient2._id,
        name: patient2.name,
        email: patient2.email,
        claimAmount: 8500,
        category: 'Others',
        description: 'Physiotherapy sessions for chronic back pain.',
        documentPath: null,
        documentOriginalName: null,
        status: 'Pending',
        submissionDate: new Date(), // Today
      },
    ];

    await Claim.create(claims);
    console.log(`Successfully seeded ${claims.length} claims.`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();

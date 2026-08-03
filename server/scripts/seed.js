require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const connectDB = require('../config/db');
const User = require('../models/User');
const { USER_ROLES } = require('../constants');

const users = [
  {
    name: 'Patient One',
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

(async () => {
  try {
    await connectDB();

    for (const entry of users) {
      const exists = await User.exists({ email: entry.email });

      if (!exists) {
        await User.create({
          ...entry,
          password: await bcrypt.hash(entry.password, 12),
        });

        console.log(`Created ${entry.email}`);
      }
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();

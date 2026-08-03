const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');
const Claim = require('../models/Claim');

let patient; let insurer; let otherPatient; let patientToken; let insurerToken; let otherToken;
const tokenFor = (user) => jwt.sign({ id: user._id.toString(), name: user.name, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });

beforeEach(async () => {
  const password = await bcrypt.hash('Pass123!', 10);
  [patient, insurer, otherPatient] = await User.create([
    { name: 'Patient', email: 'patient@test.local', password, role: 'patient' },
    { name: 'Insurer', email: 'insurer@test.local', password, role: 'insurer' },
    { name: 'Other', email: 'other@test.local', password, role: 'patient' },
  ]);
  patientToken = tokenFor(patient); insurerToken = tokenFor(insurer); otherToken = tokenFor(otherPatient);
});

test('health, authentication, and full claim workflow', async () => {
  await request(app).get('/api/health').expect(200).expect(({ body }) => expect(body.data.status).toBe('ok'));
  const login = await request(app).post('/api/auth/login').send({ email: patient.email, password: 'Pass123!' }).expect(200);
  expect(login.body.data.user.role).toBe('patient');
  await request(app).post('/api/auth/login').send({ email: patient.email, password: 'wrong' }).expect(401);

  const created = await request(app).post('/api/claims').set('Authorization', `Bearer ${patientToken}`).send({ name: 'Patient', email: patient.email, claimAmount: 250, description: 'Prescription reimbursement' }).expect(201);
  const claimId = created.body.data.claim._id;
  expect((await Claim.findById(claimId)).patient.toString()).toBe(patient._id.toString());

  await request(app).get('/api/claims/mine').set('Authorization', `Bearer ${patientToken}`).expect(200).expect(({ body }) => expect(body.data.claims).toHaveLength(1));
  await request(app).get('/api/claims').set('Authorization', `Bearer ${patientToken}`).expect(403);
  await request(app).post('/api/claims').set('Authorization', `Bearer ${insurerToken}`).send({ name: 'No', email: insurer.email, claimAmount: 1, description: 'Nope' }).expect(403);

  const listed = await request(app).get('/api/claims?status=Pending&minAmount=200&maxAmount=300').set('Authorization', `Bearer ${insurerToken}`).expect(200);
  expect(listed.body.data.claims).toHaveLength(1);
  await request(app).get(`/api/claims/${claimId}`).set('Authorization', `Bearer ${otherToken}`).expect(403);
  await request(app).get(`/api/claims/${claimId}`).set('Authorization', `Bearer ${insurerToken}`).expect(200);

  await request(app).patch(`/api/claims/${claimId}`).set('Authorization', `Bearer ${insurerToken}`).send({ status: 'Approved', approvedAmount: 200, insurerComments: 'Approved after review' }).expect(200);
  const reviewed = await Claim.findById(claimId);
  expect(reviewed.status).toBe('Approved'); expect(reviewed.approvedAmount).toBe(200); expect(reviewed.reviewedBy.toString()).toBe(insurer._id.toString()); expect(reviewed.reviewedAt).toBeTruthy();
  await request(app).patch(`/api/claims/${claimId}`).set('Authorization', `Bearer ${patientToken}`).send({ status: 'Rejected' }).expect(403);
});

test('rejects invalid claim writes and missing authentication', async () => {
  await request(app).post('/api/claims').send({}).expect(401);
  await request(app).post('/api/claims').set('Authorization', `Bearer ${patientToken}`).send({ name: 'Patient', email: patient.email, claimAmount: 0 }).expect(400);
  expect(await Claim.countDocuments()).toBe(0);
  await request(app).get('/api/claims/not-an-id').set('Authorization', `Bearer ${insurerToken}`).expect(400);
});
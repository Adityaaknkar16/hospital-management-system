process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');

const makeQuery = (val) => {
  const q = {
    select: () => q,
    session: () => q,
    lean: () => Promise.resolve(val),
    then: (resolve, reject) => Promise.resolve(val).then(resolve, reject),
    catch: (fn) => Promise.resolve(val).catch(fn),
  };
  return q;
};

describe('Patient Self-Registration Contract', () => {
  let app;
  let User;
  let Patient;

  beforeAll(() => {
    app = require('../server').app;
    User = require('../models/User');
    Patient = require('../models/Patient');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('POST /api/auth/register-patient accepts Login.jsx payload (name, age, login) cleanly', async () => {
    const patientId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();

    jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery(null));
    jest.spyOn(Patient, 'findOne').mockImplementation(() => makeQuery(null));

    const patientCreateSpy = jest.spyOn(Patient, 'create').mockImplementation(async (docs) => [
      {
        _id: patientId,
        patient_id: 'P1099',
        ...docs[0],
      },
    ]);

    const userCreateSpy = jest.spyOn(User, 'create').mockImplementation(async (docs) => [
      {
        _id: userId,
        ...docs[0],
      },
    ]);

    const res = await request(app).post('/api/auth/register-patient').send({
      name: 'Aditya Test',
      email: 'aditya.test@example.com',
      phone: '08482918176',
      sex: 'Male',
      age: '21',
      bloodgroup: 'B+',
      login: 'aditya21',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.login).toBe('aditya21');
    expect(res.body.user.firstname).toBe('Aditya');
    expect(res.body.user.lastname).toBe('Test');
    expect(patientCreateSpy).toHaveBeenCalledWith(
      [expect.objectContaining({ name: 'Aditya Test', age: 21 })],
      undefined
    );
    expect(userCreateSpy).toHaveBeenCalledWith(
      [expect.objectContaining({ login: 'aditya21', firstname: 'Aditya', lastname: 'Test' })],
      undefined
    );
  });

  test('POST /api/auth/register-patient rejects duplicate email or username with 409', async () => {
    jest.spyOn(User, 'findOne').mockImplementation(() =>
      makeQuery({ _id: new mongoose.Types.ObjectId(), email: 'dup@example.com', login: 'dupuser' })
    );

    const res = await request(app).post('/api/auth/register-patient').send({
      name: 'Dup Patient',
      email: 'dup@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });
});

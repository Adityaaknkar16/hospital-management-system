process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { getJwtSecret } = require('../config/jwt');

// Helpers to build Mongoose-like chainable query stubs
const makeQuery = (val) => {
  const q = {
    select: () => q,
    populate: () => q,
    sort: () => q,
    limit: () => q,
    skip: () => q,
    session: () => q,
    lean: () => Promise.resolve(val),
    then: (resolve, reject) => Promise.resolve(val).then(resolve, reject),
    catch: (fn) => Promise.resolve(val).catch(fn),
  };
  return q;
};

describe('ANE Hospital Step 1 & Phase 1 Verification', () => {
  let app;
  let RolePermission;
  let User;
  let Patient;
  let Doctor;
  let Department;
  let Appointment;
  let Invoice;
  let Payment;
  let PaymentGateway;
  let ServiceCategory;
  let PatientType;
  let PushSubscription;
  let Notification;
  let AuditLog;
  let Prescription;
  let DoctorShare;
  let socketMod;
  let pushService;

  const docUserId = new mongoose.Types.ObjectId();
  const patUserId = new mongoose.Types.ObjectId();
  const patientObjId = new mongoose.Types.ObjectId();
  const doctorObjId = new mongoose.Types.ObjectId();

  const makeToken = (id) => jwt.sign({ id: String(id) }, getJwtSecret(), { expiresIn: '1h' });

  beforeAll(() => {
    const srv = require('../server');
    app = srv.app;
    RolePermission = require('../models/RolePermission');
    User = require('../models/User');
    Patient = require('../models/Patient');
    Doctor = require('../models/Doctor');
    Department = require('../models/Department');
    Appointment = require('../models/Appointment');
    Invoice = require('../models/Invoice');
    Payment = require('../models/Payment');
    PaymentGateway = require('../models/PaymentGateway');
    ServiceCategory = require('../models/ServiceCategory');
    PatientType = require('../models/PatientType');
    PushSubscription = require('../models/PushSubscription');
    Notification = require('../models/Notification');
    AuditLog = require('../models/AuditLog');
    Prescription = require('../models/Prescription');
    DoctorShare = require('../models/DoctorShare');
    socketMod = require('../config/socket');
    pushService = require('../services/pushService');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('Step 1: RolePermission enum supports all 10 hospital roles', () => {
    for (const role of ['nursing_supervisor', 'housekeeping', 'patient', 'admin', 'doctor', 'nurse', 'receptionist', 'accountant', 'pharmacist', 'laboratorist']) {
      const rp = new RolePermission({ role, permissions: ['notification_view'] });
      expect(rp.validateSync()).toBeUndefined();
    }
    const invalid = new RolePermission({ role: 'unrecognized_role', permissions: [] });
    expect(invalid.validateSync()).toBeDefined();
  });

  describe('Phase 1: Portal Departments & Payment-Gated Booking', () => {
    const stubAuth = (userObj) => {
      jest.spyOn(User, 'findById').mockImplementation(() => makeQuery(userObj));
      jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery(userObj));
      jest.spyOn(RolePermission, 'findOne').mockImplementation(() => makeQuery(null));
      jest.spyOn(AuditLog, 'create').mockResolvedValue({});
      jest.spyOn(Notification, 'create').mockImplementation(async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc }));
      jest.spyOn(Notification, 'insertMany').mockResolvedValue([]);
      jest.spyOn(User, 'find').mockImplementation(() => makeQuery([]));
      jest.spyOn(PatientType, 'findById').mockImplementation(() => makeQuery(null));
      jest.spyOn(ServiceCategory, 'find').mockImplementation(() => makeQuery([]));
      jest.spyOn(DoctorShare, 'findOne').mockImplementation(() => makeQuery(null));
      jest.spyOn(DoctorShare, 'deleteMany').mockResolvedValue({});
      jest.spyOn(pushService, 'sendPushToUser').mockResolvedValue({ sent: 0 });
      jest.spyOn(pushService, 'sendPushToUsers').mockResolvedValue({ sent: 0 });
    };

    test('GET /api/portal/departments returns departments cleanly for patient portal without 403', async () => {
      jest.spyOn(Department, 'find').mockImplementation(() => makeQuery([{ _id: 'd1', name: 'Cardiology' }]));
      jest.spyOn(Doctor, 'distinct').mockResolvedValue(['Cardiology', 'Pediatrics']);

      const res = await request(app).get('/api/portal/departments');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.map((d) => d.name)).toEqual(['Cardiology', 'Pediatrics']);
    });

    test('POST /api/portal/book fails payment cleanly without confirming appointment when online gateway declines', async () => {
      const patUser = {
        _id: patUserId,
        firstname: 'John',
        lastname: 'Doe',
        email: 'john@example.com',
        login: 'patient',
        group: 'patient',
        active: true,
        patient_id: patientObjId,
        patient_code: 'P1001',
      };
      stubAuth(patUser);

      jest.spyOn(Patient, 'findById').mockImplementation(() =>
        makeQuery({ _id: patientObjId, patient_id: 'P1001', name: 'John Doe', patient_type: 'General' })
      );
      jest.spyOn(Doctor, 'findById').mockImplementation(() =>
        makeQuery({
          _id: doctorObjId,
          name: 'Dr. Sarah Smith',
          department: 'Cardiology',
          room_number: 'Clinic 204',
          visit_fee: 60,
          avg_consultation_mins: 15,
        })
      );
      jest.spyOn(Appointment, 'countDocuments').mockImplementation(() => makeQuery(2));
      jest.spyOn(ServiceCategory, 'findOne').mockImplementation(() => makeQuery(null));
      jest.spyOn(PatientType, 'findById').mockImplementation(() => makeQuery(null));
      const invCreate = jest.spyOn(Invoice, 'create');
      const saveSpy = jest.spyOn(Appointment.prototype, 'save').mockResolvedValue(true);

      const res = await request(app)
        .post('/api/portal/book')
        .set('Authorization', `Bearer ${makeToken(patUserId)}`)
        .send({
          doctor_id: String(doctorObjId),
          date: '2026-12-10',
          payment_mode: 'online',
          payment_method: 'Credit/Debit Card',
          simulate_failure: true,
        });

      expect(res.status).toBe(402);
      expect(res.body.success).toBe(false);
      expect(invCreate).not.toHaveBeenCalled();
      expect(saveSpy).not.toHaveBeenCalled();
    });

    test('POST /api/portal/book confirms booking, issues token, creates Payment + Invoice, and returns Patient ID & Room', async () => {
      const patUser = {
        _id: patUserId,
        firstname: 'John',
        lastname: 'Doe',
        email: 'john@example.com',
        login: 'patient',
        group: 'patient',
        active: true,
        patient_id: patientObjId,
        patient_code: 'P1001',
      };
      stubAuth(patUser);

      jest.spyOn(Patient, 'findById').mockImplementation(() =>
        makeQuery({ _id: patientObjId, patient_id: 'P1001', name: 'John Doe', patient_type: 'General' })
      );
      jest.spyOn(Doctor, 'findById').mockImplementation(() =>
        makeQuery({
          _id: doctorObjId,
          name: 'Dr. Sarah Smith',
          department: 'Cardiology',
          room_number: 'Clinic 204',
          visit_fee: 60,
          avg_consultation_mins: 15,
        })
      );
      jest.spyOn(Appointment, 'countDocuments').mockImplementation(() => makeQuery(3));
      jest.spyOn(Appointment, 'findOne').mockImplementation(() => makeQuery({ token_no: 4 }));
      jest.spyOn(ServiceCategory, 'findOne').mockImplementation(() => makeQuery(null));
      jest.spyOn(Payment, 'create').mockImplementation(async (docs) =>
        docs.map((d) => ({ _id: new mongoose.Types.ObjectId(), receipt_number: 'RCP-10001', ...d }))
      );
      jest.spyOn(Invoice, 'create').mockImplementation(async (docs) =>
        docs.map((d) => ({ _id: new mongoose.Types.ObjectId(), invoice_number: 'INV-10001', items: [], ...d }))
      );
      jest.spyOn(Appointment.prototype, 'save').mockImplementation(async function () {
        this.token_no = 5;
        return this;
      });

      const res = await request(app)
        .post('/api/portal/book')
        .set('Authorization', `Bearer ${makeToken(patUserId)}`)
        .send({
          doctor_id: String(doctorObjId),
          date: '2026-12-10',
          payment_mode: 'online',
          payment_method: 'Credit/Debit Card',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.patient_id).toBe('P1001');
      expect(res.body.data.doctor_name).toBe('Dr. Sarah Smith');
      expect(res.body.data.room_number).toBe('Clinic 204');
      expect(res.body.data.token_no).toBe(5);
      expect(res.body.data.patientsAhead).toBe(3);
      expect(res.body.data.estimated_wait_mins).toBe(45);
      expect(res.body.data.payment_status).toBe('paid');
      expect(res.body.data.appointment.status).toBe('confirmed');
      expect(res.body.data.invoice.invoice_number).toBe('INV-10001');
    });

    test('POST /api/portal/book supports Pay-at-Counter fallback as pending unpaid without issuing token yet', async () => {
      const patUser = {
        _id: patUserId,
        firstname: 'John',
        lastname: 'Doe',
        email: 'john@example.com',
        login: 'patient',
        group: 'patient',
        active: true,
        patient_id: patientObjId,
        patient_code: 'P1001',
      };
      stubAuth(patUser);

      jest.spyOn(Patient, 'findById').mockImplementation(() =>
        makeQuery({ _id: patientObjId, patient_id: 'P1001', name: 'John Doe', patient_type: 'General' })
      );
      jest.spyOn(Doctor, 'findById').mockImplementation(() =>
        makeQuery({
          _id: doctorObjId,
          name: 'Dr. Sarah Smith',
          department: 'Cardiology',
          room_number: 'Clinic 204',
          visit_fee: 60,
          avg_consultation_mins: 15,
        })
      );
      jest.spyOn(Appointment, 'countDocuments').mockImplementation(() => makeQuery(1));
      jest.spyOn(ServiceCategory, 'findOne').mockImplementation(() => makeQuery(null));
      jest.spyOn(Invoice, 'create').mockImplementation(async (docs) =>
        docs.map((d) => ({ _id: new mongoose.Types.ObjectId(), invoice_number: 'INV-10002', items: [], ...d }))
      );
      jest.spyOn(Appointment.prototype, 'save').mockImplementation(async function () {
        return this;
      });

      const res = await request(app)
        .post('/api/portal/book')
        .set('Authorization', `Bearer ${makeToken(patUserId)}`)
        .send({
          doctor_id: String(doctorObjId),
          date: '2026-12-10',
          payment_mode: 'counter',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.payment_mode).toBe('counter');
      expect(res.body.data.payment_status).toBe('unpaid');
      expect(res.body.data.appointment.status).toBe('pending');
      expect(res.body.data.token_no).toBeNull();
      expect(res.body.data.invoice.invoice_number).toBe('INV-10002');
    });
  });

  describe('Phase 1: Decoupled Call-Next, Awaiting Reports & Push Subscriptions', () => {
    const stubDoctorAuth = () => {
      const docUser = {
        _id: docUserId,
        firstname: 'Sarah',
        lastname: 'Smith',
        email: 'doctor@example.com',
        login: 'doctor',
        group: 'doctor',
        active: true,
      };
      jest.spyOn(User, 'findById').mockImplementation(() => makeQuery(docUser));
      jest.spyOn(User, 'find').mockImplementation(() => makeQuery([]));
      jest.spyOn(RolePermission, 'findOne').mockImplementation(() => makeQuery(null));
      jest.spyOn(AuditLog, 'create').mockResolvedValue({});
      jest.spyOn(Notification, 'create').mockImplementation(async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc }));
      jest.spyOn(Notification, 'insertMany').mockResolvedValue([]);
      jest.spyOn(pushService, 'sendPushToUser').mockResolvedValue({ sent: 1 });
    };

    test('Saving a prescription does NOT complete the visit or auto-call next', async () => {
      stubDoctorAuth();
      jest.spyOn(Patient, 'findById').mockImplementation(() =>
        makeQuery({ _id: patientObjId, patient_id: 'P1001', name: 'John Doe' })
      );
      jest.spyOn(Doctor, 'findById').mockImplementation(() =>
        makeQuery({ _id: doctorObjId, name: 'Dr. Sarah Smith', department: 'Cardiology', room_number: 'Clinic 204' })
      );
      jest.spyOn(Prescription, 'create').mockImplementation(async (doc) => ({
        _id: new mongoose.Types.ObjectId(),
        ...doc,
      }));
      jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery(null));
      const apptUpdateSpy = jest.spyOn(Appointment, 'findByIdAndUpdate');

      const res = await request(app)
        .post('/api/prescriptions')
        .set('Authorization', `Bearer ${makeToken(docUserId)}`)
        .send({
          patient: String(patientObjId),
          doctor: String(doctorObjId),
          appointment_id: String(new mongoose.Types.ObjectId()),
          items: [{ medicine_name: 'Paracetamol 500mg', dosage: '500mg', days: 3 }],
        });

      expect(res.status).toBe(201);
      expect(apptUpdateSpy).not.toHaveBeenCalled();
    });

    test('POST /api/opd/:id/awaiting-reports transitions visit to awaiting_reports cleanly', async () => {
      stubDoctorAuth();
      const visitId = new mongoose.Types.ObjectId();
      const visitDoc = {
        _id: visitId,
        doctor: doctorObjId,
        patient: patientObjId,
        patient_name: 'John Doe',
        token_no: 7,
        status: 'in consultation',
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(Appointment, 'findById').mockImplementation(() => makeQuery(visitDoc));

      const res = await request(app)
        .post(`/api/opd/${visitId}/awaiting-reports`)
        .set('Authorization', `Bearer ${makeToken(docUserId)}`);

      expect(res.status).toBe(200);
      expect(visitDoc.status).toBe('awaiting_reports');
      expect(visitDoc.save).toHaveBeenCalled();
    });

    test('POST /api/opd/call-next advances next waiting patient without ending active visit and notifies patient without emitToAll', async () => {
      stubDoctorAuth();
      const emitToAllSpy = jest.spyOn(socketMod, 'emitToAll');
      const notifySpy = jest.spyOn(Notification, 'create');
      const nextVisitId = new mongoose.Types.ObjectId();
      const nextDoc = {
        _id: nextVisitId,
        token_no: 8,
        patient: { _id: patientObjId, patient_id: 'P1001', name: 'Jane Roe' },
        patient_name: 'Jane Roe',
        doctor: { _id: doctorObjId, name: 'Dr. Sarah Smith', room_number: 'Clinic 204' },
        doctor_name: 'Dr. Sarah Smith',
        priority: 'urgent',
        status: 'arrived',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Appointment, 'find').mockImplementation(() => makeQuery([nextDoc]));
      jest.spyOn(User, 'findOne').mockImplementation(() =>
        makeQuery({ _id: patUserId, patient_id: patientObjId, group: 'patient' })
      );

      const res = await request(app)
        .post('/api/opd/call-next')
        .set('Authorization', `Bearer ${makeToken(docUserId)}`)
        .send({ doctorId: String(doctorObjId) });

      expect(res.status).toBe(200);
      expect(nextDoc.status).toBe('in consultation');
      expect(emitToAllSpy).not.toHaveBeenCalled();
      expect(notifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient: patUserId,
          type: 'queue',
          title: expect.stringContaining('You are next'),
        })
      );
    });

    test('POST /api/notifications/push/subscribe validates and saves push subscription', async () => {
      stubDoctorAuth();
      jest.spyOn(PushSubscription, 'findOneAndUpdate').mockImplementation(async () => ({
        _id: new mongoose.Types.ObjectId(),
      }));

      const badRes = await request(app)
        .post('/api/notifications/push/subscribe')
        .set('Authorization', `Bearer ${makeToken(docUserId)}`)
        .send({ endpoint: 'https://push.example/1' });
      expect(badRes.status).toBe(400);

      const okRes = await request(app)
        .post('/api/notifications/push/subscribe')
        .set('Authorization', `Bearer ${makeToken(docUserId)}`)
        .send({
          endpoint: 'https://push.example/1',
          keys: { p256dh: 'pub-key-b64', auth: 'auth-secret' },
        });
      expect(okRes.status).toBe(201);
      expect(okRes.body.success).toBe(true);
    });
  });
});

process.env.NODE_ENV = 'test';

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { getJwtSecret } = require('../config/jwt');
const { LOCAL_LAB_DIR } = require('../utils/fileStorage');
const { PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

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

describe('ANE Hospital Phase 2 — Prescriptions, Lab Uploads & Pharmacy', () => {
  let app;
  let RolePermission;
  let User;
  let Patient;
  let Doctor;
  let Prescription;
  let LabOrder;
  let Medicine;
  let PharmacyStockAdjustment;
  let PharmacyIssue;
  let Admission;
  let AuditLog;
  let Notification;
  let socketMod;

  const docUserId = new mongoose.Types.ObjectId();
  const labUserId = new mongoose.Types.ObjectId();
  const pharmUserId = new mongoose.Types.ObjectId();
  const patUserId = new mongoose.Types.ObjectId();
  const patId = new mongoose.Types.ObjectId();
  const docId = new mongoose.Types.ObjectId();

  const createdFiles = [];

  const makeToken = (id) => jwt.sign({ id: String(id) }, getJwtSecret(), { expiresIn: '1h' });

  const stubAuth = (userObj, notifyTarget = null) => {
    jest.spyOn(User, 'findById').mockImplementation(() => makeQuery(userObj));
    jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery(notifyTarget || userObj));
    jest.spyOn(User, 'find').mockImplementation(() => makeQuery([]));
    jest.spyOn(RolePermission, 'findOne').mockImplementation(() => makeQuery(null));
    jest.spyOn(AuditLog, 'create').mockResolvedValue({});
    jest.spyOn(Notification, 'create').mockImplementation(async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc }));
    jest.spyOn(Notification, 'insertMany').mockResolvedValue([]);
  };

  beforeAll(() => {
    const srv = require('../server');
    app = srv.app;
    RolePermission = require('../models/RolePermission');
    User = require('../models/User');
    Patient = require('../models/Patient');
    Doctor = require('../models/Doctor');
    Prescription = require('../models/Prescription');
    LabOrder = require('../models/LabOrder');
    Medicine = require('../models/Medicine');
    PharmacyStockAdjustment = require('../models/PharmacyStockAdjustment');
    PharmacyIssue = require('../models/PharmacyIssue');
    Admission = require('../models/Admission');
    AuditLog = require('../models/AuditLog');
    Notification = require('../models/Notification');
    socketMod = require('../config/socket');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    for (const key of createdFiles) {
      const p = path.resolve(LOCAL_LAB_DIR, path.basename(key));
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch (_) {}
      }
    }
  });

  test('Phase 2 permissions exist and are assigned cleanly to pharmacist and nursing staff', () => {
    expect(PERMISSIONS).toEqual(
      expect.arrayContaining(['pharmacy_stock_adjust', 'pharmacy_inpatient_issue', 'pharmacy_issue_view'])
    );
    expect(DEFAULT_ROLE_PERMISSIONS.pharmacist).toEqual(
      expect.arrayContaining(['pharmacy_stock_adjust', 'pharmacy_inpatient_issue', 'pharmacy_issue_view', 'admission_view'])
    );
    expect(DEFAULT_ROLE_PERMISSIONS.nurse).toContain('pharmacy_issue_view');
    expect(DEFAULT_ROLE_PERMISSIONS.nursing_supervisor).toContain('pharmacy_issue_view');
  });

  test('POST /api/prescriptions stores structured item fields & GET /api/pharmacy/prescription-lookup resolves by Rx ID or Patient ID', async () => {
    const doctorUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Smith', group: 'doctor', active: true };
    const pharmUser = { _id: pharmUserId, firstname: 'Lisa', lastname: 'Brown', group: 'pharmacist', active: true };
    stubAuth(doctorUser, { _id: patUserId });

    jest.spyOn(Patient, 'findById').mockImplementation(() =>
      makeQuery({ _id: patId, patient_id: 'P1001', name: 'John Doe' })
    );
    jest.spyOn(Doctor, 'findById').mockImplementation(() =>
      makeQuery({ _id: docId, name: 'Dr. Sarah Smith', department: 'Cardiology', room_number: 'Clinic 101' })
    );

    const createdDoc = {
      _id: new mongoose.Types.ObjectId(),
      rx_number: 'RX-1001',
      patient: patId,
      patient_name: 'John Doe',
      doctor: docId,
      doctor_name: 'Dr. Sarah Smith',
      date: '2026-12-05',
      advice: 'Take after breakfast and dinner',
      dispense_status: 'pending',
      items: [
        {
          medicine: new mongoose.Types.ObjectId(),
          name: 'Amoxicillin 500mg',
          medicine_name: 'Amoxicillin 500mg',
          strength: '500mg',
          dose: '1 capsule',
          dosage: '500mg 1 capsule',
          timing: { morning: true, afternoon: false, evening: true, night: false },
          food_relation: 'after',
          frequency: '1-0-1',
          duration_days: 7,
          days: 7,
          duration: '7 days',
          instructions: 'Complete full course',
        },
      ],
    };

    jest.spyOn(Prescription, 'create').mockImplementation(async () => createdDoc);
    jest.spyOn(socketMod, 'emitToRole').mockImplementation(() => {});
    jest.spyOn(socketMod, 'emitToPatient').mockImplementation(() => {});

    const createRes = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${makeToken(docUserId)}`)
      .send({
        patient: String(patId),
        doctor: String(docId),
        advice: 'Take after breakfast and dinner',
        items: [
          {
            name: 'Amoxicillin 500mg',
            strength: '500mg',
            dose: '1 capsule',
            timing: { morning: true, afternoon: false, evening: true, night: false },
            food_relation: 'after',
            duration_days: 7,
            instructions: 'Complete full course',
          },
        ],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.rx_number).toBe('RX-1001');
    expect(createRes.body.data.items[0].strength).toBe('500mg');
    expect(createRes.body.data.items[0].dose).toBe('1 capsule');
    expect(createRes.body.data.items[0].food_relation).toBe('after');
    expect(createRes.body.data.items[0].duration_days).toBe(7);

    // Pharmacy lookup by Rx ID or Patient ID
    jest.restoreAllMocks();
    stubAuth(pharmUser);
    jest.spyOn(Patient, 'find').mockImplementation(() => makeQuery([{ _id: patId }]));
    const findSpy = jest.spyOn(Prescription, 'find').mockImplementation(() => makeQuery([createdDoc]));

    const lookupRes = await request(app)
      .get('/api/pharmacy/prescription-lookup?q=P1001')
      .set('Authorization', `Bearer ${makeToken(pharmUserId)}`);

    expect(lookupRes.status).toBe(200);
    expect(lookupRes.body.count).toBe(1);
    expect(lookupRes.body.data[0].rx_number).toBe('RX-1001');
    expect(findSpy).toHaveBeenCalled();
  });

  test('Lab report upload validates file header/type, saves PDF safely, enforces payment gate on patient portal, and allows doctor open', async () => {
    const labUser = { _id: labUserId, firstname: 'James', lastname: 'Miller', group: 'laboratorist', active: true };
    const patUser = {
      _id: patUserId,
      firstname: 'John',
      lastname: 'Doe',
      email: 'johndoe@example.com',
      group: 'patient',
      patient_id: patId,
      active: true,
    };

    const orderId = new mongoose.Types.ObjectId();
    const orderDoc = {
      _id: orderId,
      order_number: 'LAB-TEST01',
      patient: patId,
      patient_name: 'John Doe',
      doctor: docId,
      doctor_name: 'Dr. Sarah Smith',
      room_number: 'Lab Diagnostics - Room 108',
      slot_time: '9:00 AM - 5:00 PM',
      total_amount: 45,
      payment_status: 'unpaid',
      emergency_override: { is_overridden: false },
      status: 'pending',
      sample_status: 'processing',
      report_file: {},
      report_file_url: '',
      save: jest.fn(async function () {
        return this;
      }),
    };

    // 1. Reject spoofed EXE/invalid content masquerading as PDF
    stubAuth(labUser, { _id: patUserId });
    jest.spyOn(LabOrder, 'findById').mockImplementation(() => makeQuery(orderDoc));

    const spoofRes = await request(app)
      .post(`/api/lab/${orderId}/upload-report`)
      .set('Authorization', `Bearer ${makeToken(labUserId)}`)
      .attach('report', Buffer.from('MZ_NOT_A_REAL_PDF'), {
        filename: 'malware.pdf',
        contentType: 'application/pdf',
      });

    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.message).toMatch(/does not match|Unsupported/i);

    // 2. Upload valid PDF and notify patient + doctor
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
    jest.spyOn(Doctor, 'findById').mockImplementation(() => makeQuery({ _id: docId, user_id: docUserId }));
    jest.spyOn(socketMod, 'emitToPatient').mockImplementation(() => {});
    const notifySpy = jest.spyOn(socketMod, 'notifyUser').mockResolvedValue({});

    const uploadRes = await request(app)
      .post(`/api/lab/${orderId}/upload-report`)
      .set('Authorization', `Bearer ${makeToken(labUserId)}`)
      .field('mark_ready', 'true')
      .attach('report', validPdf, {
        filename: 'cbc-report.pdf',
        contentType: 'application/pdf',
      });

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.status).toBe('completed');
    expect(uploadRes.body.data.report_file.storage_driver).toBe('local');
    expect(uploadRes.body.data.report_file.original_name).toBe('cbc-report.pdf');
    createdFiles.push(uploadRes.body.data.report_file.storage_key);
    expect(notifySpy).toHaveBeenCalledTimes(2); // Patient + ordering Doctor

    // 3. Doctor / Lab can download report file
    const docUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Smith', group: 'doctor', active: true };
    jest.restoreAllMocks();
    stubAuth(docUser);
    jest.spyOn(LabOrder, 'findById').mockImplementation(() => makeQuery(orderDoc));

    const docFileRes = await request(app)
      .get(`/api/lab/${orderId}/report-file`)
      .set('Authorization', `Bearer ${makeToken(docUserId)}`);

    expect(docFileRes.status).toBe(200);
    expect(docFileRes.headers['content-type']).toMatch(/application\/pdf/);

    // 4. Patient portal blocks unpaid report (403 paymentRequired), then allows after emergency override
    jest.restoreAllMocks();
    stubAuth(patUser);
    jest.spyOn(Patient, 'findById').mockImplementation(() => makeQuery({ _id: patId, patient_id: 'P1001', name: 'John Doe' }));
    jest.spyOn(LabOrder, 'findOne').mockImplementation(() => makeQuery(orderDoc));

    const blockedRes = await request(app)
      .get(`/api/portal/my-lab-reports/${orderId}/file`)
      .set('Authorization', `Bearer ${makeToken(patUserId)}`);

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.paymentRequired).toBe(true);

    // Override active unlocks report file download
    orderDoc.emergency_override = { is_overridden: true, override_reason: 'ER critical' };
    const unlockedRes = await request(app)
      .get(`/api/portal/my-lab-reports/${orderId}/file`)
      .set('Authorization', `Bearer ${makeToken(patUserId)}`);

    expect(unlockedRes.status).toBe(200);
    expect(unlockedRes.headers['content-type']).toMatch(/application\/pdf/);
  });

  test('GET /api/medicines/alerts & POST /api/medicines/:id/adjust detect low-stock/near-expiry and require reason + AuditLog', async () => {
    const pharmUser = { _id: pharmUserId, firstname: 'Lisa', lastname: 'Brown', group: 'pharmacist', active: true };
    stubAuth(pharmUser);

    const nearExpiry = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
    const expiredDate = new Date(Date.now() - 10 * 86400000).toISOString().split('T')[0];
    const medLow = { _id: new mongoose.Types.ObjectId(), name: 'Cefuroxime', quantity: 5, reorder_level: 10, e_date: '2029-01-01' };
    const medExp = { _id: new mongoose.Types.ObjectId(), name: 'Omeprazole', quantity: 80, reorder_level: 20, e_date: nearExpiry };
    const medExpired = { _id: new mongoose.Types.ObjectId(), name: 'Old Syrup', quantity: 0, reorder_level: 10, e_date: expiredDate };

    jest.spyOn(Medicine, 'find').mockImplementation(() => makeQuery([medLow, medExp, medExpired]));

    const alertRes = await request(app)
      .get('/api/medicines/alerts?expiry_days=45')
      .set('Authorization', `Bearer ${makeToken(pharmUserId)}`);

    expect(alertRes.status).toBe(200);
    expect(alertRes.body.counts.lowStock).toBe(2); // Cefuroxime + Old Syrup (0 qty)
    expect(alertRes.body.counts.outOfStock).toBe(1);
    expect(alertRes.body.counts.nearExpiry).toBe(1);
    expect(alertRes.body.counts.expired).toBe(1);

    // Adjust requires mandatory reason
    const badAdjust = await request(app)
      .post(`/api/medicines/${medLow._id}/adjust`)
      .set('Authorization', `Bearer ${makeToken(pharmUserId)}`)
      .send({ type: 'return', quantity: 2, reason: '   ' });
    expect(badAdjust.status).toBe(400);

    // Valid return updates stock & writes AuditLog
    jest.spyOn(Medicine, 'findById').mockImplementation(() => makeQuery({ ...medLow }));
    jest.spyOn(Medicine, 'findOneAndUpdate').mockResolvedValue({ ...medLow, quantity: 7 });
    jest.spyOn(PharmacyStockAdjustment, 'create').mockImplementation(async (docs) => [
      { _id: new mongoose.Types.ObjectId(), ...docs[0] },
    ]);
    jest.spyOn(socketMod, 'emitToRole').mockImplementation(() => {});

    const okAdjust = await request(app)
      .post(`/api/medicines/${medLow._id}/adjust`)
      .set('Authorization', `Bearer ${makeToken(pharmUserId)}`)
      .send({ type: 'return', quantity: 2, reason: 'Patient returned unopened strips' });

    expect(okAdjust.status).toBe(200);
    expect(okAdjust.body.data.medicine.quantity).toBe(7);
    expect(AuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'pharmacy_stock_adjustment',
        module: 'pharmacy',
      })
    );
  });

  test('POST /api/pharmacy/issues records inpatient ward issues against active Admission ID separately from nurse MAR', async () => {
    const pharmUser = { _id: pharmUserId, firstname: 'Lisa', lastname: 'Brown', group: 'pharmacist', active: true };
    stubAuth(pharmUser);

    const admissionId = new mongoose.Types.ObjectId();
    const medId = new mongoose.Types.ObjectId();

    jest.spyOn(Admission, 'findOne').mockImplementation(() =>
      makeQuery({
        _id: admissionId,
        admission_number: 'ADM-1001',
        patient: patId,
        patient_name: 'Michael Clark',
        status: 'admitted',
      })
    );
    jest.spyOn(Medicine, 'findOneAndUpdate').mockResolvedValue({
      _id: medId,
      name: 'Ceftriaxone 1g IV',
      s_price: 18,
      quantity: 4,
      reorder_level: 15,
    });
    jest.spyOn(PharmacyIssue, 'create').mockImplementation(async (docs) => [
      {
        _id: new mongoose.Types.ObjectId(),
        issue_number: 'ISS-1001',
        ...docs[0],
      },
    ]);
    jest.spyOn(socketMod, 'emitToRole').mockImplementation(() => {});
    const rolesSpy = jest.spyOn(socketMod, 'emitToRoles').mockImplementation(() => {});

    const res = await request(app)
      .post('/api/pharmacy/issues')
      .set('Authorization', `Bearer ${makeToken(pharmUserId)}`)
      .send({
        admission_id: String(admissionId),
        notes: 'Morning IV supply for ward',
        items: [{ medicine: String(medId), strength: '1g', dose: '1 vial', quantity_issued: 2 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.issue_number).toBe('ISS-1001');
    expect(res.body.data.admission_number).toBe('ADM-1001');
    expect(res.body.data.items[0].quantity_issued).toBe(2);
    expect(rolesSpy).toHaveBeenCalledWith(
      ['nurse', 'nursing_supervisor'],
      'pharmacy:inpatient_issued',
      expect.objectContaining({ issue_number: 'ISS-1001' })
    );
    expect(AuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'pharmacy_inpatient_issue' })
    );
  });
});

process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { getJwtSecret } = require('../config/jwt');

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

describe('Diagnostic Test Flow (Consultations / Lab -> Laboratory, Doctor Dashboard & OPD Queue)', () => {
  let app;
  let RolePermission;
  let User;
  let Patient;
  let Doctor;
  let Appointment;
  let Consultation;
  let ConsultTemplate;
  let LabOrder;
  let LabCategory;
  let Radiology;
  let RadiologyExam;
  let Prescription;
  let AuditLog;
  let Notification;
  let socketMod;

  const docUserId = new mongoose.Types.ObjectId();
  const labUserId = new mongoose.Types.ObjectId();
  const pharmUserId = new mongoose.Types.ObjectId();
  const nurseUserId = new mongoose.Types.ObjectId();
  const docId = new mongoose.Types.ObjectId();
  const patId = new mongoose.Types.ObjectId();
  const patUserId = new mongoose.Types.ObjectId();
  const apptId = new mongoose.Types.ObjectId();

  const makeToken = (id) => jwt.sign({ id: String(id) }, getJwtSecret(), { expiresIn: '1h' });

  const stubAuth = (userObj, { labUsers = [{ _id: labUserId }], patientUser = { _id: patUserId } } = {}) => {
    jest.spyOn(User, 'findById').mockImplementation(() => makeQuery(userObj));
    jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery(patientUser));
    jest.spyOn(User, 'find').mockImplementation(() => makeQuery(labUsers));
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
    Appointment = require('../models/Appointment');
    Consultation = require('../models/Consultation');
    ConsultTemplate = require('../models/ConsultTemplate');
    LabOrder = require('../models/LabOrder');
    LabCategory = require('../models/LabCategory');
    Radiology = require('../models/Radiology');
    RadiologyExam = require('../models/RadiologyExam');
    Prescription = require('../models/Prescription');
    AuditLog = require('../models/AuditLog');
    Notification = require('../models/Notification');
    socketMod = require('../config/socket');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('Checking lab & radiology tests in Consultation emits to Laboratory, Doctor, and OPD Queue without ending visit', async () => {
    const docUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Connor', login: 'dr.sarah', group: 'doctor', active: true };
    stubAuth(docUser);

    const today = new Date().toISOString().split('T')[0];
    const visitDoc = {
      _id: apptId,
      patient: patId,
      patient_name: 'Alice Patient',
      doctor: docId,
      doctor_name: 'Dr. Sarah Connor',
      date: today,
      status: 'arrived',
      save: jest.fn().mockResolvedValue(true),
    };
    const patientDoc = { _id: patId, name: 'Alice Patient', patient_id: 'P-1001' };
    const doctorDoc = { _id: docId, name: 'Dr. Sarah Connor', user_id: docUserId };
    const catId = new mongoose.Types.ObjectId();
    const examId = new mongoose.Types.ObjectId();

    jest.spyOn(Appointment, 'findById').mockImplementation(() => makeQuery(visitDoc));
    jest.spyOn(Patient, 'findById').mockImplementation(() => makeQuery(patientDoc));
    jest.spyOn(Doctor, 'findById').mockImplementation(() => makeQuery(doctorDoc));
    jest.spyOn(Consultation, 'findOne').mockImplementation(() => makeQuery(null));
    jest.spyOn(Consultation.prototype, 'save').mockResolvedValue(true);
    jest.spyOn(LabCategory, 'find').mockImplementation(() =>
      makeQuery([{ _id: catId, category: 'CBC Complete Blood Count', price: 25, reference_range: '4.5-11.0' }])
    );
    jest.spyOn(RadiologyExam, 'find').mockImplementation(() =>
      makeQuery([{ _id: examId, name: 'Chest X-Ray PA', modality: 'xray' }])
    );

    const labCreateSpy = jest.spyOn(LabOrder, 'create').mockImplementation(async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      order_number: 'LAB-77001',
      status: 'pending',
      sample_status: 'ordered',
      room_number: 'Lab Diagnostics - Room 108',
      slot_time: '9:00 AM - 5:00 PM',
      ...doc,
    }));
    const radCreateSpy = jest.spyOn(Radiology, 'create').mockImplementation(async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      order_number: 'RAD-88001',
      ...doc,
    }));

    const emitToRolesSpy = jest.spyOn(socketMod, 'emitToRoles').mockImplementation(() => {});
    const emitToPatientSpy = jest.spyOn(socketMod, 'emitToPatient').mockImplementation(() => {});

    const res = await request(app)
      .post(`/api/consultations/visit/${apptId}`)
      .set('Authorization', `Bearer ${makeToken(docUserId)}`)
      .send({
        presenting_complaint: 'Fever and cough',
        action: 'save',
        lab_test_ids: [String(catId)],
        radiology_exam_ids: [String(examId)],
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.visitStatus).toBe('in consultation');
    expect(visitDoc.status).toBe('in consultation');

    expect(labCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment_id: apptId,
        total_amount: 25,
      })
    );
    expect(radCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment_id: apptId,
        exam_name: 'Chest X-Ray PA',
      })
    );

    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['laboratorist', 'doctor', 'admin']),
      'lab:new_order',
      expect.objectContaining({
        order_number: 'LAB-77001',
        appointment_id: apptId,
      })
    );
    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['doctor', 'nurse', 'receptionist']),
      'queue:updated',
      expect.objectContaining({ source: 'lab_order' })
    );
    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['laboratorist', 'doctor', 'admin']),
      'radiology:new_order',
      expect.objectContaining({ exams: ['Chest X-Ray PA'] })
    );
    expect(emitToPatientSpy).toHaveBeenCalledWith(
      patId,
      'lab:order_placed',
      expect.objectContaining({ order_number: 'LAB-77001' })
    );
  });

  test('Direct Lab order creation emits live events to Laboratory, Doctor, and OPD Queue', async () => {
    const labUser = { _id: labUserId, firstname: 'Liam', lastname: 'Tech', login: 'lab1', group: 'laboratorist', active: true };
    stubAuth(labUser);

    jest.spyOn(Patient, 'findById').mockImplementation(() =>
      makeQuery({ _id: patId, name: 'Alice Patient', patient_id: 'P-1001' })
    );
    jest.spyOn(Doctor, 'findById').mockImplementation(() =>
      makeQuery({ _id: docId, name: 'Dr. Sarah Connor', user_id: docUserId })
    );
    jest.spyOn(LabOrder, 'create').mockImplementation(async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      order_number: 'LAB-77002',
      ...doc,
    }));

    const emitToRolesSpy = jest.spyOn(socketMod, 'emitToRoles').mockImplementation(() => {});
    const emitToPatientSpy = jest.spyOn(socketMod, 'emitToPatient').mockImplementation(() => {});

    const res = await request(app)
      .post('/api/lab')
      .set('Authorization', `Bearer ${makeToken(labUserId)}`)
      .send({
        patient: String(patId),
        doctor: String(docId),
        appointment_id: String(apptId),
        tests: [{ test_name: 'Lipid Profile', category: 'Biochemistry', price: 35 }],
      });

    expect(res.statusCode).toBe(201);
    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['laboratorist', 'doctor', 'admin']),
      'lab:new_order',
      expect.objectContaining({ order_number: 'LAB-77002' })
    );
    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['doctor', 'receptionist']),
      'queue:updated',
      expect.objectContaining({ source: 'lab_order' })
    );
    expect(emitToPatientSpy).toHaveBeenCalledWith(String(patId), 'lab:order_placed', expect.any(Object));
  });

  test('OPD Queue attaches lab_orders, lab_summary, and radiology_summary per queued patient', async () => {
    const nurseUser = { _id: nurseUserId, firstname: 'Nina', lastname: 'Nurse', login: 'nurse1', group: 'nurse', active: true };
    stubAuth(nurseUser);

    const today = new Date().toISOString().split('T')[0];
    jest.spyOn(Appointment, 'find').mockImplementation(() =>
      makeQuery([
        {
          _id: apptId,
          token_no: 4,
          priority: 'normal',
          status: 'awaiting_reports',
          date: today,
          patient: { _id: patId, name: 'Alice Patient', patient_id: 'P-1001', phone: '555-0101' },
          doctor: { _id: docId, name: 'Dr. Sarah Connor', department: 'Medicine', room_number: 'Room 204' },
        },
      ])
    );

    jest.spyOn(LabOrder, 'find').mockImplementation(() =>
      makeQuery([
        {
          _id: new mongoose.Types.ObjectId(),
          order_number: 'LAB-77003',
          patient: patId,
          appointment_id: apptId,
          date: today,
          status: 'pending',
          sample_status: 'ordered',
          payment_status: 'unpaid',
          room_number: 'Lab Diagnostics - Room 108',
          slot_time: '9:00 AM - 5:00 PM',
          priority: 'routine',
          tests: [{ test_name: 'CBC Complete Blood Count', status: 'pending', result: '' }],
        },
      ])
    );
    jest.spyOn(Radiology, 'find').mockImplementation(() =>
      makeQuery([
        {
          _id: new mongoose.Types.ObjectId(),
          order_number: 'RAD-88003',
          patient: patId,
          appointment_id: apptId,
          date: today,
          exam_name: 'Chest X-Ray PA',
          modality: 'xray',
          urgent: false,
          status: 'ordered',
        },
      ])
    );
    jest.spyOn(Prescription, 'find').mockImplementation(() =>
      makeQuery([
        {
          _id: new mongoose.Types.ObjectId(),
          rx_number: 'RX-1045',
          patient: patId,
          appointment_id: apptId,
          date: today,
          dispense_status: 'pending',
          items: [{ medicine_name: 'Amoxicillin 500mg' }],
        },
      ])
    );

    const res = await request(app)
      .get('/api/opd/queue')
      .set('Authorization', `Bearer ${makeToken(nurseUserId)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const row = res.body.data[0];
    expect(row.lab_summary).toEqual(
      expect.objectContaining({
        orderCount: 1,
        testCount: 1,
        pendingOrders: 1,
        readyCount: 0,
        hasReadyReport: false,
        testNames: ['CBC Complete Blood Count'],
        orderNumbers: ['LAB-77003'],
      })
    );
    expect(row.radiology_summary).toEqual(
      expect.objectContaining({
        orderCount: 1,
        examNames: ['Chest X-Ray PA'],
      })
    );
    expect(row.prescription_summary).toEqual(
      expect.objectContaining({
        orderCount: 1,
        pendingCount: 1,
        dispensedCount: 0,
        rxNumbers: ['RX-1045'],
      })
    );
  });

  test('Doctor Dashboard /api/reports/lab returns doctorWorklist, global worklist, and radiologyWorklist', async () => {
    const docUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Connor', login: 'dr.sarah', group: 'doctor', active: true };
    stubAuth(docUser);

    jest.spyOn(Doctor, 'findOne').mockImplementation(() =>
      makeQuery({ _id: docId, name: 'Dr. Sarah Connor', department: 'Medicine' })
    );

    jest.spyOn(LabOrder, 'countDocuments')
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(3);
    jest.spyOn(Radiology, 'countDocuments')
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);

    const sampleOrder = {
      _id: new mongoose.Types.ObjectId(),
      order_number: 'LAB-77004',
      status: 'pending',
      patient: { _id: patId, name: 'Alice Patient', patient_id: 'P-1001' },
      doctor: { _id: docId, name: 'Dr. Sarah Connor', department: 'Medicine' },
      tests: [{ test_name: 'HbA1c', status: 'pending' }],
    };

    jest.spyOn(LabOrder, 'find')
      .mockImplementationOnce(() => makeQuery([sampleOrder]))
      .mockImplementationOnce(() => makeQuery([sampleOrder]));
    jest.spyOn(Radiology, 'find').mockImplementation(() => makeQuery([]));

    const res = await request(app)
      .get('/api/reports/lab')
      .set('Authorization', `Bearer ${makeToken(docUserId)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.summary).toEqual(
      expect.objectContaining({
        pending: 2,
        partReported: 1,
        completed: 3,
        total: 6,
        radiologyOpen: 1,
        radiologyReported: 2,
      })
    );
    expect(res.body.doctor).toEqual(expect.objectContaining({ name: 'Dr. Sarah Connor' }));
    expect(res.body.doctorWorklist).toHaveLength(1);
    expect(res.body.worklist).toHaveLength(1);
  });

  test('Doctor referring patient to Pharmacy notifies appointed pharmacist personally and updates Dashboard & Queue', async () => {
    const docUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Connor', login: 'dr.sarah', group: 'doctor', active: true };
    const appointedPharmacist = {
      _id: pharmUserId,
      firstname: 'Lisa',
      lastname: 'Brown',
      login: 'pharmacist',
      group: 'pharmacist',
      active: true,
    };

    jest.spyOn(User, 'findById').mockImplementation((id) => {
      if (String(id) === String(pharmUserId)) return makeQuery(appointedPharmacist);
      return makeQuery(docUser);
    });
    jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery({ _id: patUserId }));
    jest.spyOn(User, 'find').mockImplementation(() => makeQuery([{ _id: pharmUserId }]));
    jest.spyOn(RolePermission, 'findOne').mockImplementation(() => makeQuery(null));
    jest.spyOn(AuditLog, 'create').mockResolvedValue({});
    const notifCreateSpy = jest
      .spyOn(Notification, 'create')
      .mockImplementation(async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc }));
    jest.spyOn(Notification, 'insertMany').mockResolvedValue([]);

    jest.spyOn(Patient, 'findById').mockImplementation(() =>
      makeQuery({ _id: patId, name: 'Alice Patient', patient_id: 'P-1001' })
    );
    jest.spyOn(Doctor, 'findById').mockImplementation(() =>
      makeQuery({ _id: docId, name: 'Dr. Sarah Connor', department: 'Medicine', user_id: docUserId })
    );
    jest.spyOn(Prescription, 'create').mockImplementation(async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      rx_number: 'RX-2026',
      ...doc,
    }));

    const emitToUserSpy = jest.spyOn(socketMod, 'emitToUser').mockImplementation(() => {});
    const emitToRolesSpy = jest.spyOn(socketMod, 'emitToRoles').mockImplementation(() => {});
    const emitToPatientSpy = jest.spyOn(socketMod, 'emitToPatient').mockImplementation(() => {});

    const res = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${makeToken(docUserId)}`)
      .send({
        patient: String(patId),
        doctor: String(docId),
        assigned_to: String(pharmUserId),
        appointment_id: String(apptId),
        items: [{ medicine_name: 'Azithromycin 500mg', strength: '500mg', dose: '1 tablet', duration_days: 3 }],
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.assigned_to_name).toBe('Lisa Brown');
    expect(emitToUserSpy).toHaveBeenCalledWith(
      pharmUserId,
      'referral:received',
      expect.objectContaining({
        department: 'pharmacy',
        appointedToYou: true,
        rx_number: 'RX-2026',
      })
    );
    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['pharmacist', 'doctor', 'admin']),
      'prescription:new',
      expect.objectContaining({ rx_number: 'RX-2026', assigned_to_name: 'Lisa Brown' })
    );
    expect(emitToRolesSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['doctor', 'nurse', 'receptionist']),
      'queue:updated',
      expect.objectContaining({ source: 'pharmacy_referral' })
    );
    expect(emitToPatientSpy).toHaveBeenCalledWith(String(patId), 'prescription:issued', expect.any(Object));
    expect(notifCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: pharmUserId,
        title: '[Assigned to You] Pharmacy Referral: RX-2026',
        link: '/pharmacy',
        metadata: expect.objectContaining({ department: 'pharmacy', appointed: true }),
      })
    );
  });

  test('Consultation multi-department referral refers Lab, Radiology, and Pharmacy with appointed staff notifications', async () => {
    const docUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Connor', login: 'dr.sarah', group: 'doctor', active: true };
    const appointedLab = { _id: labUserId, firstname: 'James', lastname: 'Miller', login: 'laboratorist', group: 'laboratorist', active: true };
    const appointedPharm = { _id: pharmUserId, firstname: 'Lisa', lastname: 'Brown', login: 'pharmacist', group: 'pharmacist', active: true };

    jest.spyOn(User, 'findById').mockImplementation((id) => {
      if (String(id) === String(labUserId)) return makeQuery(appointedLab);
      if (String(id) === String(pharmUserId)) return makeQuery(appointedPharm);
      return makeQuery(docUser);
    });
    jest.spyOn(User, 'findOne').mockImplementation(() => makeQuery({ _id: patUserId }));
    jest.spyOn(User, 'find').mockImplementation(() => makeQuery([{ _id: labUserId }]));
    jest.spyOn(RolePermission, 'findOne').mockImplementation(() => makeQuery(null));
    jest.spyOn(AuditLog, 'create').mockResolvedValue({});
    const notifCreateSpy = jest
      .spyOn(Notification, 'create')
      .mockImplementation(async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc }));
    jest.spyOn(Notification, 'insertMany').mockResolvedValue([]);

    const today = new Date().toISOString().split('T')[0];
    jest.spyOn(Appointment, 'findById').mockImplementation(() =>
      makeQuery({
        _id: apptId,
        patient: patId,
        patient_name: 'Alice Patient',
        doctor: docId,
        doctor_name: 'Dr. Sarah Connor',
        date: today,
        status: 'in consultation',
        save: jest.fn().mockResolvedValue(true),
      })
    );
    jest.spyOn(Patient, 'findById').mockImplementation(() => makeQuery({ _id: patId, name: 'Alice Patient', patient_id: 'P-1001' }));
    jest.spyOn(Doctor, 'findById').mockImplementation(() => makeQuery({ _id: docId, name: 'Dr. Sarah Connor', user_id: docUserId }));
    jest.spyOn(Consultation, 'findOne').mockImplementation(() => makeQuery(null));
    jest.spyOn(Consultation.prototype, 'save').mockResolvedValue(true);

    const catId = new mongoose.Types.ObjectId();
    const examId = new mongoose.Types.ObjectId();
    jest.spyOn(LabCategory, 'find').mockImplementation(() => makeQuery([{ _id: catId, category: 'Blood Culture', price: 40 }]));
    jest.spyOn(RadiologyExam, 'find').mockImplementation(() => makeQuery([{ _id: examId, name: 'MRI Brain', modality: 'mri' }]));
    jest.spyOn(LabOrder, 'create').mockImplementation(async (d) => ({ _id: new mongoose.Types.ObjectId(), order_number: 'LAB-9901', ...d }));
    jest.spyOn(Radiology, 'create').mockImplementation(async (d) => ({ _id: new mongoose.Types.ObjectId(), order_number: 'RAD-9901', ...d }));
    jest.spyOn(Prescription, 'create').mockImplementation(async (d) => ({ _id: new mongoose.Types.ObjectId(), rx_number: 'RX-9901', ...d }));

    const emitToUserSpy = jest.spyOn(socketMod, 'emitToUser').mockImplementation(() => {});
    jest.spyOn(socketMod, 'emitToRoles').mockImplementation(() => {});
    jest.spyOn(socketMod, 'emitToPatient').mockImplementation(() => {});

    const res = await request(app)
      .post(`/api/consultations/visit/${apptId}`)
      .set('Authorization', `Bearer ${makeToken(docUserId)}`)
      .send({
        action: 'awaiting_reports',
        lab_test_ids: [String(catId)],
        lab_assigned_to: String(labUserId),
        radiology_exam_ids: [String(examId)],
        radiology_assigned_to: String(labUserId),
        pharmacy_assigned_to: String(pharmUserId),
        pharmacy_items: [{ medicine_name: 'Ceftriaxone 1g', strength: '1g', dose: '1 vial', duration_days: 5 }],
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.visitStatus).toBe('awaiting_reports');
    expect(emitToUserSpy).toHaveBeenCalledWith(labUserId, 'referral:received', expect.objectContaining({ department: 'laboratory', appointedToYou: true }));
    expect(emitToUserSpy).toHaveBeenCalledWith(labUserId, 'referral:received', expect.objectContaining({ department: 'radiology', appointedToYou: true }));
    expect(emitToUserSpy).toHaveBeenCalledWith(pharmUserId, 'referral:received', expect.objectContaining({ department: 'pharmacy', appointedToYou: true }));
    expect(notifCreateSpy).toHaveBeenCalledWith(expect.objectContaining({ recipient: pharmUserId, title: '[Assigned to You] Pharmacy Referral: RX-9901' }));
  });

  test('GET /api/staff/department-assignable returns Lab, Radiology, and Pharmacy assignable staff', async () => {
    const docUser = { _id: docUserId, firstname: 'Sarah', lastname: 'Connor', login: 'dr.sarah', group: 'doctor', active: true };
    jest.spyOn(User, 'findById').mockImplementation(() => makeQuery(docUser));
    jest.spyOn(User, 'find').mockImplementation(() =>
      makeQuery([
        { _id: labUserId, firstname: 'James', lastname: 'Miller', login: 'laboratorist', group: 'laboratorist' },
        { _id: pharmUserId, firstname: 'Lisa', lastname: 'Brown', login: 'pharmacist', group: 'pharmacist' },
        { _id: nurseUserId, firstname: 'Emily', lastname: 'Davis', login: 'nurse', group: 'nurse' },
      ])
    );

    const res = await request(app)
      .get('/api/staff/department-assignable')
      .set('Authorization', `Bearer ${makeToken(docUserId)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.laboratory).toHaveLength(1);
    expect(res.body.data.pharmacy).toHaveLength(1);
    expect(res.body.data.radiology).toHaveLength(2);
  });
});

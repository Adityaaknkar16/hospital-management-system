require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const RolePermission = require('../models/RolePermission');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const Appointment = require('../models/Appointment');
const BedCategory = require('../models/BedCategory');
const Bed = require('../models/Bed');
const Admission = require('../models/Admission');
const MedicineCategory = require('../models/MedicineCategory');
const Medicine = require('../models/Medicine');
const Prescription = require('../models/Prescription');
const LabCategory = require('../models/LabCategory');
const LabOrder = require('../models/LabOrder');
const PharmacySale = require('../models/PharmacySale');
const ServiceCategory = require('../models/ServiceCategory');
const Invoice = require('../models/Invoice');
const MedicalHistory = require('../models/MedicalHistory');
const { Sector, Income, Expense } = require('../models/Accounting');
const Setting = require('../models/Setting');
const Branch = require('../models/Branch');
const PatientType = require('../models/PatientType');
const ServicePrice = require('../models/ServicePrice');
const ServicePackageItem = require('../models/ServicePackageItem');
const SharePolicy = require('../models/SharePolicy');
const ShareRule = require('../models/ShareRule');
const DoctorShare = require('../models/DoctorShare');
const Staff = require('../models/Staff');
const VisitFee = require('../models/VisitFee');
const RadiologyExam = require('../models/RadiologyExam');
const Radiology = require('../models/Radiology');
const ConsultTemplate = require('../models/ConsultTemplate');
const Consultation = require('../models/Consultation');
const CashClose = require('../models/CashClose');
const PaymentGateway = require('../models/PaymentGateway');
const MessageTemplate = require('../models/MessageTemplate');
const SmsLog = require('../models/SmsLog');
const AuditLog = require('../models/AuditLog');
const PushSubscription = require('../models/PushSubscription');
const PharmacyStockAdjustment = require('../models/PharmacyStockAdjustment');
const PharmacyIssue = require('../models/PharmacyIssue');
const { calculateSharesForInvoice } = require('../services/shareCalculator');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

const seedDemoData = async ({ manageConnection = true, exitOnDone = true } = {}) => {
  try {
    if (manageConnection) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/icthospital');
      console.log('Connected to MongoDB. Clearing existing demo collections...');
    } else {
      console.log('[Bootstrap] Initializing empty database with demo hospital dataset...');
    }

    await Promise.all([
      User.deleteMany({}),
      RolePermission.deleteMany({}),
      Patient.deleteMany({}),
      Doctor.deleteMany({}),
      Department.deleteMany({}),
      Appointment.deleteMany({}),
      BedCategory.deleteMany({}),
      Bed.deleteMany({}),
      Admission.deleteMany({}),
      MedicineCategory.deleteMany({}),
      Medicine.deleteMany({}),
      Prescription.deleteMany({}),
      LabCategory.deleteMany({}),
      LabOrder.deleteMany({}),
      PharmacySale.deleteMany({}),
      ServiceCategory.deleteMany({}),
      Invoice.deleteMany({}),
      MedicalHistory.deleteMany({}),
      Sector.deleteMany({}),
      Income.deleteMany({}),
      Expense.deleteMany({}),
      Setting.deleteMany({}),
      Branch.deleteMany({}),
      PatientType.deleteMany({}),
      ServicePrice.deleteMany({}),
      ServicePackageItem.deleteMany({}),
      SharePolicy.deleteMany({}),
      ShareRule.deleteMany({}),
      DoctorShare.deleteMany({}),
      Staff.deleteMany({}),
      VisitFee.deleteMany({}),
      RadiologyExam.deleteMany({}),
      Radiology.deleteMany({}),
      ConsultTemplate.deleteMany({}),
      Consultation.deleteMany({}),
      CashClose.deleteMany({}),
      PaymentGateway.deleteMany({}),
      MessageTemplate.deleteMany({}),
      SmsLog.deleteMany({}),
      AuditLog.deleteMany({}),
      PushSubscription.deleteMany({}),
      PharmacyStockAdjustment.deleteMany({}),
      PharmacyIssue.deleteMany({}),
    ]);

    console.log('Seeding Role Permissions...');
    for (const [role, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      await RolePermission.create({ role, permissions });
    }

    console.log('Seeding Branches & Patient Types...');
    const [mainBranch] = await Promise.all([
      Branch.create({
        name: 'Main Hospital Campus',
        address: '123 Medical Center Boulevard, Tech City',
        phone: '+1 (555) 019-2834',
        email: 'main@icthospital.com',
        is_main: true,
        active: true,
      }),
      Branch.create({
        name: 'North Satellite Clinic',
        address: '88 North Avenue, Tech City',
        phone: '+1 (555) 019-9900',
        email: 'north@icthospital.com',
        is_main: false,
        active: true,
      }),
    ]);

    const [ptGeneral, ptPanel, ptCharity, ptStaff] = await Promise.all([
      PatientType.create({ name: 'General', kind: 'general', is_default: true, active: true }),
      PatientType.create({ name: 'Panel Company', kind: 'panel', company: 'Apex Corp Health Plan', active: true }),
      PatientType.create({ name: 'Charity', kind: 'charity', active: true }),
      PatientType.create({ name: 'Staff', kind: 'staff', active: true }),
    ]);

    console.log('Seeding Staff User Accounts...');
    const [adminUser, doctorUser, nurseUser, , , recUser, accUser, pharmUser, labUser] = await Promise.all([
      User.create({ firstname: 'System', lastname: 'Admin', login: 'admin', email: 'admin@icthospital.com', password: 'password123', group: 'admin', branch_id: mainBranch._id }),
      User.create({ firstname: 'Sarah', lastname: 'Smith', login: 'doctor', email: 'doctor@icthospital.com', password: 'password123', group: 'doctor', branch_id: mainBranch._id }),
      User.create({ firstname: 'Emily', lastname: 'Davis', login: 'nurse', email: 'nurse@icthospital.com', password: 'password123', group: 'nurse', branch_id: mainBranch._id }),
      User.create({ firstname: 'Alice', lastname: 'Walker', login: 'nurse_sup', email: 'nursesup@icthospital.com', password: 'password123', group: 'nursing_supervisor', branch_id: mainBranch._id }),
      User.create({ firstname: 'Carlos', lastname: 'Mendez', login: 'housekeeping', email: 'clean@icthospital.com', password: 'password123', group: 'housekeeping', branch_id: mainBranch._id }),
      User.create({ firstname: 'Robert', lastname: 'Taylor', login: 'receptionist', email: 'reception@icthospital.com', password: 'password123', group: 'receptionist', branch_id: mainBranch._id }),
      User.create({ firstname: 'David', lastname: 'Wilson', login: 'accountant', email: 'accounts@icthospital.com', password: 'password123', group: 'accountant', branch_id: mainBranch._id }),
      User.create({ firstname: 'Lisa', lastname: 'Brown', login: 'pharmacist', email: 'pharmacy@icthospital.com', password: 'password123', group: 'pharmacist', branch_id: mainBranch._id }),
      User.create({ firstname: 'James', lastname: 'Miller', login: 'laboratorist', email: 'lab@icthospital.com', password: 'password123', group: 'laboratorist', branch_id: mainBranch._id }),
    ]);

    console.log('Seeding Unified Staff Directory...');
    await Staff.insertMany([
      { staff_type: 'nurse', name: 'Emily Davis', email: 'nurse@icthospital.com', phone: '+1 555-0201', user_id: nurseUser._id, branch_id: mainBranch._id },
      { staff_type: 'receptionist', name: 'Robert Taylor', email: 'reception@icthospital.com', phone: '+1 555-0202', user_id: recUser._id, branch_id: mainBranch._id },
      { staff_type: 'accountant', name: 'David Wilson', email: 'accounts@icthospital.com', phone: '+1 555-0203', user_id: accUser._id, branch_id: mainBranch._id },
      { staff_type: 'pharmacist', name: 'Lisa Brown', email: 'pharmacy@icthospital.com', phone: '+1 555-0204', user_id: pharmUser._id, branch_id: mainBranch._id },
      { staff_type: 'laboratorist', name: 'James Miller', email: 'lab@icthospital.com', phone: '+1 555-0205', user_id: labUser._id, branch_id: mainBranch._id },
    ]);

    console.log('Seeding Doctor Share Policies...');
    const [policyVisiting, policyFullTime] = await Promise.all([
      SharePolicy.create({ name: 'Standard Visiting Consultant (60/20)', notes: '60% OPD consult, 20% diagnostics, 5% referral' }),
      SharePolicy.create({ name: 'Full-Time Salaried Plus (40%)', notes: '40% base procedure revenue share' }),
    ]);

    console.log('Seeding Departments...');
    const [cardio, peds, genMed, ortho] = await Promise.all([
      Department.create({ name: 'Cardiology', description: 'Heart and cardiovascular care' }),
      Department.create({ name: 'Pediatrics', description: 'Infant, child and adolescent health' }),
      Department.create({ name: 'General Medicine', description: 'Primary care and internal medicine' }),
      Department.create({ name: 'Orthopedics', description: 'Bones, joints and musculoskeletal system' }),
    ]);

    console.log('Seeding Doctors...');
    const [drSmith, drParker, drChen] = await Promise.all([
      Doctor.create({
        name: 'Dr. Sarah Smith',
        email: 'ssmith@icthospital.com',
        phone: '+1 555-0101',
        department: 'Cardiology',
        department_id: cardio._id,
        profile: 'MBBS, MD Cardiology - 12 years experience',
        visit_fee: 60,
        room_number: 'Clinic 101',
        user_id: doctorUser._id,
        share_policy: policyVisiting._id,
        weekly_slots: [
          { day: 'Monday', start_time: '09:00', end_time: '13:00', slot_duration: 15, active: true },
          { day: 'Wednesday', start_time: '09:00', end_time: '13:00', slot_duration: 15, active: true },
          { day: 'Friday', start_time: '09:00', end_time: '13:00', slot_duration: 15, active: true },
        ],
      }),
      Doctor.create({
        name: 'Dr. Alan Parker',
        email: 'aparker@icthospital.com',
        phone: '+1 555-0102',
        department: 'General Medicine',
        department_id: genMed._id,
        profile: 'MBBS, MRCGP - Consultant Physician',
        visit_fee: 45,
        room_number: 'Clinic 102',
        share_policy: policyFullTime._id,
        weekly_slots: [
          { day: 'Monday', start_time: '10:00', end_time: '16:00', slot_duration: 15, active: true },
          { day: 'Tuesday', start_time: '10:00', end_time: '16:00', slot_duration: 15, active: true },
          { day: 'Thursday', start_time: '10:00', end_time: '16:00', slot_duration: 15, active: true },
        ],
      }),
      Doctor.create({
        name: 'Dr. Linda Chen',
        email: 'lchen@icthospital.com',
        phone: '+1 555-0103',
        department: 'Pediatrics',
        department_id: peds._id,
        profile: 'MBBS, DCH - Pediatric Specialist',
        visit_fee: 50,
        room_number: 'Clinic 103',
        share_policy: policyVisiting._id,
      }),
    ]);

    console.log('Seeding Patients...');
    const [patient1, patient2, patient3] = await Promise.all([
      Patient.create({
        patient_id: 'P1001',
        name: 'John Doe',
        email: 'johndoe@example.com',
        phone: '+1 555-8821',
        sex: 'Male',
        birthdate: new Date('1988-04-12'),
        age: 38,
        bloodgroup: 'O+',
        doctor: drParker._id,
        doctor_name: drParker.name,
        address: '44 Elm Street',
        city: 'Metropolis',
        cnic: '42101-1234567-1',
        patient_type_id: ptGeneral._id,
        patient_type: ptGeneral.name,
      }),
      Patient.create({
        patient_id: 'P1002',
        name: 'Mary Johnson',
        email: 'mary.j@example.com',
        phone: '+1 555-4392',
        sex: 'Female',
        birthdate: new Date('1994-08-23'),
        age: 32,
        bloodgroup: 'A+',
        doctor: drSmith._id,
        doctor_name: drSmith.name,
        address: '782 Sunset Boulevard',
        city: 'Metropolis',
        cnic: '42101-7654321-2',
        patient_type_id: ptCharity._id,
        patient_type: ptCharity.name,
      }),
      Patient.create({
        patient_id: 'P1003',
        name: 'Michael Clark',
        email: 'mclark@example.com',
        phone: '+1 555-9012',
        sex: 'Male',
        birthdate: new Date('1972-11-05'),
        age: 54,
        bloodgroup: 'B+',
        doctor: drParker._id,
        doctor_name: drParker.name,
        address: '12 Oak Ridge',
        city: 'Metropolis',
        patient_type_id: ptPanel._id,
        patient_type: ptPanel.name,
      }),
    ]);

    // Seed linked Patient User Account
    await User.create({
      firstname: 'John',
      lastname: 'Doe',
      login: 'patient',
      email: 'johndoe@example.com',
      password: 'password123',
      group: 'patient',
      patient_id: patient1._id,
      patient_code: patient1.patient_id,
    });

    console.log('Seeding Bed Categories & Wards...');
    const [icuCat, genCat, pvtCat] = await Promise.all([
      BedCategory.create({ category: 'Intensive Care Unit (ICU)', price_per_day: 250, description: 'Critical care monitoring' }),
      BedCategory.create({ category: 'General Ward', price_per_day: 50, description: 'Standard hospital inpatient care' }),
      BedCategory.create({ category: 'Private Deluxe Suite', price_per_day: 150, description: 'Single occupancy air-conditioned room' }),
    ]);

    const [bed1, bed2, bed3, bed4] = await Promise.all([
      Bed.create({ bed_id: 'ICU-01', number: '101', category: icuCat.category, category_id: icuCat._id, status: 'occupied' }),
      Bed.create({ bed_id: 'GW-01', number: '201', category: genCat.category, category_id: genCat._id, status: 'available' }),
      Bed.create({ bed_id: 'GW-02', number: '202', category: genCat.category, category_id: genCat._id, status: 'available' }),
      Bed.create({ bed_id: 'PVT-01', number: '301', category: pvtCat.category, category_id: pvtCat._id, status: 'available' }),
    ]);

    const admission1 = await Admission.create({
      patient: patient3._id,
      patient_name: patient3.name,
      bed: bed1._id,
      bed_number: bed1.number,
      category: bed1.category,
      attending_doctor: drParker._id,
      a_time: new Date(Date.now() - 48 * 3600 * 1000),
      admission_notes: 'Admitted with severe acute respiratory distress',
      status: 'admitted',
    });

    console.log('Seeding Medicines & Inventory...');
    const [antibiotics, analgesics, gastro] = await Promise.all([
      MedicineCategory.create({ category: 'Antibiotics' }),
      MedicineCategory.create({ category: 'Analgesics / NSAIDs' }),
      MedicineCategory.create({ category: 'Gastrointestinal' }),
    ]);

    const nearExpiryDate = new Date(Date.now() + 20 * 86400 * 1000).toISOString().split('T')[0];

    const [amox, para, omep, cef] = await Promise.all([
      Medicine.create({
        name: 'Amoxicillin 500mg',
        category: antibiotics.category,
        category_id: antibiotics._id,
        price: 4.5,
        s_price: 8.0,
        quantity: 180,
        reorder_level: 25,
        generic: 'Amoxicillin Trihydrate',
        company: 'Pfizer Ltd',
        e_date: '2028-12-31',
      }),
      Medicine.create({
        name: 'Paracetamol 500mg',
        category: analgesics.category,
        category_id: analgesics._id,
        price: 1.0,
        s_price: 2.5,
        quantity: 450,
        reorder_level: 50,
        generic: 'Acetaminophen',
        company: 'GSK Healthcare',
        e_date: '2029-06-30',
      }),
      Medicine.create({
        name: 'Omeprazole 20mg',
        category: gastro.category,
        category_id: gastro._id,
        price: 3.0,
        s_price: 6.0,
        quantity: 90,
        reorder_level: 20,
        generic: 'Omeprazole',
        company: 'AstraZeneca',
        e_date: nearExpiryDate,
      }),
      Medicine.create({
        name: 'Ceftriaxone 1g IV',
        category: antibiotics.category,
        category_id: antibiotics._id,
        price: 12.0,
        s_price: 18.0,
        quantity: 6,
        reorder_level: 15,
        generic: 'Ceftriaxone Sodium',
        company: 'Roche',
        e_date: '2027-09-15',
      }),
    ]);

    console.log('Seeding Billable Services, Price Matrix & Share Rules...');
    const [srvConsult, srvCbc, srvXray, srvExecPkg] = await Promise.all([
      ServiceCategory.create({ category: 'OPD Specialist Consultation', service_kind: 'consultation', department: 'General Medicine', c_price: 50, d_commission: 60, h_commission: 40 }),
      ServiceCategory.create({ category: 'Complete Blood Count (CBC)', service_kind: 'lab', department: 'Laboratory', c_price: 25, d_commission: 10, h_commission: 90 }),
      ServiceCategory.create({ category: 'Digital Chest X-Ray (PA View)', service_kind: 'radiology', department: 'Radiology', c_price: 40, d_commission: 20, h_commission: 80 }),
      ServiceCategory.create({ category: 'Executive Wellness Package', service_kind: 'package', department: 'General Medicine', c_price: 65, d_commission: 40, h_commission: 60 }),
    ]);

    await Promise.all([
      ServicePrice.create({ service: srvConsult._id, patient_type: ptPanel._id, opd_price: 60, ipd_price: 75 }),
      ServicePrice.create({ service: srvConsult._id, patient_type: ptStaff._id, opd_price: 0, ipd_price: 0 }),
      ServicePrice.create({ service: srvCbc._id, patient_type: ptCharity._id, opd_price: 10, ipd_price: 10 }),
      ServicePackageItem.create({ package_service: srvExecPkg._id, component_service: srvConsult._id, quantity: 1 }),
      ServicePackageItem.create({ package_service: srvExecPkg._id, component_service: srvCbc._id, quantity: 1 }),
      ShareRule.create({ share_policy: policyVisiting._id, service: srvConsult._id, doctor_percent: 60, referral_percent: 5 }),
      ShareRule.create({ share_policy: policyVisiting._id, service: srvXray._id, doctor_percent: 20, referral_percent: 5 }),
      ShareRule.create({ share_policy: policyVisiting._id, doctor_percent: 30, referral_percent: 5 }),
      ShareRule.create({ share_policy: policyFullTime._id, doctor_percent: 40, referral_percent: 5 }),
      VisitFee.create({ doctor: null, visit_type: 'first', shift: 'all', service: srvConsult._id, fee: 50, active: true }),
      VisitFee.create({ doctor: null, visit_type: 'follow_up', shift: 'all', service: srvConsult._id, fee: 25, active: true }),
    ]);

    console.log('Seeding Appointments & OPD Queue...');
    const today = new Date().toISOString().split('T')[0];
    const [visit1] = await Promise.all([
      Appointment.create({
        patient: patient1._id,
        patient_name: patient1.name,
        doctor: drParker._id,
        doctor_name: drParker.name,
        date: today,
        time_slot: '09:30 - 09:45',
        s_time: '09:30',
        e_time: '09:45',
        status: 'arrived',
        visit_type: 'first',
        mode: 'in-person',
        token_no: 1,
        b_p: '120/80',
        pulse: '74 bpm',
        temprature: '98.6 F',
        weight: '72 kg',
        checked_in_at: new Date(),
        remarks: 'Routine check-up',
      }),
      Appointment.create({
        patient: patient2._id,
        patient_name: patient2.name,
        doctor: drSmith._id,
        doctor_name: drSmith.name,
        date: today,
        time_slot: '10:00 - 10:15',
        s_time: '10:00',
        e_time: '10:15',
        status: 'confirmed',
        visit_type: 'follow_up',
        mode: 'video',
        video_room: 'ict-hospital-demo-consult',
        remarks: 'Cardiology video follow-up',
      }),
    ]);

    console.log('Seeding Clinical Consultations & Templates...');
    await Promise.all([
      ConsultTemplate.create({
        name: 'Acute Upper Respiratory Tract Infection',
        doctor: drParker._id,
        fields: {
          presenting_complaint: 'Sore throat, low-grade fever, non-productive cough',
          history: 'Onset 3 days ago, no dyspnea or chest pain.',
          provisional_diagnosis: 'Acute viral URTI',
          plan: 'Supportive hydration, antipyretics, review if red flags appear.',
          treatment: 'Paracetamol 500mg TDS PRN',
          follow_up_notes: 'Return in 3 days if fever persists.',
        },
      }),
      Consultation.create({
        appointment: visit1._id,
        patient: patient1._id,
        patient_name: patient1.name,
        doctor: drParker._id,
        doctor_name: drParker.name,
        date: today,
        chief_complaint: 'Fever and sore throat x 3 days',
        presenting_complaint: 'Intermittent fever 100.4F with mild odynophagia',
        provisional_diagnosis: 'Acute Pharyngitis',
        plan: 'Throat swab culture if no improvement in 48h; CBC baseline ordered.',
        vitals: { b_p: '120/80', pulse: '74 bpm', temprature: '98.6 F', weight: '72 kg' },
        status: 'draft',
        created_by: doctorUser._id,
      }),
    ]);

    console.log('Seeding Prescriptions & Inpatient Pharmacy Issues...');
    const demoRx = await Prescription.create({
      patient: patient1._id,
      patient_name: patient1.name,
      doctor: drParker._id,
      doctor_name: drParker.name,
      date: today,
      symptom: 'Fever, sore throat, mild dry cough for 3 days',
      diagnosis: 'Acute Pharyngitis',
      advice: 'Hydrate well, rest for 48 hours, avoid cold beverages',
      items: [
        {
          medicine: amox._id,
          name: amox.name,
          medicine_name: amox.name,
          strength: '500mg',
          dose: '1 capsule',
          timing: { morning: true, afternoon: false, evening: true, night: false },
          food_relation: 'after',
          frequency: '1-0-1',
          duration_days: 5,
          days: 5,
          instructions: 'Take after meals with full glass of water',
        },
        {
          medicine: para._id,
          name: para.name,
          medicine_name: para.name,
          strength: '500mg',
          dose: '1 tablet',
          timing: { morning: true, afternoon: true, evening: true, night: false },
          food_relation: 'after',
          frequency: '1-1-1',
          duration_days: 3,
          days: 3,
          instructions: 'SOS for fever above 100 F',
        },
      ],
    });

    await PharmacyIssue.create({
      admission: admission1._id,
      admission_number: admission1.admission_number,
      patient: patient3._id,
      patient_name: patient3.name,
      prescription: demoRx._id,
      rx_number: demoRx.rx_number,
      items: [
        {
          medicine: cef._id,
          medicine_name: cef.name,
          strength: '1g',
          dose: '1 vial',
          quantity_issued: 2,
          unit_price: cef.s_price,
          total_price: cef.s_price * 2,
        },
      ],
      total_amount: cef.s_price * 2,
      notes: 'Initial ICU antibiotic issue (separate from nurse MAR)',
      issued_by: pharmUser._id,
      issued_by_name: 'Lisa Brown',
    });

    console.log('Seeding Lab Orders...');
    const [cbcCat, lipidCat] = await Promise.all([
      LabCategory.create({ category: 'CBC (Complete Blood Count)', price: 25, reference_range: 'Hb: 13-17 g/dL, WBC: 4,000-11,000' }),
      LabCategory.create({ category: 'Lipid Profile', price: 35, reference_range: 'Total Cholesterol < 200 mg/dL' }),
    ]);

    await LabOrder.create({
      patient: patient2._id,
      patient_name: patient2.name,
      doctor: drSmith._id,
      doctor_name: drSmith.name,
      date: today,
      status: 'part-reported',
      tests: [
        { test_name: 'Hemoglobin (Hb)', category: cbcCat.category, price: 15, result: '14.2 g/dL', reference_range: '12.0 - 15.5 g/dL', status: 'completed' },
        { test_name: 'Lipid Profile (Full)', category: lipidCat.category, price: 35, result: '', reference_range: 'Standard ranges', status: 'pending' },
      ],
    });

    console.log('Seeding Radiology Exams & Imaging Orders...');
    const [examCxr, examUsg] = await Promise.all([
      RadiologyExam.create({ name: 'Chest X-Ray PA View', modality: 'xray', service: srvXray._id, report_template: 'Lungs clear. Cardiothoracic ratio normal.' }),
      RadiologyExam.create({ name: 'Abdominal Ultrasound', modality: 'ultrasound', report_template: 'Liver, gallbladder, kidneys unremarkable.' }),
    ]);

    await Promise.all([
      Radiology.create({
        exam: examCxr._id,
        patient: patient1._id,
        patient_name: patient1.name,
        doctor: drParker._id,
        doctor_name: drParker.name,
        appointment_id: visit1._id,
        exam_name: examCxr.name,
        modality: 'xray',
        status: 'reported',
        findings: 'Both lung fields clear. No focal consolidation or pleural effusion.',
        impression: 'Normal chest radiograph',
        reported_at: new Date(),
      }),
      Radiology.create({
        exam: examUsg._id,
        patient: patient2._id,
        patient_name: patient2.name,
        doctor: drSmith._id,
        doctor_name: drSmith.name,
        exam_name: examUsg.name,
        modality: 'ultrasound',
        urgent: true,
        status: 'ordered',
      }),
    ]);

    console.log('Seeding Invoices, Payments & Doctor Shares...');
    const seededInvoice = await Invoice.create({
      patient: patient1._id,
      patient_name: patient1.name,
      patient_type_id: ptGeneral._id,
      patient_type_name: ptGeneral.name,
      doctor: drParker._id,
      doctor_name: drParker.name,
      care_setting: 'opd',
      date: today,
      items: [
        { service: srvConsult._id, service_name: srvConsult.category, doctor: drParker._id, department: 'General Medicine', service_kind: 'consultation', quantity: 1, unit_price: 50, total_price: 50 },
        { service: srvCbc._id, service_name: srvCbc.category, doctor: drParker._id, department: 'Laboratory', service_kind: 'lab', quantity: 1, unit_price: 25, total_price: 25 },
      ],
      amount: 75,
      discount: 5,
      vat: 0,
      gross_total: 70,
      payments: [
        { amount: 50, date: today, payment_mode: 'Cash', received_by: 'Robert Taylor', received_by_id: recUser._id },
      ],
      remarks: 'Part payment received at front desk',
      created_by: recUser._id,
    });
    await calculateSharesForInvoice(seededInvoice);

    console.log('Seeding Accounting Sectors, Income & Expenses...');
    const [secConsult, secEquip] = await Promise.all([
      Sector.create({ name: 'Consultation Fees', type: 'Income' }),
      Sector.create({ name: 'Medical Equipment & Maintenance', type: 'Expense' }),
    ]);

    await Promise.all([
      Income.create({ sector: secConsult.name, amount: 250, description: 'Morning OPD collection' }),
      Expense.create({ sector: secEquip.name, amount: 120, description: 'ECG machine calibration & service' }),
    ]);

    console.log('Seeding Payment Gateways, Message Templates & Settings...');
    await Promise.all([
      PaymentGateway.create({ name: 'Stripe', status: 'disabled' }),
      PaymentGateway.create({ name: 'PayPal', status: 'disabled' }),
      PaymentGateway.create({ name: 'Paystack', status: 'disabled' }),
      MessageTemplate.create({
        name: 'OPD Appointment Confirmation',
        channel: 'sms',
        description: 'Dear {patient_name}, your OPD appointment with {doctor_name} is confirmed for {date}. Hospital Helpline: {phone}.',
      }),
      MessageTemplate.create({
        name: 'Lab Report Ready',
        channel: 'sms',
        description: 'Dear {patient_name}, your laboratory results are ready at {hospital_name}.',
      }),
      SmsLog.create({
        recipient_role: 'patient',
        recipient_name: patient1.name,
        recipient_phone: patient1.phone,
        channel: 'sms',
        template_name: 'OPD Appointment Confirmation',
        message: 'Dear John Doe, your OPD appointment with Dr. Alan Parker is confirmed.',
        status: 'sent',
        sent_by: adminUser._id,
      }),
      AuditLog.create({
        user: adminUser._id,
        user_name: 'System Admin',
        role: 'admin',
        action: 'system_demo_seed',
        module: 'system',
        entity_type: 'System',
        details: 'Initial demo hospital dataset seeded',
      }),
    ]);

    console.log('Seeding System Settings...');
    await Setting.create({
      hospital_name: 'ICTHospital Management System',
      address: '123 Medical Center Boulevard, Tech City',
      phone: '+1 (555) 019-2834',
      email: 'info@icthospital.com',
      currency: 'USD ($)',
      sms_gateway: 'ICTCore',
      telemedicine_base_url: 'https://meet.jit.si',
      telemedicine_room_prefix: 'icthospital',
      appointment_reminder_enabled: true,
      appointment_reminder_days: 1,
      payment_reminder_enabled: false,
      timezone: 'UTC',
    });

    console.log('===========================================================');
    console.log('  ICTHospital MERN Demo Data Successfully Seeded!');
    console.log('===========================================================');
    console.log('  Logins (Shared Password: password123)');
    console.log('  - Admin:         admin / password123');
    console.log('  - Doctor:        doctor / password123');
    console.log('  - Nurse:         nurse / password123');
    console.log('  - Receptionist:  receptionist / password123');
    console.log('  - Accountant:    accountant / password123');
    console.log('  - Pharmacist:    pharmacist / password123');
    console.log('  - Laboratorist:  laboratorist / password123');
    console.log('===========================================================');

    if (exitOnDone) {
      process.exit(0);
    }
  } catch (error) {
    console.error('Seeding failed:', error);
    if (exitOnDone) {
      process.exit(1);
    }
    throw error;
  }
};

let seedLock = null;
const ensureDatabaseSeeded = async () => {
  if (seedLock) return seedLock;
  seedLock = (async () => {
    try {
      const existingUsers = await User.countDocuments();
      if (existingUsers > 0) return { seeded: false, reason: 'already_populated' };
      if (!String(process.env.ENCRYPTION_KEY || '').trim()) {
        console.warn('[Bootstrap] Skipping auto-seed: ENCRYPTION_KEY env variable is not set yet.');
        return { seeded: false, reason: 'missing_encryption_key' };
      }
      await seedDemoData({ manageConnection: false, exitOnDone: false });
      console.warn('[Bootstrap] Demo accounts seeded on empty database. Change default passwords after login!');
      return { seeded: true };
    } catch (err) {
      console.error('[Bootstrap] Auto-seed check failed:', err.message);
      return { seeded: false, error: err.message };
    }
  })();
  return seedLock;
};

if (require.main === module) {
  seedDemoData({ manageConnection: true, exitOnDone: true });
}

module.exports = { seedDemoData, ensureDatabaseSeeded };


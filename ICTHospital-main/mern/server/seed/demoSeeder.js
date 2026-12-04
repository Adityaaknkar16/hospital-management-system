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
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

const seedDemoData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/icthospital');
    console.log('Connected to MongoDB. Clearing existing demo collections...');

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
    ]);

    console.log('Seeding Role Permissions...');
    for (const [role, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      await RolePermission.create({ role, permissions });
    }

    console.log('Seeding Staff User Accounts...');
    // Demo accounts matching Laravel seed
    await Promise.all([
      User.create({ firstname: 'System', lastname: 'Admin', login: 'admin', email: 'admin@icthospital.com', password: 'password123', group: 'admin' }),
      User.create({ firstname: 'Sarah', lastname: 'Smith', login: 'doctor', email: 'doctor@icthospital.com', password: 'password123', group: 'doctor' }),
      User.create({ firstname: 'Emily', lastname: 'Davis', login: 'nurse', email: 'nurse@icthospital.com', password: 'password123', group: 'nurse' }),
      User.create({ firstname: 'Robert', lastname: 'Taylor', login: 'receptionist', email: 'reception@icthospital.com', password: 'password123', group: 'receptionist' }),
      User.create({ firstname: 'David', lastname: 'Wilson', login: 'accountant', email: 'accounts@icthospital.com', password: 'password123', group: 'accountant' }),
      User.create({ firstname: 'Lisa', lastname: 'Brown', login: 'pharmacist', email: 'pharmacy@icthospital.com', password: 'password123', group: 'pharmacist' }),
      User.create({ firstname: 'James', lastname: 'Miller', login: 'laboratorist', email: 'lab@icthospital.com', password: 'password123', group: 'laboratorist' }),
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
        weekly_slots: [
          { day: 'Monday', start_time: '09:00', end_time: '13:00' },
          { day: 'Wednesday', start_time: '09:00', end_time: '13:00' },
          { day: 'Friday', start_time: '09:00', end_time: '13:00' },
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
        weekly_slots: [
          { day: 'Monday', start_time: '10:00', end_time: '16:00' },
          { day: 'Tuesday', start_time: '10:00', end_time: '16:00' },
          { day: 'Thursday', start_time: '10:00', end_time: '16:00' },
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
        patient_type: 'General',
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
        patient_type: 'General',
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
        patient_type: 'Panel Company',
      }),
    ]);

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

    // Active admission for bed1
    await Admission.create({
      patient: patient3._id,
      patient_name: patient3.name,
      bed: bed1._id,
      bed_number: bed1.number,
      category: bed1.category,
      attending_doctor: drParker._id,
      a_time: new Date(Date.now() - 48 * 3600 * 1000), // 2 days ago
      admission_notes: 'Admitted with severe acute respiratory distress',
      status: 'admitted',
    });

    console.log('Seeding Medicines & Inventory...');
    const [antibiotics, analgesics, gastro] = await Promise.all([
      MedicineCategory.create({ category: 'Antibiotics' }),
      MedicineCategory.create({ category: 'Analgesics / NSAIDs' }),
      MedicineCategory.create({ category: 'Gastrointestinal' }),
    ]);

    const [amox, para, omep] = await Promise.all([
      Medicine.create({
        name: 'Amoxicillin 500mg',
        category: antibiotics.category,
        category_id: antibiotics._id,
        price: 4.5,
        s_price: 8.0,
        quantity: 180,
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
        generic: 'Omeprazole',
        company: 'AstraZeneca',
        e_date: '2027-10-15',
      }),
    ]);

    console.log('Seeding Billable Services...');
    const [srvConsult, srvCbc, srvXray] = await Promise.all([
      ServiceCategory.create({ category: 'OPD Specialist Consultation', c_price: 50, d_commission: 60, h_commission: 40 }),
      ServiceCategory.create({ category: 'Complete Blood Count (CBC)', c_price: 25, d_commission: 10, h_commission: 90 }),
      ServiceCategory.create({ category: 'Digital Chest X-Ray (PA View)', c_price: 40, d_commission: 20, h_commission: 80 }),
    ]);

    console.log('Seeding Appointments & OPD Queue...');
    const today = new Date().toISOString().split('T')[0];
    await Promise.all([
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
        token_no: 1,
        b_p: '120/80',
        pulse: '74 bpm',
        temprature: '98.6 F',
        weight: '72 kg',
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
        remarks: 'Cardiology follow-up',
      }),
    ]);

    console.log('Seeding Prescriptions...');
    await Prescription.create({
      patient: patient1._id,
      patient_name: patient1.name,
      doctor: drParker._id,
      doctor_name: drParker.name,
      date: today,
      symptom: 'Fever, sore throat, mild dry cough for 3 days',
      advice: 'Hydrate well, rest for 48 hours, avoid cold beverages',
      items: [
        { medicine: amox._id, medicine_name: amox.name, dosage: '500mg', frequency: '1-0-1', days: 5, instructions: 'After food' },
        { medicine: para._id, medicine_name: para.name, dosage: '500mg', frequency: '1-1-1', days: 3, instructions: 'SOS for fever' },
      ],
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

    console.log('Seeding Invoices & Payments...');
    const invoice1 = await Invoice.create({
      patient: patient1._id,
      patient_name: patient1.name,
      doctor: drParker._id,
      doctor_name: drParker.name,
      date: today,
      items: [
        { service: srvConsult._id, service_name: srvConsult.category, quantity: 1, unit_price: 50, total_price: 50 },
        { service: srvCbc._id, service_name: srvCbc.category, quantity: 1, unit_price: 25, total_price: 25 },
      ],
      amount: 75,
      discount: 5,
      vat: 0,
      gross_total: 70,
      payments: [
        { amount: 50, date: today, payment_mode: 'Cash', received_by: 'Cashier' },
      ],
      remarks: 'Part payment received at front desk',
    });

    console.log('Seeding Accounting Sectors, Income & Expenses...');
    const [secConsult, secEquip] = await Promise.all([
      Sector.create({ name: 'Consultation Fees', type: 'Income' }),
      Sector.create({ name: 'Medical Equipment & Maintenance', type: 'Expense' }),
    ]);

    await Promise.all([
      Income.create({ sector: secConsult.name, amount: 250, description: 'Morning OPD collection' }),
      Expense.create({ sector: secEquip.name, amount: 120, description: 'ECG machine calibration & service' }),
    ]);

    console.log('Seeding System Settings...');
    await Setting.create({
      hospital_name: 'ICTHospital Management System',
      address: '123 Medical Center Boulevard, Tech City',
      phone: '+1 (555) 019-2834',
      email: 'info@icthospital.com',
      currency: 'USD ($)',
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

    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
};

seedDemoData();


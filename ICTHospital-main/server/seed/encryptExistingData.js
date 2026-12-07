require('dotenv').config();
const mongoose = require('mongoose');
const Patient = require('../models/Patient');
const PaymentGateway = require('../models/PaymentGateway');
const PushSubscription = require('../models/PushSubscription');
const MedicalHistory = require('../models/MedicalHistory');
const Consultation = require('../models/Consultation');
const LabOrder = require('../models/LabOrder');
const Prescription = require('../models/Prescription');
const Radiology = require('../models/Radiology');

const MODELS = [
  { name: 'Patient', model: Patient },
  { name: 'PaymentGateway', model: PaymentGateway },
  { name: 'PushSubscription', model: PushSubscription },
  { name: 'MedicalHistory', model: MedicalHistory },
  { name: 'Consultation', model: Consultation },
  { name: 'LabOrder', model: LabOrder },
  { name: 'Prescription', model: Prescription },
  { name: 'Radiology', model: Radiology },
];

const migrateExistingRecords = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/icthospital');
    console.log('Connected to MongoDB. Encrypting sensitive fields across collections...');

    let totalUpdated = 0;
    for (const { name, model } of MODELS) {
      const docs = await model.find();
      let count = 0;
      for (const doc of docs) {
        doc.markModified('updatedAt');
        await doc.save();
        count += 1;
      }
      totalUpdated += count;
      console.log(`- ${name}: verified/encrypted ${count} document(s)`);
    }

    console.log(`Completed encryption sweep across ${totalUpdated} document(s).`);
    process.exit(0);
  } catch (err) {
    console.error('Encryption migration failed:', err.message);
    process.exit(1);
  }
};

migrateExistingRecords();

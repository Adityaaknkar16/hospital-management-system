const Patient = require('../models/Patient');
const PatientType = require('../models/PatientType');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Invoice = require('../models/Invoice');
const Admission = require('../models/Admission');
const Prescription = require('../models/Prescription');
const LabOrder = require('../models/LabOrder');
const Radiology = require('../models/Radiology');
const Consultation = require('../models/Consultation');
const MedicalHistory = require('../models/MedicalHistory');

const formatCnic = (raw) => {
  const value = String(raw || '').trim();
  if (!value) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 13) return null;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
};

exports.getPatients = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 25;
    const term = (req.query.q || '').trim();

    const query = {};
    if (term) {
      const regex = new RegExp(term, 'i');
      query.$or = [
        { name: regex },
        { patient_id: regex },
        { cnic: regex },
        { phone: regex },
        { email: regex },
        { old_mrn: regex },
      ];
    }

    const total = await Patient.countDocuments(query);
    const patients = await Patient.find(query)
      .populate('doctor', 'name department')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: patients,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id)
      .populate('doctor', 'name department phone')
      .populate('patient_type_id', 'name kind company');
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    const [appointments, invoices, admissions, prescriptions, labOrders, radiologyOrders, consultations, history] = await Promise.all([
      Appointment.find({ patient: patient._id }).populate('doctor', 'name').sort({ date: -1 }).limit(15),
      Invoice.find({ patient: patient._id }).sort({ createdAt: -1 }),
      Admission.find({ patient: patient._id }).populate('bed', 'number category').sort({ a_time: -1 }),
      Prescription.find({ patient: patient._id }).sort({ date: -1 }),
      LabOrder.find({ patient: patient._id }).sort({ date: -1 }),
      Radiology.find({ patient: patient._id }).sort({ createdAt: -1 }),
      Consultation.find({ patient: patient._id }).sort({ date: -1 }),
      MedicalHistory.find({ patient: patient._id }).sort({ date: -1 }),
    ]);

    const billed = Math.round(invoices.reduce((sum, inv) => sum + (Number(inv.gross_total) || 0), 0) * 100) / 100;
    const paid = Math.round(invoices.reduce((sum, inv) => sum + (Number(inv.amount_paid) || 0), 0) * 100) / 100;

    res.json({
      success: true,
      data: {
        patient,
        billing: {
          billed,
          paid,
          outstanding: Math.max(0, Math.round((billed - paid) * 100) / 100),
        },
        records: {
          appointments,
          invoices,
          admissions,
          prescriptions,
          labOrders,
          radiologyOrders,
          consultations,
          history,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createPatient = async (req, res) => {
  try {
    const data = { ...req.body };
    const allowSamePhone = Boolean(data.allow_same_phone);
    delete data.allow_same_phone;

    if (!data.name || !String(data.name).trim()) {
      return res.status(400).json({ success: false, message: 'Patient name is required' });
    }

    if (data.cnic) {
      const normalizedCnic = formatCnic(data.cnic);
      if (!normalizedCnic) {
        return res.status(400).json({ success: false, message: 'A CNIC is 13 digits, written 12345-1234567-1.' });
      }
      data.cnic = normalizedCnic;
      const sameCnic = await Patient.findOne({ cnic: normalizedCnic });
      if (sameCnic) {
        return res.status(409).json({
          success: false,
          message: `This CNIC is already registered to ${sameCnic.name} (MR ${sameCnic.patient_id}).`,
        });
      }
    }

    if (data.phone && String(data.phone).trim() && !allowSamePhone) {
      const samePhone = await Patient.findOne({ phone: String(data.phone).trim() });
      if (samePhone) {
        return res.status(409).json({
          success: false,
          duplicatePhone: true,
          message: `${samePhone.name} (MR ${samePhone.patient_id}) already has this phone number. Enable "Allow shared phone" to register anyway.`,
        });
      }
    }

    if (data.patient_type_id) {
      const pt = await PatientType.findById(data.patient_type_id);
      if (pt) data.patient_type = pt.name;
    } else if (data.patient_type) {
      const pt = await PatientType.findOne({ name: data.patient_type });
      if (pt) data.patient_type_id = pt._id;
    }

    if (data.doctor) {
      const doc = await Doctor.findById(data.doctor);
      if (doc) data.doctor_name = doc.name;
    } else {
      data.doctor = null;
    }

    const patient = await Patient.create(data);
    res.status(201).json({ success: true, message: 'Patient registered successfully', data: patient });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    const data = { ...req.body };
    const allowSamePhone = Boolean(data.allow_same_phone);
    delete data.allow_same_phone;

    if (data.cnic !== undefined && String(data.cnic).trim()) {
      const normalizedCnic = formatCnic(data.cnic);
      if (!normalizedCnic) {
        return res.status(400).json({ success: false, message: 'A CNIC is 13 digits, written 12345-1234567-1.' });
      }
      data.cnic = normalizedCnic;
      const sameCnic = await Patient.findOne({ cnic: normalizedCnic, _id: { $ne: patient._id } });
      if (sameCnic) {
        return res.status(409).json({
          success: false,
          message: `This CNIC is already registered to ${sameCnic.name} (MR ${sameCnic.patient_id}).`,
        });
      }
    }

    if (data.phone && String(data.phone).trim() && !allowSamePhone) {
      const samePhone = await Patient.findOne({ phone: String(data.phone).trim(), _id: { $ne: patient._id } });
      if (samePhone) {
        return res.status(409).json({
          success: false,
          duplicatePhone: true,
          message: `${samePhone.name} (MR ${samePhone.patient_id}) already has this phone number. Enable "Allow shared phone" to save anyway.`,
        });
      }
    }

    if (data.patient_type_id) {
      const pt = await PatientType.findById(data.patient_type_id);
      if (pt) data.patient_type = pt.name;
    }

    if (data.doctor && data.doctor !== String(patient.doctor)) {
      const doc = await Doctor.findById(data.doctor);
      if (doc) data.doctor_name = doc.name;
    } else if (data.doctor === '') {
      data.doctor = null;
      data.doctor_name = '';
    }

    Object.assign(patient, data);
    await patient.save();

    res.json({ success: true, message: 'Patient updated successfully', data: patient });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
    res.json({ success: true, message: 'Patient record deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPatientCard = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id).populate('patient_type_id', 'name kind');
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    res.json({
      success: true,
      data: {
        patient_id: patient.patient_id,
        name: patient.name,
        father_name: patient.father_name,
        age: patient.age,
        sex: patient.sex,
        bloodgroup: patient.bloodgroup,
        phone: patient.phone,
        cnic: patient.cnic,
        mlc: patient.mlc,
        patient_type: patient.patient_type,
        img_url: patient.img_url,
        registration_date: patient.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMedicalHistory = async (req, res) => {
  try {
    const history = await MedicalHistory.find({ patient: req.params.id }).sort({ date: -1 });
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addMedicalHistory = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    const entry = await MedicalHistory.create({
      patient: patient._id,
      patient_name: patient.name,
      title: req.body.title,
      description: req.body.description || '',
      category: req.body.category || 'Other',
      date: req.body.date || new Date().toISOString().split('T')[0],
      img_url: req.body.img_url || '',
    });

    res.status(201).json({ success: true, message: 'Medical history recorded', data: entry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

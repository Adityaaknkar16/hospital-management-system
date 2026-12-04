const Bed = require('../models/Bed');
const BedCategory = require('../models/BedCategory');
const Admission = require('../models/Admission');
const Patient = require('../models/Patient');
const User = require('../models/User');
const { notifyUser } = require('../config/socket');
const { withTransaction } = require('../utils/transaction');

exports.getBeds = async (req, res) => {
  try {
    const beds = await Bed.find().sort({ number: 1 });
    const activeAdmissions = await Admission.find({ d_time: null });
    const occupiedBedIds = new Set(activeAdmissions.map(a => String(a.bed)));

    const bedList = beds.map(b => ({
      ...b.toObject(),
      status: occupiedBedIds.has(String(b._id)) ? 'occupied' : b.status === 'maintenance' ? 'maintenance' : 'available',
    }));

    res.json({ success: true, count: bedList.length, data: bedList });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createBed = async (req, res) => {
  try {
    const bed = await Bed.create(req.body);
    res.status(201).json({ success: true, message: 'Bed added successfully', data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateBed = async (req, res) => {
  try {
    const bed = await Bed.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
    res.json({ success: true, message: 'Bed updated', data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteBed = async (req, res) => {
  try {
    const active = await Admission.findOne({ bed: req.params.id, d_time: null });
    if (active) {
      return res.status(400).json({ success: false, message: 'Cannot delete bed while currently occupied by a patient' });
    }
    await Bed.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Bed deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await BedCategory.find().sort({ category: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const category = await BedCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Ward/Bed category created', data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const cat = await BedCategory.findById(req.params.id);
    if (!cat) return res.status(404).json({ success: false, message: 'Ward category not found' });

    const inUse = await Bed.exists({ category: cat.category });
    if (inUse) {
      return res.status(400).json({ success: false, message: 'Cannot delete a ward category that still has beds.' });
    }
    await BedCategory.findByIdAndDelete(cat._id);
    res.json({ success: true, message: 'Ward category deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAdmissions = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status === 'active') filter.d_time = null;
    if (status === 'discharged') filter.d_time = { $ne: null };

    const admissions = await Admission.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('bed', 'bed_id number category')
      .populate('attending_doctor', 'name department')
      .sort({ a_time: -1 });

    res.json({ success: true, count: admissions.length, data: admissions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.admitPatient = async (req, res) => {
  try {
    const { patient, bed, attending_doctor, admission_notes } = req.body;

    const admission = await withTransaction(async (session) => {
      const occupied = await Admission.findOne({ bed, d_time: null }).session(session || null);
      if (occupied) {
        const err = new Error('This bed is currently occupied by another patient');
        err.statusCode = 409;
        throw err;
      }

      const [patientDoc, bedDoc] = await Promise.all([
        Patient.findById(patient).session(session || null),
        Bed.findById(bed).session(session || null),
      ]);

      if (!patientDoc || !bedDoc) {
        const err = new Error('Patient or Bed not found');
        err.statusCode = 404;
        throw err;
      }

      const [created] = await Admission.create(
        [
          {
            patient,
            patient_name: patientDoc.name,
            bed,
            bed_number: bedDoc.number,
            category: bedDoc.category,
            attending_doctor: attending_doctor || null,
            a_time: new Date(),
            admission_notes: admission_notes || '',
            status: 'admitted',
          },
        ],
        session ? { session } : undefined
      );

      bedDoc.status = 'occupied';
      bedDoc.last_a_time = new Date();
      await bedDoc.save(session ? { session } : undefined);
      return created;
    });

    const patientUser = await User.findOne({ patient_id: admission.patient });
    if (patientUser) {
      await notifyUser({
        userId: patientUser._id,
        title: `Bed Assigned: #${admission.bed_number}`,
        message: `You have been assigned to ${admission.category}, Bed #${admission.bed_number}.`,
        type: 'admission',
        link: '/portal/bookings',
      });
    }

    res.status(201).json({ success: true, message: 'Patient admitted successfully', data: admission });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.dischargePatient = async (req, res) => {
  try {
    const admission = await withTransaction(async (session) => {
      const adm = await Admission.findById(req.params.id).session(session || null);
      if (!adm || adm.d_time !== null) {
        const err = new Error('Admission not found or already discharged');
        err.statusCode = 400;
        throw err;
      }

      adm.d_time = new Date();
      adm.status = 'discharged';
      adm.discharge_summary = req.body.discharge_summary || 'Discharged in stable condition';
      await adm.save(session ? { session } : undefined);

      const bed = await Bed.findById(adm.bed).session(session || null);
      if (bed) {
        bed.status = 'available';
        bed.last_d_time = new Date();
        await bed.save(session ? { session } : undefined);
      }

      return adm;
    });

    const patientUser = await User.findOne({ patient_id: admission.patient });
    if (patientUser) {
      await notifyUser({
        userId: patientUser._id,
        title: 'Discharge Ready',
        message: `Your inpatient discharge for Bed #${admission.bed_number} is complete and your summary is ready.`,
        type: 'admission',
        link: '/portal',
      });
    }

    res.json({ success: true, message: 'Patient discharged successfully', data: admission });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};


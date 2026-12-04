const Bed = require('../models/Bed');
const BedCategory = require('../models/BedCategory');
const Admission = require('../models/Admission');
const Patient = require('../models/Patient');

// @desc    Get all beds with live occupancy status
// @route   GET /api/beds
exports.getBeds = async (req, res) => {
  try {
    const beds = await Bed.find().sort({ number: 1 });
    // Check active admissions to ensure live real-time status consistency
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

// @desc    Create new bed
// @route   POST /api/beds
exports.createBed = async (req, res) => {
  try {
    const bed = await Bed.create(req.body);
    res.status(201).json({ success: true, message: 'Bed added successfully', data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update bed
// @route   PUT /api/beds/:id
exports.updateBed = async (req, res) => {
  try {
    const bed = await Bed.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
    res.json({ success: true, message: 'Bed updated', data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete bed
// @route   DELETE /api/beds/:id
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

// @desc    Get bed categories
// @route   GET /api/beds/categories
exports.getCategories = async (req, res) => {
  try {
    const categories = await BedCategory.find().sort({ category: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create bed category
// @route   POST /api/beds/categories
exports.createCategory = async (req, res) => {
  try {
    const category = await BedCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Ward/Bed category created', data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    List admissions (active or history)
// @route   GET /api/admissions
exports.getAdmissions = async (req, res) => {
  try {
    const { status } = req.query; // 'active' or 'discharged'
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

// @desc    Admit patient to a bed
// @route   POST /api/admissions
exports.admitPatient = async (req, res) => {
  try {
    const { patient, bed, attending_doctor, admission_notes } = req.body;

    // Check if bed is already occupied
    const occupied = await Admission.findOne({ bed, d_time: null });
    if (occupied) {
      return res.status(409).json({ success: false, message: 'This bed is currently occupied by another patient' });
    }

    const [patientDoc, bedDoc] = await Promise.all([
      Patient.findById(patient),
      Bed.findById(bed),
    ]);

    if (!patientDoc || !bedDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Bed not found' });
    }

    const admission = await Admission.create({
      patient,
      patient_name: patientDoc.name,
      bed,
      bed_number: bedDoc.number,
      category: bedDoc.category,
      attending_doctor: attending_doctor || null,
      a_time: new Date(),
      admission_notes: admission_notes || '',
      status: 'admitted',
    });

    bedDoc.status = 'occupied';
    bedDoc.last_a_time = new Date();
    await bedDoc.save();

    res.status(201).json({ success: true, message: 'Patient admitted successfully', data: admission });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Discharge patient
// @route   POST /api/admissions/:id/discharge
exports.dischargePatient = async (req, res) => {
  try {
    const admission = await Admission.findById(req.params.id);
    if (!admission || admission.d_time !== null) {
      return res.status(400).json({ success: false, message: 'Admission not found or already discharged' });
    }

    admission.d_time = new Date();
    admission.status = 'discharged';
    admission.discharge_summary = req.body.discharge_summary || 'Discharged in stable condition';
    await admission.save();

    const bed = await Bed.findById(admission.bed);
    if (bed) {
      bed.status = 'available';
      bed.last_d_time = new Date();
      await bed.save();
    }

    res.json({ success: true, message: 'Patient discharged successfully', data: admission });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


const Doctor = require('../models/Doctor');
const Department = require('../models/Department');

exports.getDoctors = async (req, res) => {
  try {
    const { department, active } = req.query;
    const filter = {};
    if (department) filter.department = department;
    if (active !== undefined) filter.active = active === 'true';

    const doctors = await Doctor.find(filter)
      .populate('share_policy', 'name')
      .sort({ name: 1 });
    res.json({ success: true, count: doctors.length, data: doctors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDoctorById = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.create(req.body);
    res.status(201).json({ success: true, message: 'Doctor registered successfully', data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, message: 'Doctor updated successfully', data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findByIdAndDelete(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, message: 'Doctor removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDepartments = async (req, res) => {
  try {
    const departments = await Department.find().sort({ name: 1 });
    res.json({ success: true, data: departments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const department = await Department.create(req.body);
    res.status(201).json({ success: true, message: 'Department created', data: department });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSchedule = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    if (req.body.weekly_slots) doctor.weekly_slots = req.body.weekly_slots;
    if (req.body.blocked_dates) doctor.blocked_dates = req.body.blocked_dates;
    if (req.body.avg_consultation_mins !== undefined) {
      doctor.avg_consultation_mins = Number(req.body.avg_consultation_mins) || 15;
    }

    await doctor.save();
    res.json({ success: true, message: 'Schedule updated successfully', data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addBlockedDate = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    const { date, start_time = '', end_time = '', reason = '' } = req.body;
    if (!date) return res.status(400).json({ success: false, message: 'Date is required' });

    doctor.blocked_dates.push({ date, start_time, end_time, reason });
    await doctor.save();
    res.status(201).json({ success: true, message: 'Time blocked on doctor calendar', data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.removeBlockedDate = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    doctor.blocked_dates = doctor.blocked_dates.filter(
      (b) => String(b._id) !== String(req.params.blockId)
    );
    await doctor.save();
    res.json({ success: true, message: 'Block removed', data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


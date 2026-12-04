const MedicalHistory = require('../models/MedicalHistory');
const Patient = require('../models/Patient');

exports.getHistoryEntries = async (req, res) => {
  try {
    const { patient = '', q = '' } = req.query;
    const filter = {};
    if (patient) filter.patient = patient;
    if (q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { patient_name: regex }, { category: regex }];
    }

    const entries = await MedicalHistory.find(filter)
      .populate('patient', 'name patient_id phone')
      .sort({ date: -1, createdAt: -1 })
      .limit(200);

    res.json({ success: true, count: entries.length, data: entries });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createHistoryEntry = async (req, res) => {
  try {
    const { patient, title, description = '', category = 'Other', date, img_url = '' } = req.body;
    const patientDoc = await Patient.findById(patient);
    if (!patientDoc) return res.status(404).json({ success: false, message: 'Patient not found' });

    const entry = await MedicalHistory.create({
      patient: patientDoc._id,
      patient_name: patientDoc.name,
      title,
      description,
      category,
      date: date || new Date().toISOString().split('T')[0],
      img_url,
    });

    res.status(201).json({ success: true, message: `Added "${entry.title}" to medical history`, data: entry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateHistoryEntry = async (req, res) => {
  try {
    const entry = await MedicalHistory.findById(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: 'History entry not found' });

    if (req.body.patient && String(req.body.patient) !== String(entry.patient)) {
      const p = await Patient.findById(req.body.patient);
      if (p) {
        entry.patient = p._id;
        entry.patient_name = p.name;
      }
    }
    entry.title = req.body.title ?? entry.title;
    entry.description = req.body.description ?? entry.description;
    entry.category = req.body.category ?? entry.category;
    entry.date = req.body.date ?? entry.date;
    if (req.body.img_url !== undefined) entry.img_url = req.body.img_url;
    await entry.save();

    res.json({ success: true, message: 'History entry updated', data: entry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteHistoryEntry = async (req, res) => {
  try {
    const entry = await MedicalHistory.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: 'History entry not found' });
    res.json({ success: true, message: `Removed "${entry.title}"` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


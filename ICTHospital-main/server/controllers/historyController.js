const MedicalHistory = require('../models/MedicalHistory');
const Patient = require('../models/Patient');
const { blindIndex, escapeRegex } = require('../utils/encryption');

exports.getHistoryEntries = async (req, res) => {
  try {
    const { patient = '', q = '' } = req.query;
    const baseFilter = {};
    if (patient) baseFilter.patient = patient;

    const term = String(q || '').trim();
    if (!term) {
      const entries = await MedicalHistory.find(baseFilter)
        .populate('patient', 'name patient_id phone')
        .sort({ date: -1, createdAt: -1 })
        .limit(200);
      return res.json({ success: true, count: entries.length, data: entries });
    }

    const lowerTerm = term.toLowerCase();
    const safeRegex = new RegExp(escapeRegex(term), 'i');
    const titleHash = blindIndex(term, 'history.title', 'default');

    // Fetch exact blind-index / metadata hits OR recent entries when scoped to search decrypted clinical text
    const queryFilter = patient
      ? baseFilter
      : {
          ...baseFilter,
          $or: [
            { title_hash: titleHash },
            { patient_name: safeRegex },
            { category: safeRegex },
            { title: safeRegex },
            { description: safeRegex },
          ],
        };

    let entries = await MedicalHistory.find(queryFilter)
      .populate('patient', 'name patient_id phone')
      .sort({ date: -1, createdAt: -1 })
      .limit(250);

    // If unscoped search returned fewer matches than limit due to encrypted title/description, also scan recent decrypted entries
    if (!patient && entries.length === 0) {
      const recent = await MedicalHistory.find(baseFilter)
        .populate('patient', 'name patient_id phone')
        .sort({ date: -1, createdAt: -1 })
        .limit(250);
      entries = recent;
    }

    const filtered = entries
      .filter(
        (e) =>
          String(e.title || '').toLowerCase().includes(lowerTerm) ||
          String(e.description || '').toLowerCase().includes(lowerTerm) ||
          String(e.patient_name || '').toLowerCase().includes(lowerTerm) ||
          String(e.category || '').toLowerCase().includes(lowerTerm)
      )
      .slice(0, 200);

    res.json({ success: true, count: filtered.length, data: filtered });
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


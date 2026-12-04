const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');

exports.globalSearch = async (req, res) => {
  try {
    const term = String(req.query.q || '').trim();
    if (term.length < 2) {
      return res.json({
        success: true,
        term,
        patients: [],
        doctors: [],
        count: 0,
        message: 'Enter at least two characters.',
      });
    }

    const regex = new RegExp(term, 'i');
    const [patients, doctors] = await Promise.all([
      Patient.find({
        $or: [
          { name: regex },
          { patient_id: regex },
          { phone: regex },
          { email: regex },
          { cnic: regex },
          { address: regex },
          { bloodgroup: regex },
        ],
      })
        .select('name patient_id phone sex age bloodgroup patient_type')
        .limit(25)
        .lean(),
      Doctor.find({
        $or: [
          { name: regex },
          { phone: regex },
          { email: regex },
          { department: regex },
          { profile: regex },
        ],
      })
        .select('name phone email department room_number visit_fee')
        .limit(25)
        .lean(),
    ]);

    res.json({
      success: true,
      term,
      patients,
      doctors,
      count: patients.length + doctors.length,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


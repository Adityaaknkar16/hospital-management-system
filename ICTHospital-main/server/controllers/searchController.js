const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const RolePermission = require('../models/RolePermission');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');
const { escapeRegex } = require('../utils/encryption');
const { buildPatientSearchFilter } = require('../utils/patientSearch');

const getUserPermissions = async (user) => {
  if (!user) return [];
  if (user.group === 'admin') return ['*'];
  const roleDoc = await RolePermission.findOne({ role: user.group }).lean();
  return roleDoc && roleDoc.permissions ? roleDoc.permissions : (DEFAULT_ROLE_PERMISSIONS[user.group] || []);
};

exports.globalSearch = async (req, res) => {
  try {
    if (req.user?.group === 'patient') {
      return res.status(403).json({ success: false, message: 'Forbidden: Patient accounts cannot search hospital records.' });
    }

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

    const perms = await getUserPermissions(req.user);
    const canViewPatients = perms.includes('*') || perms.includes('patient_view');
    const canViewDoctors = perms.includes('*') || perms.includes('doctor_view');

    const regex = new RegExp(escapeRegex(term), 'i');
    const [patients, doctors] = await Promise.all([
      canViewPatients
        ? Patient.find(buildPatientSearchFilter(term, ['bloodgroup']))
            .select('name patient_id phone sex age bloodgroup patient_type')
            .limit(25)
            .lean()
        : Promise.resolve([]),
      canViewDoctors
        ? Doctor.find({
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
            .lean()
        : Promise.resolve([]),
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


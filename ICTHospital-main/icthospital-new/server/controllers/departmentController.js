const Department = require('../models/Department');
const Doctor = require('../models/Doctor');
const { withTransaction } = require('../utils/transaction');

exports.getDepartments = async (req, res) => {
  try {
    const [departments, doctors] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      Doctor.find().select('department').lean(),
    ]);

    const usage = {};
    const deptNames = new Set(departments.map((d) => d.name));
    const unlistedSet = new Set();

    for (const doc of doctors) {
      if (!doc.department) continue;
      usage[doc.department] = (usage[doc.department] || 0) + 1;
      if (!deptNames.has(doc.department)) {
        unlistedSet.add(doc.department);
      }
    }

    res.json({
      success: true,
      data: departments,
      usage,
      unlisted: [...unlistedSet].sort(),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'Department name is required' });

    const exists = await Department.findOne({ name });
    if (exists) return res.status(409).json({ success: false, message: 'That department is already on the list.' });

    const dept = await Department.create({ name, description: req.body.description || '' });
    res.status(201).json({ success: true, message: `${dept.name} added`, data: dept });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });

    const newName = String(req.body.name || '').trim();
    if (!newName) return res.status(400).json({ success: false, message: 'Department name is required' });

    const clash = await Department.findOne({ name: newName, _id: { $ne: dept._id } });
    if (clash) return res.status(409).json({ success: false, message: 'That department name already exists.' });

    const oldName = dept.name;
    let moved = 0;

    await withTransaction(async (session) => {
      dept.name = newName;
      dept.description = req.body.description ?? dept.description;
      await dept.save(session ? { session } : undefined);

      if (oldName !== newName) {
        const resUpdate = await Doctor.updateMany(
          { department: oldName },
          { $set: { department: newName } },
          session ? { session } : undefined
        );
        moved = resUpdate.modifiedCount || 0;
      }
    });

    res.json({
      success: true,
      message: `${dept.name} updated.${moved > 0 ? ` ${moved} doctor record(s) moved with it.` : ''}`,
      data: dept,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });

    const count = await Doctor.countDocuments({ department: dept.name });
    if (count > 0) {
      return res.status(400).json({
        success: false,
        message: `${dept.name} has ${count} doctor(s) in it. Move them first, or rename it instead.`,
      });
    }

    await Department.findByIdAndDelete(dept._id);
    res.json({ success: true, message: `${dept.name} removed` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.adoptDepartments = async (req, res) => {
  try {
    const [existing, doctors] = await Promise.all([
      Department.find().select('name').lean(),
      Doctor.find().select('department').lean(),
    ]);

    const existingSet = new Set(existing.map((d) => d.name));
    const missing = [...new Set(doctors.map((d) => d.department).filter((d) => d && !existingSet.has(d)))];

    for (const name of missing) {
      await Department.create({ name, description: '' });
    }

    res.json({
      success: true,
      message:
        missing.length === 0
          ? 'Nothing to adopt, every department in use is already on the list.'
          : `Added ${missing.length} department(s) already in use by doctors.`,
      adopted: missing,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


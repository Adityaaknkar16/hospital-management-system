const Staff = require('../models/Staff');
const User = require('../models/User');
const RolePermission = require('../models/RolePermission');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

const STAFF_META = {
  nurse: { group: 'nurse', label: 'Nurses', singular: 'nurse', permPrefix: 'nurse' },
  pharmacist: { group: 'pharmacist', label: 'Pharmacists', singular: 'pharmacist', permPrefix: 'staff' },
  laboratorist: { group: 'laboratorist', label: 'Laboratory Staff', singular: 'laboratory technician', permPrefix: 'staff' },
  receptionist: { group: 'receptionist', label: 'Receptionists', singular: 'receptionist', permPrefix: 'staff' },
  accountant: { group: 'accountant', label: 'Accountants', singular: 'accountant', permPrefix: 'staff' },
};

const guardStaff = async (req, res, action) => {
  const type = req.params.type;
  const meta = STAFF_META[type];
  if (!meta) {
    res.status(404).json({ success: false, message: `Unknown staff type: ${type}` });
    return null;
  }

  if (req.user.group !== 'admin') {
    const roleDoc = await RolePermission.findOne({ role: req.user.group }).lean();
    const perms = roleDoc?.permissions?.length ? roleDoc.permissions : (DEFAULT_ROLE_PERMISSIONS[req.user.group] || []);
    const reqPerm = `${meta.permPrefix}_${action}`;
    if (!perms.includes(reqPerm)) {
      res.status(403).json({ success: false, message: `Forbidden: Missing required permission [${reqPerm}]` });
      return null;
    }
  }
  return meta;
};

exports.getStaffMeta = (req, res) => {
  res.json({ success: true, data: STAFF_META });
};

/**
 * Returns active department staff User accounts assignable as the appointed person
 * when referring a patient to Laboratory, Radiology, or Pharmacy.
 */
exports.getDepartmentAssignableStaff = async (req, res) => {
  try {
    const users = await User.find({
      active: true,
      group: { $in: ['laboratorist', 'pharmacist', 'doctor', 'nurse', 'admin'] },
    })
      .select('firstname lastname login group branch_id')
      .sort({ firstname: 1, lastname: 1 })
      .lean();

    const formatUser = (u, departmentLabel) => ({
      _id: u._id,
      name: `${u.firstname || ''} ${u.lastname || ''}`.trim() || u.login,
      login: u.login,
      role: u.group,
      departmentLabel,
    });

    res.json({
      success: true,
      data: {
        laboratory: users
          .filter((u) => ['laboratorist', 'admin'].includes(u.group))
          .map((u) => formatUser(u, 'Laboratory')),
        radiology: users
          .filter((u) => ['laboratorist', 'doctor', 'nurse', 'admin'].includes(u.group))
          .map((u) => formatUser(u, 'Radiology')),
        pharmacy: users
          .filter((u) => ['pharmacist', 'admin'].includes(u.group))
          .map((u) => formatUser(u, 'Pharmacy')),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStaffList = async (req, res) => {
  try {
    const meta = await guardStaff(req, res, 'view');
    if (!meta) return;

    const term = String(req.query.q || '').trim();
    const filter = { staff_type: req.params.type };
    if (term) {
      const regex = new RegExp(term, 'i');
      filter.$or = [{ name: regex }, { phone: regex }, { email: regex }];
    }

    const list = await Staff.find(filter)
      .populate('user_id', 'login email active')
      .sort({ name: 1 });

    res.json({ success: true, meta, count: list.length, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createStaff = async (req, res) => {
  try {
    const meta = await guardStaff(req, res, 'add');
    if (!meta) return;

    const { name, email = '', phone = '', address = '', img_url = '', create_login = false, login = '', password = '' } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }

    if (email) {
      const clash = await Staff.findOne({ staff_type: req.params.type, email: email.trim().toLowerCase() });
      if (clash) {
        return res.status(409).json({ success: false, message: 'Someone on this list already has that email address.' });
      }
    }

    let userId = null;
    if (create_login && login && password && email) {
      const parts = String(name).trim().split(/\s+/);
      const user = await User.create({
        firstname: parts[0] || name,
        lastname: parts.slice(1).join(' '),
        login: login.trim(),
        email: email.trim().toLowerCase(),
        password,
        group: meta.group,
        phone,
      });
      userId = user._id;
    }

    const person = await Staff.create({
      staff_type: req.params.type,
      name: String(name).trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      img_url,
      user_id: userId,
    });

    res.status(201).json({ success: true, message: `${person.name} added`, data: person });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateStaff = async (req, res) => {
  try {
    const meta = await guardStaff(req, res, 'update');
    if (!meta) return;

    const person = await Staff.findOne({ _id: req.params.id, staff_type: req.params.type });
    if (!person) return res.status(404).json({ success: false, message: 'Staff member not found' });

    const { name, email = '', phone = '', address = '', img_url } = req.body;
    if (email) {
      const clash = await Staff.findOne({
        staff_type: req.params.type,
        email: email.trim().toLowerCase(),
        _id: { $ne: person._id },
      });
      if (clash) {
        return res.status(409).json({ success: false, message: 'Someone on this list already has that email address.' });
      }
    }

    person.name = name || person.name;
    person.email = email;
    person.phone = phone;
    person.address = address;
    if (img_url !== undefined) person.img_url = img_url;
    await person.save();

    res.json({ success: true, message: `${person.name} updated`, data: person });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteStaff = async (req, res) => {
  try {
    const meta = await guardStaff(req, res, 'delete');
    if (!meta) return;

    const person = await Staff.findOneAndDelete({ _id: req.params.id, staff_type: req.params.type });
    if (!person) return res.status(404).json({ success: false, message: 'Staff member not found' });

    res.json({ success: true, message: `Removed ${person.name}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


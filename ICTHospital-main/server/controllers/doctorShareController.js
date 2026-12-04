const SharePolicy = require('../models/SharePolicy');
const ShareRule = require('../models/ShareRule');
const DoctorShare = require('../models/DoctorShare');
const Doctor = require('../models/Doctor');
const ServiceCategory = require('../models/ServiceCategory');
const PatientType = require('../models/PatientType');
const { Sector, Expense } = require('../models/Accounting');
const { withTransaction } = require('../utils/transaction');
const { logAuditAction } = require('../middleware/audit');

exports.getPolicies = async (req, res) => {
  try {
    const [policies, rules, doctors, services, types] = await Promise.all([
      SharePolicy.find().sort({ name: 1 }).lean(),
      ShareRule.find()
        .populate('service', 'category department')
        .populate('patient_type', 'name')
        .sort({ _id: 1 })
        .lean(),
      Doctor.find().select('name department share_policy').sort({ name: 1 }).lean(),
      ServiceCategory.find().select('category department').sort({ category: 1 }).lean(),
      PatientType.find().select('name kind').sort({ name: 1 }).lean(),
    ]);

    const rulesByPolicy = new Map();
    for (const r of rules) {
      const k = String(r.share_policy);
      if (!rulesByPolicy.has(k)) rulesByPolicy.set(k, []);
      rulesByPolicy.get(k).push(r);
    }

    const enriched = policies.map((p) => ({
      ...p,
      rules: rulesByPolicy.get(String(p._id)) || [],
      doctors: doctors.filter((d) => String(d.share_policy) === String(p._id)),
    }));

    const departments = [...new Set(services.map((s) => s.department).filter(Boolean))].sort();

    res.json({
      success: true,
      data: {
        policies: enriched,
        doctors,
        services,
        departments,
        patientTypes: types,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createPolicy = async (req, res) => {
  try {
    const { name, notes = '', doctor_percent = 0 } = req.body;
    const policy = await withTransaction(async (session) => {
      const [created] = await SharePolicy.create(
        [{ name, notes, active: true }],
        session ? { session } : undefined
      );
      await ShareRule.create(
        [
          {
            share_policy: created._id,
            doctor_percent: Number(doctor_percent) || 0,
            referral_percent: 0,
          },
        ],
        session ? { session } : undefined
      );
      return created;
    });

    res.status(201).json({ success: true, message: `Policy ${policy.name} added`, data: policy });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePolicy = async (req, res) => {
  try {
    const policy = await SharePolicy.findByIdAndUpdate(
      req.params.id,
      { name: req.body.name, notes: req.body.notes ?? '' },
      { new: true, runValidators: true }
    );
    if (!policy) return res.status(404).json({ success: false, message: 'Policy not found' });
    res.json({ success: true, message: `Saved ${policy.name}`, data: policy });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deletePolicy = async (req, res) => {
  try {
    const policy = await SharePolicy.findById(req.params.id);
    if (!policy) return res.status(404).json({ success: false, message: 'Policy not found' });

    const assigned = await Doctor.countDocuments({ share_policy: policy._id });
    if (assigned > 0) {
      return res.status(400).json({
        success: false,
        message: `Doctors are still assigned to ${policy.name}. Reassign them first.`,
      });
    }

    await ShareRule.deleteMany({ share_policy: policy._id });
    await SharePolicy.findByIdAndDelete(policy._id);
    res.json({ success: true, message: 'Policy deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.storeRule = async (req, res) => {
  try {
    const policy = await SharePolicy.findById(req.params.id);
    if (!policy) return res.status(404).json({ success: false, message: 'Policy not found' });

    const rule = await ShareRule.create({
      share_policy: policy._id,
      service: req.body.service || null,
      department: req.body.department && String(req.body.department).trim() ? String(req.body.department).trim() : null,
      patient_type: req.body.patient_type || null,
      doctor_percent: Number(req.body.doctor_percent) || 0,
      referral_percent: Number(req.body.referral_percent) || 0,
    });

    res.status(201).json({ success: true, message: `Rule added to ${policy.name}`, data: rule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateRule = async (req, res) => {
  try {
    const rule = await ShareRule.findByIdAndUpdate(
      req.params.id,
      {
        service: req.body.service || null,
        department: req.body.department && String(req.body.department).trim() ? String(req.body.department).trim() : null,
        patient_type: req.body.patient_type || null,
        doctor_percent: Number(req.body.doctor_percent) || 0,
        referral_percent: Number(req.body.referral_percent) || 0,
      },
      { new: true }
    );
    if (!rule) return res.status(404).json({ success: false, message: 'Rule not found' });
    res.json({ success: true, message: 'Rule updated (applies to new invoices)', data: rule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteRule = async (req, res) => {
  try {
    const rule = await ShareRule.findByIdAndDelete(req.params.id);
    if (!rule) return res.status(404).json({ success: false, message: 'Rule not found' });
    res.json({ success: true, message: 'Rule removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignDoctors = async (req, res) => {
  try {
    const policy = await SharePolicy.findById(req.params.id);
    if (!policy) return res.status(404).json({ success: false, message: 'Policy not found' });

    const doctorIds = Array.isArray(req.body.doctors) ? req.body.doctors : [];
    await Doctor.updateMany(
      { share_policy: policy._id, _id: { $nin: doctorIds } },
      { $set: { share_policy: null } }
    );
    if (doctorIds.length > 0) {
      await Doctor.updateMany({ _id: { $in: doctorIds } }, { $set: { share_policy: policy._id } });
    }

    res.json({ success: true, message: `${doctorIds.length} doctor(s) assigned to ${policy.name}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReport = async (req, res) => {
  try {
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const today = now.toISOString().split('T')[0];

    const { from = monthStart, to = today, doctor = '', role = '', status = '', paid = '' } = req.query;

    const filter = {};
    if (doctor) filter.doctor = doctor;
    if (role) filter.role = role;
    if (status) filter.status = status;

    const allShares = await DoctorShare.find(filter)
      .populate('invoice')
      .populate('doctor', 'name department')
      .sort({ doctor: 1, createdAt: -1 });

    const filtered = allShares.filter((s) => {
      if (!s.invoice) return false;
      if (from && s.invoice.date < from) return false;
      if (to && s.invoice.date > to) return false;
      const isPaid = s.invoice.balance <= 0.01;
      if (paid === 'paid' && !isPaid) return false;
      if (paid === 'unpaid' && isPaid) return false;
      return true;
    });

    const byDoctorMap = {};
    for (const s of filtered) {
      const dId = String(s.doctor?._id || s.doctor);
      if (!byDoctorMap[dId]) {
        byDoctorMap[dId] = {
          doctor_id: dId,
          doctor_name: s.doctor?.name || s.doctor_name,
          pending: 0,
          approved: 0,
          paid: 0,
          hospital: 0,
        };
      }
      byDoctorMap[dId][s.status] += Number(s.amount) || 0;
      if (s.role === 'performing') {
        byDoctorMap[dId].hospital += (Number(s.base_amount) || 0) - (Number(s.amount) || 0);
      }
    }

    const byDoctor = Object.values(byDoctorMap).map((row) => ({
      ...row,
      pending: Math.round(row.pending * 100) / 100,
      approved: Math.round(row.approved * 100) / 100,
      paid: Math.round(row.paid * 100) / 100,
      hospital: Math.round(row.hospital * 100) / 100,
    }));

    res.json({
      success: true,
      data: {
        shares: filtered,
        byDoctor,
        filters: { from, to, doctor, role, status, paid },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.approveShares = async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one share line' });
    }

    let approved = 0;
    let skipped = 0;

    await withTransaction(async (session) => {
      const shares = await DoctorShare.find({ _id: { $in: ids }, status: 'pending' })
        .populate('invoice')
        .session(session || null);

      for (const share of shares) {
        if (!share.invoice || share.invoice.balance > 0.01) {
          skipped += 1;
          continue;
        }
        share.status = 'approved';
        share.approved_by = req.user?._id || null;
        share.approved_at = new Date();
        await share.save(session ? { session } : undefined);
        approved += 1;
      }
    });

    await logAuditAction({
      req,
      action: 'doctor_share_approved',
      module: 'finance',
      entity_type: 'DoctorShare',
      details: { approved, skipped },
    });

    const msg = `${approved} share(s) approved.${skipped ? ` ${skipped} skipped because the invoice is not paid in full yet.` : ''}`;
    res.status(approved ? 200 : 400).json({ success: approved > 0, message: msg, approved, skipped });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.payShares = async (req, res) => {
  try {
    const { ids, reference } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one approved share line' });
    }

    const now = new Date();
    const ref = (reference && String(reference).trim()) || `PAYOUT-${now.toISOString().replace(/[-:T]/g, '').slice(0, 12)}`;
    let count = 0;

    await withTransaction(async (session) => {
      const shares = await DoctorShare.find({ _id: { $in: ids }, status: 'approved' })
        .populate('doctor', 'name')
        .session(session || null);

      if (shares.length === 0) return;

      let sector = await Sector.findOne({ name: 'Doctor share', type: 'Expense' }).session(session || null);
      if (!sector) {
        [sector] = await Sector.create(
          [{ name: 'Doctor share', type: 'Expense', description: 'Doctor share payouts' }],
          session ? { session } : undefined
        );
      }

      const grouped = new Map();
      for (const s of shares) {
        const dId = String(s.doctor?._id || s.doctor);
        if (!grouped.has(dId)) {
          grouped.set(dId, { name: s.doctor?.name || s.doctor_name || `Doctor ${dId}`, total: 0, lines: 0 });
        }
        const entry = grouped.get(dId);
        entry.total += Number(s.amount) || 0;
        entry.lines += 1;
      }

      const today = now.toISOString().split('T')[0];
      for (const [, g] of grouped) {
        await Expense.create(
          [
            {
              sector: sector.name,
              sector_id: sector._id,
              amount: Math.round(g.total * 100) / 100,
              date: today,
              paid_to: g.name,
              description: `${g.name}: ${g.lines} line(s), ${ref}`,
            },
          ],
          session ? { session } : undefined
        );
      }

      await DoctorShare.updateMany(
        { _id: { $in: shares.map((s) => s._id) } },
        { $set: { status: 'paid', paid_at: now, payout_ref: ref } },
        session ? { session } : undefined
      );

      count = shares.length;
    });

    if (count === 0) {
      return res.status(400).json({ success: false, message: 'Only approved shares can be paid out' });
    }

    await logAuditAction({
      req,
      action: 'doctor_share_payout',
      module: 'finance',
      entity_type: 'DoctorShare',
      details: { count, reference: ref },
    });

    res.json({ success: true, message: `${count} share(s) paid, reference ${ref}`, count, reference: ref });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


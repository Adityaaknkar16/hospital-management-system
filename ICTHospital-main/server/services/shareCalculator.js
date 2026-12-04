const Doctor = require('../models/Doctor');
const DoctorShare = require('../models/DoctorShare');
const ServiceCategory = require('../models/ServiceCategory');
const ShareRule = require('../models/ShareRule');

/**
 * Best matching ShareRule for a doctor's policy, or null.
 */
const findBestRule = async (doctorId, serviceId, department, patientTypeId) => {
  const doctor = await Doctor.findById(doctorId).select('share_policy name').lean();
  if (!doctor || !doctor.share_policy) return null;

  const rules = await ShareRule.find({ share_policy: doctor.share_policy }).sort({ _id: 1 });
  let best = null;
  let bestScore = -1;

  for (const rule of rules) {
    const score = rule.scoreMatch(serviceId, department, patientTypeId);
    if (score > bestScore) {
      best = rule;
      bestScore = score;
    }
  }

  return { rule: best, doctorName: doctor.name };
};

/**
 * Calculates and writes pending DoctorShare lines for an invoice.
 * Mirrors Laravel ShareCalculator::forInvoice:
 * - Never recalculates if any share for this invoice is already approved or paid.
 * - Distributes invoice discount proportionally across items; VAT is not shared.
 */
const calculateSharesForInvoice = async (invoice) => {
  if (!invoice || !invoice.items || invoice.items.length === 0) return;

  const lockedShare = await DoctorShare.findOne({
    invoice: invoice._id,
    status: { $ne: 'pending' },
  }).lean();

  if (lockedShare) return;

  await DoctorShare.deleteMany({ invoice: invoice._id });

  const subtotal = invoice.items.reduce((sum, it) => sum + (Number(it.total_price) || 0), 0);
  const discount = Math.min(Number(invoice.discount) || 0, subtotal);

  const serviceIds = invoice.items.map((it) => it.service).filter(Boolean);
  const serviceDocs = await ServiceCategory.find({ _id: { $in: serviceIds } }).lean();
  const serviceMap = new Map(serviceDocs.map((s) => [String(s._id), s]));

  const writeShare = async (item, doctorId, role, base, serviceId, department) => {
    const found = await findBestRule(doctorId, serviceId, department, invoice.patient_type_id);
    if (!found || !found.rule) return;

    const percent = Number(role === 'performing' ? found.rule.doctor_percent : found.rule.referral_percent) || 0;
    if (percent <= 0) return;

    await DoctorShare.create({
      invoice: invoice._id,
      invoice_item_id: String(item._id),
      service_name: item.service_name,
      doctor: doctorId,
      doctor_name: found.doctorName || '',
      role,
      share_rule: found.rule._id,
      base_amount: base,
      percent,
      amount: Math.round((base * percent) / 100 * 100) / 100,
      status: 'pending',
    });
  };

  for (const item of invoice.items) {
    const line = Number(item.total_price) || 0;
    const base = subtotal > 0 ? Math.round((line - discount * (line / subtotal)) * 100) / 100 : 0;
    if (base <= 0) continue;

    const svc = item.service ? serviceMap.get(String(item.service)) : null;
    const department = item.department || svc?.department || null;

    const performerId = item.doctor || invoice.doctor;
    if (performerId) {
      await writeShare(item, performerId, 'performing', base, item.service, department);
    }

    if (invoice.referring_doctor && String(invoice.referring_doctor) !== String(performerId || '')) {
      await writeShare(item, invoice.referring_doctor, 'referring', base, item.service, department);
    }
  }
};

module.exports = {
  findBestRule,
  calculateSharesForInvoice,
};


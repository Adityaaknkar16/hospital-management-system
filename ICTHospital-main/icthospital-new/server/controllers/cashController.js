const Invoice = require('../models/Invoice');
const CashClose = require('../models/CashClose');
const Patient = require('../models/Patient');
const PatientType = require('../models/PatientType');
const ServiceCategory = require('../models/ServiceCategory');
const DoctorShare = require('../models/DoctorShare');
const User = require('../models/User');
const RolePermission = require('../models/RolePermission');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');
const { MODES, WRITE_OFF, isWriteOff, totalsByMode } = require('../utils/paymentModes');
const { withTransaction } = require('../utils/transaction');
const { logAuditAction } = require('../middleware/audit');

const userHasPermission = async (user, perm) => {
  if (!user) return false;
  if (user.group === 'admin') return true;
  const doc = await RolePermission.findOne({ role: user.group }).lean();
  const perms = doc?.permissions?.length ? doc.permissions : (DEFAULT_ROLE_PERMISSIONS[user.group] || []);
  return perms.includes(perm);
};

const resolveTargetUserId = async (req) => {
  const canAll = await userHasPermission(req.user, 'cash_close_all_users');
  const asked = req.query.user_id || req.body.user_id;
  if (asked && canAll) return asked;
  return String(req.user._id);
};

const getOpenPaymentsForUser = async (targetUserId) => {
  const invoices = await Invoice.find({
    payments: {
      $elemMatch: {
        shift_close_id: null,
      },
    },
  })
    .select('invoice_number patient_name date payments')
    .lean();

  const open = [];
  for (const inv of invoices) {
    for (const p of inv.payments || []) {
      const sameUser = p.received_by_id
        ? String(p.received_by_id) === String(targetUserId)
        : true;
      if (!p.shift_close_id && sameUser) {
        open.push({
          invoice_id: inv._id,
          invoice_number: inv.invoice_number,
          patient_name: inv.patient_name,
          payment_id: p._id,
          amount: p.amount,
          payment_mode: p.payment_mode,
          reference: p.reference,
          paid_at: p.paid_at || p.created_at || inv.date,
          received_by: p.received_by,
        });
      }
    }
  }

  open.sort((a, b) => new Date(a.paid_at) - new Date(b.paid_at));
  return open;
};

exports.getCashClose = async (req, res) => {
  try {
    const canAll = await userHasPermission(req.user, 'cash_close_all_users');
    const targetUserId = await resolveTargetUserId(req);

    const [openPayments, history, users] = await Promise.all([
      getOpenPaymentsForUser(targetUserId),
      CashClose.find(canAll ? {} : { user_id: req.user._id }).sort({ closed_at: -1 }).limit(50).lean(),
      canAll ? User.find({ active: true }).select('firstname lastname login group').sort({ firstname: 1 }).lean() : Promise.resolve([]),
    ]);

    res.json({
      success: true,
      data: {
        targetUserId,
        canViewAllUsers: canAll,
        users,
        payments: openPayments,
        totals: totalsByMode(openPayments),
        history,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.storeCashClose = async (req, res) => {
  try {
    const { shift = 'Morning', counted_cash, notes = '' } = req.body;
    const targetUserId = await resolveTargetUserId(req);
    const targetUser = await User.findById(targetUserId).select('firstname lastname login').lean();

    const close = await withTransaction(async (session) => {
      const openPayments = await getOpenPaymentsForUser(targetUserId);
      if (openPayments.length === 0) {
        const err = new Error('There is nothing to close: no unclosed payments for this cashier.');
        err.statusCode = 400;
        throw err;
      }

      const t = totalsByMode(openPayments);
      const counted =
        counted_cash !== undefined && counted_cash !== null && counted_cash !== ''
          ? Math.round(Number(counted_cash) * 100) / 100
          : null;

      const [created] = await CashClose.create(
        [
          {
            date: new Date().toISOString().split('T')[0],
            shift,
            user_id: targetUserId,
            cashier_name: targetUser ? `${targetUser.firstname} ${targetUser.lastname}`.trim() || targetUser.login : 'Cashier',
            closed_by: `${req.user.firstname} ${req.user.lastname}`.trim() || req.user.login,
            closed_by_id: req.user._id,
            opened_at: openPayments[0]?.paid_at || new Date(),
            closed_at: new Date(),
            payments_count: t.count,
            total: t.total,
            system_cash: t.cash,
            bank_transfer: t.bank_transfer,
            card_total: t.card,
            cheque_total: t.cheque,
            online_total: t.other,
            write_off_total: t.write_off,
            counted_cash: counted,
            difference: counted === null ? null : Math.round((counted - t.cash) * 100) / 100,
            notes,
          },
        ],
        session ? { session } : undefined
      );

      // Tag all open payments in matching invoices with shift_close_id
      const byInvoice = new Map();
      for (const p of openPayments) {
        const k = String(p.invoice_id);
        if (!byInvoice.has(k)) byInvoice.set(k, new Set());
        byInvoice.get(k).add(String(p.payment_id));
      }

      for (const [invId, pIds] of byInvoice) {
        const inv = await Invoice.findById(invId).session(session || null);
        if (!inv) continue;
        for (const p of inv.payments) {
          if (pIds.has(String(p._id))) {
            p.shift_close_id = created._id;
          }
        }
        await inv.save(session ? { session } : undefined);
      }

      return created;
    });

    await logAuditAction({
      req,
      action: 'cash_shift_closed',
      module: 'finance',
      entity_type: 'CashClose',
      entity_id: close._id,
      details: { total: close.total, system_cash: close.system_cash, difference: close.difference },
    });

    res.status(201).json({ success: true, message: 'Shift closed successfully', data: close });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.getCashCloseById = async (req, res) => {
  try {
    const close = await CashClose.findById(req.params.id).lean();
    if (!close) return res.status(404).json({ success: false, message: 'Cash close record not found' });

    const canAll = await userHasPermission(req.user, 'cash_close_all_users');
    if (String(close.user_id) !== String(req.user._id) && !canAll) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot inspect another cashier shift close' });
    }

    const invoices = await Invoice.find({ 'payments.shift_close_id': close._id })
      .select('invoice_number patient_name payments')
      .lean();

    const payments = [];
    for (const inv of invoices) {
      for (const p of inv.payments || []) {
        if (String(p.shift_close_id) === String(close._id)) {
          payments.push({
            invoice_number: inv.invoice_number,
            patient_name: inv.patient_name,
            amount: p.amount,
            payment_mode: p.payment_mode,
            reference: p.reference,
            paid_at: p.paid_at || p.created_at,
          });
        }
      }
    }

    res.json({ success: true, data: { close, payments } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDayBook = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const { from = today, to = today, kind = '', user_id = '' } = req.query;

    const invFilter = { date: { $gte: from, $lte: to } };
    if (user_id) invFilter.created_by = user_id;

    const [invoices, types, services, shares, users] = await Promise.all([
      Invoice.find(invFilter).sort({ date: 1, createdAt: 1 }).lean(),
      PatientType.find().lean(),
      ServiceCategory.find().lean(),
      DoctorShare.find().lean(),
      User.find({ active: true }).select('firstname lastname login').sort({ firstname: 1 }).lean(),
    ]);

    const typeMap = new Map(types.map((t) => [String(t._id), t]));
    const serviceMap = new Map(services.map((s) => [String(s._id), s]));
    const sharesByItem = new Map();
    for (const sh of shares) {
      const k = `${sh.invoice}_${sh.invoice_item_id}`;
      sharesByItem.set(k, (sharesByItem.get(k) || 0) + (Number(sh.amount) || 0));
    }

    const lines = [];
    const byDept = {};
    const byKind = {};

    for (const inv of invoices) {
      const pt = inv.patient_type_id ? typeMap.get(String(inv.patient_type_id)) : null;
      const bucket = PatientType.bucketForKind(pt?.kind || 'general');
      if (kind && bucket.toLowerCase() !== String(kind).toLowerCase()) continue;

      const subtotal = (inv.items || []).reduce((s, it) => s + (Number(it.total_price) || 0), 0);
      const discount = Math.min(Number(inv.discount) || 0, subtotal);

      for (const item of inv.items || []) {
        const gross = Number(item.total_price) || 0;
        const lineDiscount = subtotal > 0 ? Math.round(((discount * gross) / subtotal) * 100) / 100 : 0;
        const net = Math.round((gross - lineDiscount) * 100) / 100;
        const doctorShare = Math.round((sharesByItem.get(`${inv._id}_${item._id}`) || 0) * 100) / 100;
        const svc = item.service ? serviceMap.get(String(item.service)) : null;
        const dept = item.department || svc?.department || 'Not set';
        const svcKind = item.service_kind || svc?.service_kind || 'other';

        lines.push({
          date: inv.date,
          invoice: inv.invoice_number,
          patient: inv.patient_name,
          type: pt?.name || inv.patient_type_name || 'General',
          bucket,
          service: item.service_name,
          department: dept,
          gross,
          discount: lineDiscount,
          net,
          doctor: doctorShare,
          hospital: Math.round((net - doctorShare) * 100) / 100,
        });

        if (!byDept[dept]) byDept[dept] = { Private: 0, Panel: 0, Charity: 0 };
        byDept[dept][bucket] = Math.round(((byDept[dept][bucket] || 0) + net) * 100) / 100;
        byKind[svcKind] = Math.round(((byKind[svcKind] || 0) + net) * 100) / 100;
      }
    }

    // Collections by date across all invoices
    const allWithPayments = await Invoice.find({
      'payments.date': { $gte: from, $lte: to },
    })
      .select('payments')
      .lean();

    const collectedPayments = [];
    for (const inv of allWithPayments) {
      for (const p of inv.payments || []) {
        if (p.date >= from && p.date <= to) {
          if (user_id && p.received_by_id && String(p.received_by_id) !== String(user_id)) continue;
          collectedPayments.push(p);
        }
      }
    }

    res.json({
      success: true,
      data: {
        lines,
        byDept,
        kind_summary: byKind,
        collections: totalsByMode(collectedPayments),
        filters: { from, to, kind, user_id },
        users,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSettlement = async (req, res) => {
  try {
    const { patient } = req.query;
    const patients = await Patient.find().select('name patient_id phone').sort({ name: 1 }).lean();

    let selectedPatient = null;
    let invoices = [];
    let summary = { base: 0, discount: 0, net: 0, paid: 0, writtenOff: 0, receivable: 0 };

    if (patient) {
      selectedPatient = await Patient.findById(patient).lean();
      invoices = await Invoice.find({ patient }).sort({ date: 1, createdAt: 1 });

      const base = invoices.reduce((s, i) => s + (Number(i.amount) || 0), 0);
      const discount = invoices.reduce((s, i) => s + (Number(i.discount) || 0), 0);
      const net = invoices.reduce((s, i) => s + (Number(i.gross_total) || 0), 0);
      const paid = invoices.reduce((s, i) => s + (Number(i.cash_collected) || 0), 0);
      const writtenOff = invoices.reduce((s, i) => s + (Number(i.write_off_total) || 0), 0);
      const receivable = invoices.reduce((s, i) => s + (Number(i.balance) || 0), 0);

      summary = {
        base: Math.round(base * 100) / 100,
        discount: Math.round(discount * 100) / 100,
        net: Math.round(net * 100) / 100,
        paid: Math.round(paid * 100) / 100,
        writtenOff: Math.round(writtenOff * 100) / 100,
        receivable: Math.round(Math.max(0, receivable) * 100) / 100,
      };
    }

    res.json({
      success: true,
      data: {
        patient: selectedPatient,
        patients,
        invoices,
        summary,
        modes: MODES,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.settlePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.patientId);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    const amount = Math.round((Number(req.body.amount) || 0) * 100) / 100;
    const writeOff = Math.round((Number(req.body.write_off) || 0) * 100) / 100;
    const paymentMode = req.body.payment_mode || 'Cash';
    const reference = req.body.reference || '';
    const writeOffReason = String(req.body.write_off_reason || '').trim();

    if (writeOff > 0 && !writeOffReason) {
      return res.status(400).json({ success: false, message: 'Say why the balance is being written off.' });
    }
    if (writeOff > 0 && !(await userHasPermission(req.user, 'payment_update'))) {
      return res.status(403).json({ success: false, message: 'Your role cannot write off a balance.' });
    }
    if (amount <= 0 && writeOff <= 0) {
      return res.status(400).json({ success: false, message: 'Enter the amount received or a write-off.' });
    }

    await withTransaction(async (session) => {
      const invoices = await Invoice.find({ patient: patient._id })
        .sort({ date: 1, createdAt: 1 })
        .session(session || null);

      const outstanding = Math.round(invoices.reduce((s, inv) => s + Math.max(0, inv.balance), 0) * 100) / 100;
      if (amount + writeOff > outstanding + 0.01) {
        const err = new Error(`Only $${outstanding.toFixed(2)} is outstanding for this patient.`);
        err.statusCode = 400;
        throw err;
      }

      const passes = [
        [amount, paymentMode, reference],
        [writeOff, WRITE_OFF, writeOffReason],
      ];

      for (let [left, mode, ref] of passes) {
        for (const inv of invoices) {
          if (left <= 0.004) break;
          const bal = inv.balance;
          if (bal <= 0.004) continue;
          const take = Math.round(Math.min(bal, left) * 100) / 100;
          inv.payments.push({
            amount: take,
            date: new Date().toISOString().split('T')[0],
            paid_at: new Date(),
            payment_mode: mode,
            reference: ref,
            received_by: req.user ? `${req.user.firstname} ${req.user.lastname}`.trim() || req.user.login : 'Cashier',
            received_by_id: req.user?._id || null,
          });
          await inv.save(session ? { session } : undefined);
          left = Math.round((left - take) * 100) / 100;
        }
      }
    });

    await logAuditAction({
      req,
      action: 'patient_final_settlement',
      module: 'finance',
      entity_type: 'Patient',
      entity_id: patient._id,
      details: { patient: patient.name, amount, writeOff, paymentMode },
    });

    res.json({ success: true, message: 'Final settlement recorded across patient invoices' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};


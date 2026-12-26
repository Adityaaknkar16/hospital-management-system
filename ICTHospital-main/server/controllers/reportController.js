const Admission = require('../models/Admission');
const Bed = require('../models/Bed');
const Invoice = require('../models/Invoice');
const PharmacySale = require('../models/PharmacySale');
const LabOrder = require('../models/LabOrder');
const Radiology = require('../models/Radiology');
const Doctor = require('../models/Doctor');

exports.getOccupancyReport = async (req, res) => {
  try {
    const totalBeds = await Bed.countDocuments();
    const activeAdmissions = await Admission.find({ d_time: null })
      .populate('patient', 'name patient_id age sex phone')
      .populate('bed', 'number category')
      .populate('attending_doctor', 'name department');

    const occupiedBeds = activeAdmissions.length;
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    const patientsWithStay = activeAdmissions.map(adm => {
      const now = Date.now();
      const admTime = new Date(adm.a_time).getTime();
      const daysOfStay = Math.max(1, Math.ceil((now - admTime) / (1000 * 60 * 60 * 24)));
      return {
        ...adm.toObject(),
        daysOfStay,
      };
    });

    res.json({
      success: true,
      totalBeds,
      occupiedBeds,
      availableBeds: Math.max(0, totalBeds - occupiedBeds),
      occupancyRate: `${occupancyRate}%`,
      admissions: patientsWithStay,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDebtorsReport = async (req, res) => {
  try {
    const invoices = await Invoice.find()
      .populate('patient', 'name patient_id phone')
      .sort({ createdAt: -1 });

    const debtors = invoices
      .filter(inv => inv.balance > 0.01)
      .map(inv => ({
        invoice_id: inv._id,
        invoice_number: inv.invoice_number,
        patient_name: inv.patient_name,
        patient_phone: inv.patient ? inv.patient.phone : '',
        date: inv.date,
        gross_total: inv.gross_total,
        amount_paid: inv.amount_paid,
        balance: inv.balance,
        settlement: inv.settlement,
      }));

    const totalOutstanding = debtors.reduce((sum, d) => sum + d.balance, 0);

    res.json({
      success: true,
      count: debtors.length,
      totalOutstanding,
      debtors,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDrugUsageReport = async (req, res) => {
  try {
    const sales = await PharmacySale.find();
    const usageMap = {};

    sales.forEach(sale => {
      sale.items.forEach(item => {
        if (!usageMap[item.medicine_name]) {
          usageMap[item.medicine_name] = {
            medicine_name: item.medicine_name,
            totalQuantityDispensed: 0,
            totalRevenue: 0,
          };
        }
        usageMap[item.medicine_name].totalQuantityDispensed += item.quantity;
        usageMap[item.medicine_name].totalRevenue += item.total_price;
      });
    });

    const report = Object.values(usageMap).sort((a, b) => b.totalQuantityDispensed - a.totalQuantityDispensed);
    res.json({ success: true, count: report.length, data: report });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getLabReport = async (req, res) => {
  try {
    const doctorProfile =
      req.user?.group === 'doctor'
        ? await Doctor.findOne({ user_id: req.user._id }).select('_id name department').lean()
        : null;

    const [pending, partReported, completed, radiologyOpen, radiologyReported] = await Promise.all([
      LabOrder.countDocuments({ status: 'pending' }),
      LabOrder.countDocuments({ status: 'part-reported' }),
      LabOrder.countDocuments({ status: 'completed' }),
      Radiology.countDocuments({ status: { $in: ['ordered', 'scheduled', 'done', 'requested', 'in-progress'] } }),
      Radiology.countDocuments({ status: { $in: ['reported', 'completed'] } }),
    ]);

    const [worklist, doctorWorklist, radiologyWorklist] = await Promise.all([
      LabOrder.find({})
        .populate('patient', 'name patient_id phone')
        .populate('doctor', 'name department room_number')
        .populate('appointment_id', 'token_no status date')
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(25),
      doctorProfile
        ? LabOrder.find({ doctor: doctorProfile._id })
            .populate('patient', 'name patient_id phone')
            .populate('doctor', 'name department room_number')
            .populate('appointment_id', 'token_no status date')
            .sort({ updatedAt: -1, createdAt: -1 })
            .limit(25)
        : Promise.resolve([]),
      Radiology.find({ status: { $ne: 'cancelled' } })
        .populate('patient', 'name patient_id phone')
        .populate('doctor', 'name department')
        .populate('appointment_id', 'token_no status date')
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(15),
    ]);

    res.json({
      success: true,
      summary: {
        pending,
        partReported,
        completed,
        total: pending + partReported + completed,
        radiologyOpen,
        radiologyReported,
      },
      doctor: doctorProfile,
      worklist,
      doctorWorklist,
      radiologyWorklist,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


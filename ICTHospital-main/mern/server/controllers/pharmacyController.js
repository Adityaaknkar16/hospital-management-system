const mongoose = require('mongoose');
const PharmacySale = require('../models/PharmacySale');
const Medicine = require('../models/Medicine');
const Patient = require('../models/Patient');

// @desc    Get pharmacy sales list
// @route   GET /api/pharmacy
exports.getSales = async (req, res) => {
  try {
    const { date, patient } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (patient) filter.patient = patient;

    const sales = await PharmacySale.find(filter)
      .populate('patient', 'name patient_id phone')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: sales.length, data: sales });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single pharmacy sale
// @route   GET /api/pharmacy/:id
exports.getSaleById = async (req, res) => {
  try {
    const sale = await PharmacySale.findById(req.params.id).populate('patient');
    if (!sale) return res.status(404).json({ success: false, message: 'Sale record not found' });
    res.json({ success: true, data: sale });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Process pharmacy sale with atomic inventory decrement
// @route   POST /api/pharmacy
exports.dispense = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { patient, doctor, items, discount = 0, vat = 0, amount_received = 0, payment_mode = 'Cash' } = req.body;

    if (!items || !items.length) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ success: false, message: 'No items provided for dispensing' });
    }

    let subtotal = 0;
    const verifiedItems = [];

    // Verify stock and calculate totals
    for (const item of items) {
      const med = await Medicine.findById(item.medicine).session(session);
      if (!med) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ success: false, message: `Medicine not found for ID: ${item.medicine}` });
      }

      if (med.quantity < item.quantity) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: `Insufficient inventory for [${med.name}]. Available: ${med.quantity}, Requested: ${item.quantity}`,
        });
      }

      // Decrement stock atomically
      med.quantity -= item.quantity;
      await med.save({ session });

      const lineTotal = (item.unit_price || med.s_price) * item.quantity;
      subtotal += lineTotal;

      verifiedItems.push({
        medicine: med._id,
        medicine_name: med.name,
        quantity: item.quantity,
        unit_price: item.unit_price || med.s_price,
        total_price: lineTotal,
      });
    }

    const grossTotal = Math.max(0, subtotal - discount + vat);
    let patientName = 'Walk-in Customer';
    if (patient) {
      const pDoc = await Patient.findById(patient).session(session);
      if (pDoc) patientName = pDoc.name;
    }

    const sale = new PharmacySale({
      patient: patient || null,
      patient_name: patientName,
      doctor: doctor || null,
      date: new Date().toISOString().split('T')[0],
      items: verifiedItems,
      subtotal,
      discount,
      vat,
      gross_total: grossTotal,
      amount_received,
      change_amount: Math.max(0, amount_received - grossTotal),
      payment_mode,
      status: amount_received >= grossTotal ? 'paid' : amount_received > 0 ? 'part-paid' : 'unpaid',
    });

    await sale.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({ success: true, message: 'Pharmacy sale completed & stock updated', data: sale });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(500).json({ success: false, message: error.message });
  }
};


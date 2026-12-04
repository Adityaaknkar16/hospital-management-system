const { Sector, Income, Expense } = require('../models/Accounting');
const Invoice = require('../models/Invoice');
const PharmacySale = require('../models/PharmacySale');

exports.getSectors = async (req, res) => {
  try {
    const sectors = await Sector.find().sort({ name: 1 });
    res.json({ success: true, data: sectors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createSector = async (req, res) => {
  try {
    const sector = await Sector.create(req.body);
    res.status(201).json({ success: true, message: 'Accounting sector created', data: sector });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSector = async (req, res) => {
  try {
    const sector = await Sector.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!sector) return res.status(404).json({ success: false, message: 'Sector not found' });
    res.json({ success: true, message: 'Sector updated', data: sector });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSector = async (req, res) => {
  try {
    const sector = await Sector.findByIdAndDelete(req.params.id);
    if (!sector) return res.status(404).json({ success: false, message: 'Sector not found' });
    res.json({ success: true, message: 'Sector deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getIncome = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = from;
      if (to) filter.date.$lte = to;
    }

    const income = await Income.find(filter).sort({ date: -1 });
    const total = income.reduce((acc, item) => acc + item.amount, 0);

    res.json({ success: true, count: income.length, total, data: income });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createIncome = async (req, res) => {
  try {
    const income = await Income.create(req.body);
    res.status(201).json({ success: true, message: 'Income logged successfully', data: income });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateIncome = async (req, res) => {
  try {
    const income = await Income.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!income) return res.status(404).json({ success: false, message: 'Income record not found' });
    res.json({ success: true, message: 'Income updated', data: income });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteIncome = async (req, res) => {
  try {
    const income = await Income.findByIdAndDelete(req.params.id);
    if (!income) return res.status(404).json({ success: false, message: 'Income record not found' });
    res.json({ success: true, message: 'Income deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getExpenses = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = from;
      if (to) filter.date.$lte = to;
    }

    const expenses = await Expense.find(filter).sort({ date: -1 });
    const total = expenses.reduce((acc, item) => acc + item.amount, 0);

    res.json({ success: true, count: expenses.length, total, data: expenses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createExpense = async (req, res) => {
  try {
    const expense = await Expense.create(req.body);
    res.status(201).json({ success: true, message: 'Expense logged successfully', data: expense });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateExpense = async (req, res) => {
  try {
    const expense = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!expense) return res.status(404).json({ success: false, message: 'Expense record not found' });
    res.json({ success: true, message: 'Expense updated', data: expense });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findByIdAndDelete(req.params.id);
    if (!expense) return res.status(404).json({ success: false, message: 'Expense record not found' });
    res.json({ success: true, message: 'Expense deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSummary = async (req, res) => {
  try {
    const { from, to } = req.query;
    const dateFilter = {};
    if (from || to) {
      dateFilter.date = {};
      if (from) dateFilter.date.$gte = from;
      if (to) dateFilter.date.$lte = to;
    }

    const [incomes, expenses, pharmacySales, invoices] = await Promise.all([
      Income.find(dateFilter),
      Expense.find(dateFilter),
      PharmacySale.find(dateFilter),
      Invoice.find(dateFilter),
    ]);

    const directIncome = incomes.reduce((sum, i) => sum + i.amount, 0);
    const pharmacyIncome = pharmacySales.reduce((sum, p) => sum + p.gross_total, 0);
    const invoiceCollections = invoices.reduce((sum, inv) => sum + inv.cash_collected, 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    const totalRevenue = directIncome + pharmacyIncome + invoiceCollections;
    const netProfit = totalRevenue - totalExpenses;

    res.json({
      success: true,
      data: {
        totalRevenue,
        directIncome,
        pharmacyIncome,
        invoiceCollections,
        totalExpenses,
        netProfit,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const { Sector, Income, Expense } = require('../models/Accounting');
const Invoice = require('../models/Invoice');
const PharmacySale = require('../models/PharmacySale');

// @desc    Get sectors
// @route   GET /api/accounting/sectors
exports.getSectors = async (req, res) => {
  try {
    const sectors = await Sector.find().sort({ name: 1 });
    res.json({ success: true, data: sectors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create sector
// @route   POST /api/accounting/sectors
exports.createSector = async (req, res) => {
  try {
    const sector = await Sector.create(req.body);
    res.status(201).json({ success: true, message: 'Accounting sector created', data: sector });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get income entries
// @route   GET /api/accounting/income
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

// @desc    Record income
// @route   POST /api/accounting/income
exports.createIncome = async (req, res) => {
  try {
    const income = await Income.create(req.body);
    res.status(201).json({ success: true, message: 'Income logged successfully', data: income });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get expense entries
// @route   GET /api/accounting/expenses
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

// @desc    Record expense
// @route   POST /api/accounting/expenses
exports.createExpense = async (req, res) => {
  try {
    const expense = await Expense.create(req.body);
    res.status(201).json({ success: true, message: 'Expense logged successfully', data: expense });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Financial summary report (Income vs Expenses vs Pharmacy & Invoices)
// @route   GET /api/accounting/summary
exports.getSummary = async (req, res) => {
  try {
    const [incomes, expenses, pharmacySales, invoices] = await Promise.all([
      Income.find(),
      Expense.find(),
      PharmacySale.find(),
      Invoice.find(),
    ]);

    const directIncome = incomes.reduce((sum, i) => sum + i.amount, 0);
    const pharmacyIncome = pharmacySales.reduce((sum, p) => sum + p.gross_total, 0);
    const invoiceCollections = invoices.reduce((sum, inv) => sum + inv.amount_paid, 0);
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


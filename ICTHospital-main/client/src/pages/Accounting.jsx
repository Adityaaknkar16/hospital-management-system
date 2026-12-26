import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { popupApiError } from '../utils/actionPopup';
import { DollarSign, Plus, ArrowUpRight, ArrowDownRight, TrendingUp } from 'lucide-react';

const Accounting = () => {
  const [summary, setSummary] = useState(null);
  const [incomes, setIncomes] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [activeTab, setActiveTab] = useState('summary');
  const [loading, setLoading] = useState(true);

  // Income modal
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [incomeForm, setIncomeForm] = useState({ sector: '', amount: 0, description: '' });

  // Expense modal
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ sector: '', amount: 0, description: '', paid_to: '' });

  const fetchAccountingData = async () => {
    try {
      setLoading(true);
      const [sumRes, incRes, expRes, secRes] = await Promise.all([
        api.get('/accounting/summary'),
        api.get('/accounting/income'),
        api.get('/accounting/expenses'),
        api.get('/accounting/sectors'),
      ]);
      setSummary(sumRes.data.data);
      setIncomes(incRes.data.data);
      setExpenses(expRes.data.data);
      setSectors(secRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccountingData();
  }, []);

  const handleIncomeSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/accounting/income', incomeForm);
      setShowIncomeModal(false);
      setIncomeForm({ sector: '', amount: 0, description: '' });
      fetchAccountingData();
    } catch (err) {
      popupApiError(err, 'Error recording income');
    }
  };

  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/accounting/expenses', expenseForm);
      setShowExpenseModal(false);
      setExpenseForm({ sector: '', amount: 0, description: '', paid_to: '' });
      fetchAccountingData();
    } catch (err) {
      popupApiError(err, 'Error recording expense');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Accounting & Ledger</h1>
          <p className="page-subtitle">Income, operational expenses, cash balances and financial profit/loss</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-success" onClick={() => setShowIncomeModal(true)}>
            <ArrowUpRight size={16} />
            <span>Record Income</span>
          </button>
          <button className="btn btn-danger" onClick={() => setShowExpenseModal(true)}>
            <ArrowDownRight size={16} />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {/* Summary Financial Cards */}
      {summary && (
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-icon green">
              <TrendingUp size={24} />
            </div>
            <div>
              <div className="stat-label">Total Gross Revenue</div>
              <div className="stat-value">${summary.totalRevenue.toLocaleString()}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue">
              <DollarSign size={24} />
            </div>
            <div>
              <div className="stat-label">Invoice Collections</div>
              <div className="stat-value">${summary.invoiceCollections.toLocaleString()}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon amber">
              <DollarSign size={24} />
            </div>
            <div>
              <div className="stat-label">Pharmacy Collections</div>
              <div className="stat-value">${summary.pharmacyIncome.toLocaleString()}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon red">
              <ArrowDownRight size={24} />
            </div>
            <div>
              <div className="stat-label">Total Expenses</div>
              <div className="stat-value">${summary.totalExpenses.toLocaleString()}</div>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
        <button
          onClick={() => setActiveTab('summary')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'summary' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'summary' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Income Entries ({incomes.length})
        </button>
        <button
          onClick={() => setActiveTab('expenses')}
          style={{
            padding: '0.75rem 1rem',
            border: 'none',
            background: 'transparent',
            fontWeight: 600,
            fontSize: '0.875rem',
            color: activeTab === 'expenses' ? '#0284c7' : '#64748b',
            borderBottom: activeTab === 'expenses' ? '2px solid #0284c7' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Expense Entries ({expenses.length})
        </button>
      </div>

      {/* Tab: Income Table */}
      {activeTab === 'summary' && (
        <div className="card">
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Accounting Sector</th>
                  <th>Description</th>
                  <th>Amount Received</th>
                </tr>
              </thead>
              <tbody>
                {incomes.length > 0 ? (
                  incomes.map((inc) => (
                    <tr key={inc._id}>
                      <td>{inc.date}</td>
                      <td><strong>{inc.sector}</strong></td>
                      <td>{inc.description || '-'}</td>
                      <td>
                        <strong style={{ color: '#16a34a' }}>+${inc.amount}</strong>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No direct income logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Expense Table */}
      {activeTab === 'expenses' && (
        <div className="card">
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Expense Sector</th>
                  <th>Description</th>
                  <th>Paid To</th>
                  <th>Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                {expenses.length > 0 ? (
                  expenses.map((exp) => (
                    <tr key={exp._id}>
                      <td>{exp.date}</td>
                      <td><strong>{exp.sector}</strong></td>
                      <td>{exp.description || '-'}</td>
                      <td>{exp.paid_to || '-'}</td>
                      <td>
                        <strong style={{ color: '#dc2626' }}>-${exp.amount}</strong>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No expenses logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Income Modal */}
      {showIncomeModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Log Income Entry</h3>
              <button
                type="button"
                onClick={() => setShowIncomeModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleIncomeSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Sector Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Consultation Fees, Donation, Grants"
                    value={incomeForm.sector}
                    onChange={(e) => setIncomeForm({ ...incomeForm, sector: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Amount ($) *</label>
                  <input
                    type="number"
                    className="form-control"
                    value={incomeForm.amount}
                    onChange={(e) => setIncomeForm({ ...incomeForm, amount: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Description / Reference</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    value={incomeForm.description}
                    onChange={(e) => setIncomeForm({ ...incomeForm, description: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowIncomeModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-success">
                  Save Income
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {showExpenseModal && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Log Expense Entry</h3>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleExpenseSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Sector / Category *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Utility Bills, Medical Supplies, Maintenance"
                    value={expenseForm.sector}
                    onChange={(e) => setExpenseForm({ ...expenseForm, sector: e.target.value })}
                    required
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Amount ($) *</label>
                    <input
                      type="number"
                      className="form-control"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Paid To / Vendor</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Power Corp Ltd"
                      value={expenseForm.paid_to}
                      onChange={(e) => setExpenseForm({ ...expenseForm, paid_to: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Description / Remarks</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowExpenseModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger">
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Accounting;


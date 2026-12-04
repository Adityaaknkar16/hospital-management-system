import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { BarChart3, BedDouble, AlertCircle, ShoppingBag, FlaskConical, Printer } from 'lucide-react';

const Reports = () => {
  const [activeTab, setActiveTab] = useState('occupancy');
  const [occupancyData, setOccupancyData] = useState(null);
  const [debtorsData, setDebtorsData] = useState(null);
  const [drugUsageData, setDrugUsageData] = useState([]);
  const [labData, setLabData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [occRes, debRes, drugRes, labRes] = await Promise.all([
        api.get('/reports/occupancy'),
        api.get('/reports/debtors'),
        api.get('/reports/drug-usage'),
        api.get('/reports/lab'),
      ]);
      setOccupancyData(occRes.data);
      setDebtorsData(debRes.data);
      setDrugUsageData(drugRes.data.data);
      setLabData(labRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Hospital Analytics & Clinical Reports</h1>
          <p className="page-subtitle">Derived metrics: bed occupancy stay, debtors, pharmacy consumption and lab work</p>
        </div>
        <button className="btn btn-secondary" onClick={() => window.print()}>
          <Printer size={16} />
          <span>Print Current Report</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="no-print" style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
        {[
          { id: 'occupancy', label: 'Bed Occupancy & Stay', icon: BedDouble },
          { id: 'debtors', label: 'Aged Debtors & Arrears', icon: AlertCircle },
          { id: 'drugs', label: 'Drug Usage & Sales', icon: ShoppingBag },
          { id: 'lab', label: 'Laboratory Diagnostic Summary', icon: FlaskConical },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.75rem 1rem',
                border: 'none',
                background: 'transparent',
                fontWeight: 600,
                fontSize: '0.875rem',
                color: isActive ? '#0284c7' : '#64748b',
                borderBottom: isActive ? '2px solid #0284c7' : '2px solid transparent',
                cursor: 'pointer',
              }}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab: Occupancy */}
      {activeTab === 'occupancy' && occupancyData && (
        <div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon green"><BedDouble size={24} /></div>
              <div>
                <div className="stat-label">Total Beds</div>
                <div className="stat-value">{occupancyData.totalBeds}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber"><BedDouble size={24} /></div>
              <div>
                <div className="stat-label">Occupied Beds</div>
                <div className="stat-value">{occupancyData.occupiedBeds}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue"><BarChart3 size={24} /></div>
              <div>
                <div className="stat-label">Occupancy Rate</div>
                <div className="stat-value">{occupancyData.occupancyRate}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '1rem' }}>Active Inpatient Stay Breakdown</h3>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Bed #</th>
                    <th>Patient Name</th>
                    <th>Ward Category</th>
                    <th>Attending Consultant</th>
                    <th>Admission Date</th>
                    <th>Length of Stay</th>
                  </tr>
                </thead>
                <tbody>
                  {occupancyData.admissions?.length > 0 ? (
                    occupancyData.admissions.map((adm) => (
                      <tr key={adm._id}>
                        <td><strong>#{adm.bed?.number}</strong></td>
                        <td>{adm.patient?.name}</td>
                        <td>{adm.category}</td>
                        <td>{adm.attending_doctor?.name || 'Staff Doctor'}</td>
                        <td>{new Date(adm.a_time).toLocaleDateString()}</td>
                        <td><span className="badge badge-info">{adm.daysOfStay} days</span></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                        No patients currently admitted in wards.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Debtors */}
      {activeTab === 'debtors' && debtorsData && (
        <div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon red"><AlertCircle size={24} /></div>
              <div>
                <div className="stat-label">Total Outstanding Debt</div>
                <div className="stat-value" style={{ color: '#dc2626' }}>
                  ${debtorsData.totalOutstanding.toLocaleString()}
                </div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber"><AlertCircle size={24} /></div>
              <div>
                <div className="stat-label">Patients in Arrears</div>
                <div className="stat-value">{debtorsData.count}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '1rem' }}>Aged Debtors Ledger</h3>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Patient Name</th>
                    <th>Phone</th>
                    <th>Invoice Date</th>
                    <th>Gross Total</th>
                    <th>Amount Paid</th>
                    <th>Outstanding Balance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {debtorsData.debtors?.length > 0 ? (
                    debtorsData.debtors.map((d) => (
                      <tr key={d.invoice_id}>
                        <td><strong>{d.invoice_number}</strong></td>
                        <td style={{ fontWeight: 600 }}>{d.patient_name}</td>
                        <td>{d.patient_phone || '-'}</td>
                        <td>{d.date}</td>
                        <td>${d.gross_total}</td>
                        <td>${d.amount_paid}</td>
                        <td style={{ color: '#dc2626', fontWeight: 700 }}>${d.balance}</td>
                        <td><span className="badge badge-warning">{d.settlement}</span></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: '#16a34a', padding: '2rem', fontWeight: 600 }}>
                        All patient invoices are fully settled. Zero outstanding balance!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Drug Usage */}
      {activeTab === 'drugs' && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '1rem' }}>Pharmacy Dispensing Volume & Sales</h3>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Medicine Name</th>
                  <th>Total Units Dispensed</th>
                  <th>Total Gross Revenue</th>
                </tr>
              </thead>
              <tbody>
                {drugUsageData.length > 0 ? (
                  drugUsageData.map((d, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600 }}>{d.medicine_name}</td>
                      <td><span className="badge badge-info">{d.totalQuantityDispensed} units</span></td>
                      <td style={{ fontWeight: 600, color: '#16a34a' }}>${d.totalRevenue.toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                      No dispensing sales recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Lab Diagnostic Summary */}
      {activeTab === 'lab' && labData && (
        <div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon amber"><FlaskConical size={24} /></div>
              <div>
                <div className="stat-label">Pending Analysis</div>
                <div className="stat-value">{labData.summary?.pending}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue"><FlaskConical size={24} /></div>
              <div>
                <div className="stat-label">Part-Reported</div>
                <div className="stat-value">{labData.summary?.partReported}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green"><FlaskConical size={24} /></div>
              <div>
                <div className="stat-label">Completed & Verified</div>
                <div className="stat-value">{labData.summary?.completed}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;


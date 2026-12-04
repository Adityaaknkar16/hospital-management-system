import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { History, ChevronLeft, ChevronRight } from 'lucide-react';

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [filters, setFilters] = useState({ action: '', entity_type: '', start_date: '', end_date: '' });
  const [loading, setLoading] = useState(true);

  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      const q = new URLSearchParams({ page: String(page), limit: '30' });
      Object.entries(filters).forEach(([k, v]) => { if (v) q.set(k, v); });
      const res = await api.get(`/audit-logs?${q.toString()}`);
      setLogs(res.data.data || []);
      setPagination(res.data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [filters]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hospital Activity &amp; Audit Log</h1>
          <p className="page-subtitle">Immutable trail of clinical, billing, cash close, and access operations</p>
        </div>
      </div>

      <div className="card" style={{ padding: '0.875rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
          <div>
            <label className="form-label" htmlFor="al-action">Action</label>
            <input id="al-action" className="form-control" placeholder="e.g. cash_shift_closed" value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="al-entity">Entity Type</label>
            <input id="al-entity" className="form-control" placeholder="e.g. Invoice, LabOrder" value={filters.entity_type} onChange={(e) => setFilters({ ...filters, entity_type: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="al-from">From</label>
            <input id="al-from" type="date" className="form-control" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="al-to">To</label>
            <input id="al-to" type="date" className="form-control" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title"><History size={16} /> Audit Events ({pagination.total})</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page <= 1} onClick={() => fetchLogs(pagination.page - 1)} aria-label="Previous page">
              <ChevronLeft size={14} />
            </button>
            <span style={{ fontSize: '0.82rem' }}>Page {pagination.page} / {Math.max(1, pagination.pages)}</span>
            <button type="button" className="btn btn-secondary btn-sm" disabled={pagination.page >= pagination.pages} onClick={() => fetchLogs(pagination.page + 1)} aria-label="Next page">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
        <div className="table-responsive" tabIndex={0} role="region" aria-label="Audit Log Table">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Timestamp</th>
                <th scope="col">User (Role)</th>
                <th scope="col">Action</th>
                <th scope="col">Entity</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2rem' }}>Loading audit log...</td></tr>
              ) : logs.length > 0 ? logs.map((l) => (
                <tr key={l._id}>
                  <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{new Date(l.timestamp).toLocaleString()}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{l.user_name}</div>
                    <span className="badge badge-secondary">{l.role}</span>
                  </td>
                  <td><code style={{ fontSize: '0.78rem' }}>{l.action}</code></td>
                  <td>{l.entity_type} {l.entity_id ? `(${String(l.entity_id).slice(-6)})` : ''}</td>
                  <td style={{ fontSize: '0.8rem', color: '#475569' }}>
                    {typeof l.details === 'string' ? l.details : JSON.stringify(l.details)}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No audit logs recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AuditLogs;


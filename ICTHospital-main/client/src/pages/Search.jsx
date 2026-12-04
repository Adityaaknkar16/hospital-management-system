import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import { Search as SearchIcon, Users, UserCheck, Eye } from 'lucide-react';

const Search = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [term, setTerm] = useState(searchParams.get('q') || '');
  const [results, setResults] = useState({ patients: [], doctors: [], message: '' });
  const [loading, setLoading] = useState(false);

  const runSearch = async (query) => {
    const trimmed = String(query || '').trim();
    if (trimmed.length < 2) {
      setResults({ patients: [], doctors: [], message: trimmed ? 'Enter at least two characters.' : '' });
      return;
    }
    try {
      setLoading(true);
      const res = await api.get(`/search?q=${encodeURIComponent(trimmed)}`);
      setResults({
        patients: res.data.patients || [],
        doctors: res.data.doctors || [],
        message: res.data.message || '',
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setTerm(q);
    if (q) runSearch(q);
  }, [searchParams]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSearchParams(term.trim() ? { q: term.trim() } : {});
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Global Hospital Search</h1>
          <p className="page-subtitle">Instant lookup across registered patients and medical consultants</p>
        </div>
      </div>

      <div className="card" style={{ padding: '1rem' }}>
        <search>
          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.6rem' }}>
            <label htmlFor="global-search-input" className="visually-hidden">Search patients and doctors</label>
            <input
              id="global-search-input"
              type="search"
              className="form-control"
              placeholder="Search by patient name, MR#, CNIC, phone, blood group, or doctor name/department..."
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <SearchIcon size={16} /> Search
            </button>
          </form>
        </search>
        {results.message && <p style={{ marginTop: '0.6rem', color: '#64748b', fontSize: '0.85rem' }}>{results.message}</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title"><Users size={16} /> Patients ({results.patients.length})</h2>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Matching Patients">
            <table className="table">
              <thead>
                <tr><th scope="col">MR #</th><th scope="col">Name</th><th scope="col">Phone</th><th scope="col" style={{ textAlign: 'right' }}>Chart</th></tr>
              </thead>
              <tbody>
                {results.patients.length > 0 ? results.patients.map((p) => (
                  <tr key={p._id}>
                    <td><strong>{p.patient_id}</strong></td>
                    <td>{p.name} <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({p.sex}, {p.age}y)</span></td>
                    <td>{p.phone || '-'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Link to={`/patients/${p._id}`} className="btn btn-secondary btn-sm"><Eye size={13} /> Open</Link>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '1.5rem' }}>No matching patients.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title"><UserCheck size={16} /> Doctors ({results.doctors.length})</h2>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Matching Doctors">
            <table className="table">
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Department</th><th scope="col">Room</th><th scope="col">Phone</th></tr>
              </thead>
              <tbody>
                {results.doctors.length > 0 ? results.doctors.map((d) => (
                  <tr key={d._id}>
                    <td style={{ fontWeight: 600 }}>{d.name}</td>
                    <td><span className="badge badge-info">{d.department}</span></td>
                    <td>{d.room_number || '-'}</td>
                    <td>{d.phone || '-'}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: '1.5rem' }}>No matching doctors.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Search;


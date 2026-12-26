import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { popupApiError, confirmAction } from '../utils/actionPopup';
import ModalDialog from '../components/ModalDialog';
import { Send, FileText, List, Plus, Trash2 } from 'lucide-react';

const Communications = () => {
  const [activeTab, setActiveTab] = useState('send');
  const [templates, setTemplates] = useState([]);
  const [logs, setLogs] = useState([]);
  const [sendForm, setSendForm] = useState({ role: 'patient', channel: 'sms', template_name: '', message: '' });

  const [showTplModal, setShowTplModal] = useState(false);
  const [tplForm, setTplForm] = useState({ name: '', channel: 'sms', description: '' });

  const fetchAll = async () => {
    try {
      const [tRes, lRes] = await Promise.all([api.get('/messages/templates'), api.get('/messages/logs')]);
      setTemplates(tRes.data.data || []);
      setLogs(lRes.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    try {
      await api.post('/messages/send', sendForm);
      setSendForm({ ...sendForm, message: '' });
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Error sending broadcast');
    }
  };

  const handleCreateTpl = async (e) => {
    e.preventDefault();
    try {
      await api.post('/messages/templates', tplForm);
      setShowTplModal(false);
      setTplForm({ name: '', channel: 'sms', description: '' });
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Error saving template');
    }
  };

  const handleDeleteTpl = async (id) => {
    const ok = await confirmAction({
      title: 'Delete Message Template',
      message: 'Delete this message template?',
      confirmText: 'Delete Template',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/messages/templates/${id}`);
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Error deleting template');
    }
  };

  const handleDeleteLog = async (id) => {
    try {
      await api.delete(`/messages/logs/${id}`);
      fetchAll();
    } catch (err) {
      popupApiError(err, 'Error deleting log');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Messaging, SMS &amp; Templates</h1>
          <p className="page-subtitle">Hospital broadcast campaigns, reusable reminder templates, and SMS/Voice dispatch log</p>
        </div>
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-btn ${activeTab === 'send' ? 'active' : ''}`} onClick={() => setActiveTab('send')}>
          <Send size={15} /> Send Broadcast
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'templates' ? 'active' : ''}`} onClick={() => setActiveTab('templates')}>
          <FileText size={15} /> Templates ({templates.length})
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`} onClick={() => setActiveTab('logs')}>
          <List size={15} /> SMS &amp; Notification Log ({logs.length})
        </button>
      </div>

      {activeTab === 'send' && (
        <div className="card" style={{ maxWidth: '680px' }}>
          <form onSubmit={handleSend}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="msg-role">Recipient Group</label>
                <select id="msg-role" className="form-control" value={sendForm.role} onChange={(e) => setSendForm({ ...sendForm, role: e.target.value })}>
                  <option value="patient">Patients</option>
                  <option value="doctor">Doctors</option>
                  <option value="nurse">Nurses</option>
                  <option value="receptionist">Receptionists</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="msg-chan">Channel</label>
                <select id="msg-chan" className="form-control" value={sendForm.channel} onChange={(e) => setSendForm({ ...sendForm, channel: e.target.value })}>
                  <option value="sms">SMS / ICTCore</option>
                  <option value="voice">Voice Broadcast</option>
                  <option value="in_app">In-App Notification</option>
                </select>
              </div>
            </div>
            {templates.length > 0 && (
              <div className="form-group">
                <label className="form-label" htmlFor="msg-tpl">Pre-fill from Template</label>
                <select
                  id="msg-tpl"
                  className="form-control"
                  value={sendForm.template_name}
                  onChange={(e) => {
                    const tpl = templates.find((t) => t.name === e.target.value);
                    setSendForm({
                      ...sendForm,
                      template_name: e.target.value,
                      message: tpl ? tpl.description : sendForm.message,
                    });
                  }}
                >
                  <option value="">-- Custom Message --</option>
                  {templates.map((t) => <option key={t._id} value={t.name}>{t.name}</option>)}
                </select>
              </div>
            )}
            <div className="form-group">
              <label className="form-label" htmlFor="msg-body">Message *</label>
              <textarea id="msg-body" className="form-control" rows={4} required value={sendForm.message} onChange={(e) => setSendForm({ ...sendForm, message: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-primary"><Send size={15} /> Dispatch Message</button>
          </form>
        </div>
      )}

      {activeTab === 'templates' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Reusable Message Templates</h2>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowTplModal(true)}>
              <Plus size={14} /> Add Template
            </button>
          </div>
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Message Templates">
            <table className="table">
              <thead>
                <tr><th scope="col">Title</th><th scope="col">Channel</th><th scope="col">Body</th><th scope="col" style={{ textAlign: 'right' }}>Action</th></tr>
              </thead>
              <tbody>
                {templates.map((t) => (
                  <tr key={t._id}>
                    <td style={{ fontWeight: 600 }}>{t.name}</td>
                    <td><span className="badge badge-info">{t.channel}</span></td>
                    <td>{t.description}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteTpl(t._id)} aria-label={`Delete ${t.name}`}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="card">
          <div className="table-responsive" tabIndex={0} role="region" aria-label="SMS Dispatch Logs">
            <table className="table">
              <thead>
                <tr><th scope="col">Time</th><th scope="col">Recipient</th><th scope="col">Channel</th><th scope="col">Message</th><th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Action</th></tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l._id}>
                    <td style={{ fontSize: '0.8rem' }}>{new Date(l.createdAt).toLocaleString()}</td>
                    <td><strong>{l.recipient_name}</strong> <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{l.recipient_phone} ({l.recipient_role})</div></td>
                    <td><span className="badge badge-info">{l.channel}</span></td>
                    <td>{l.message}</td>
                    <td><span className="badge badge-success">{l.status}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDeleteLog(l._id)} aria-label="Delete log">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalDialog open={showTplModal} onClose={() => setShowTplModal(false)} title="Create Message Template">
        <form onSubmit={handleCreateTpl}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="tpl-name">Template Title *</label>
              <input id="tpl-name" className="form-control" required value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="tpl-chan">Channel</label>
              <select id="tpl-chan" className="form-control" value={tplForm.channel} onChange={(e) => setTplForm({ ...tplForm, channel: e.target.value })}>
                <option value="sms">SMS</option>
                <option value="voice">Voice</option>
                <option value="notification">In-App Notification</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="tpl-body">Message Body *</label>
              <textarea id="tpl-body" className="form-control" rows={3} required value={tplForm.description} onChange={(e) => setTplForm({ ...tplForm, description: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowTplModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Template</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default Communications;


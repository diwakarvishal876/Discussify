import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, dateLabel } from '../lib/api';
import { Alert, Avatar, Empty, Pagination, Spinner } from '../components/UI';

const categories = ['general', 'technology', 'gaming', 'music', 'sports', 'education', 'art', 'news', 'other'];

export default function ManageCommunity() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [community, setCommunity] = useState(null);
  const [form, setForm] = useState(null);
  const [reports, setReports] = useState(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const loadCommunity = useCallback(async () => {
    const result = await api(`/chats/communities/${id}`);
    setCommunity(result.data);
    setForm({ name: result.data.name, description: result.data.description || '', category: result.data.category, type: result.data.type });
  }, [id]);

  const loadReports = useCallback(async () => {
    const result = await api(`/chats/communities/${id}/reports?page=${page}&limit=10${status ? `&status=${status}` : ''}`);
    setReports(result);
  }, [id, page, status]);

  useEffect(() => { loadCommunity().catch((err) => setError(err.message)); }, [loadCommunity]);
  const owner = community && (community.owner?._id || community.owner) === user._id;
  useEffect(() => { if (owner) loadReports().catch((err) => setError(err.message)); }, [owner, loadReports]);

  async function save(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await api(`/chats/communities/${id}`, { method: 'PUT', body: form }); await loadCommunity(); setNotice('Community updated.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function updateReport(reportId, nextStatus) {
    setBusy(true); setError('');
    try { await api(`/chats/communities/${id}/reports/${reportId}`, { method: 'PATCH', body: { status: nextStatus } }); await loadReports(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function removeMember(member) {
    if (!window.confirm('Remove this member from the community?')) return;
    setBusy(true); setError('');
    try { await api(`/chats/communities/${id}/remove-member`, { method: 'POST', body: { member } }); await loadCommunity(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function removeCommunity() {
    if (!window.confirm('Delete this community and all its discussions? This cannot be undone.')) return;
    setBusy(true); setError('');
    try { await api(`/chats/communities/${id}`, { method: 'DELETE' }); navigate('/my-communities', { replace: true }); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  return <div className="page narrow"><Link className="back-link" to={`/communities/${id}`}>← Back to community</Link><div className="page-heading"><div><span className="eyebrow">OWNER SETTINGS</span><h1>Manage community<span className="accent">.</span></h1><p>Keep your space welcoming and organized.</p></div></div><Alert>{error}</Alert><Alert tone="success">{notice}</Alert>{!community ? <Spinner /> : !owner ? <Empty title="Owner access required" detail="Only the community owner can manage these settings." /> : <><form className="panel form-stack" onSubmit={save}><h2>Community details</h2><label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label><label>Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} maxLength={500} /></label><div className="form-row"><label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label>Visibility<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="public">Public</option><option value="private">Private</option></select></label></div><button className="button primary" disabled={busy}>Save changes</button></form><section className="manage-section"><div className="section-heading"><div><span className="eyebrow">PEOPLE</span><h2>Members</h2></div><span className="count-badge">{community.members?.length || 0}</span></div><div className="panel list-panel">{community.members?.map((member) => <div className="list-row" key={member._id}><Avatar name={member.name} size="tiny" /><div className="list-main"><strong>{member.name}</strong><span>@{member.username || 'unknown'}</span></div>{member._id !== user._id && <button className="text-button danger-text" disabled={busy} onClick={() => removeMember(member._id)}>Remove</button>}</div>)}</div></section><section className="manage-section"><div className="section-heading"><div><span className="eyebrow">MODERATION</span><h2>Reports</h2></div><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter reports by status"><option value="">All reports</option><option value="pending">Pending</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></div>{reports === null ? <Spinner /> : reports.data?.length ? <><div className="panel list-panel">{reports.data.map((item) => <div className="list-row report-row" key={item._id}><div className="list-main"><strong>{item.targetType} report · {item.status}</strong><p>{item.reason}</p><span>By {item.reporter?.name || 'Unknown User'} · {dateLabel(item.createdAt)}</span></div>{item.status === 'pending' && <div className="row-actions"><button className="button secondary small" disabled={busy} onClick={() => updateReport(item._id, 'resolved')}>Resolve</button><button className="text-button" disabled={busy} onClick={() => updateReport(item._id, 'dismissed')}>Dismiss</button></div>}</div>)}</div><Pagination page={page} totalPages={reports.totalPages} onChange={setPage} /></> : <Empty title="No reports here" detail="Reports from members will appear here." />}</section><div className="panel settings-panel danger-zone"><div><h2>Delete community</h2><p>This removes all its discussions, comments, reports, and media.</p></div><button className="button danger small" disabled={busy} onClick={removeCommunity}>Delete community</button></div></>}</div>;
}

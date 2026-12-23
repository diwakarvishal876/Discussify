import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, dateLabel } from '../lib/api';
import { Alert, Avatar } from '../components/UI';

export default function Profile() {
  const { user, refresh, setUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user.name || '', username: user.username || '', bio: user.bio || '', theme: user.theme || 'light' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setForm({ name: user.name || '', username: user.username || '', bio: user.bio || '', theme: user.theme || 'light' }); }, [user]);
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function save(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { const result = await api('/auth/me', { method: 'PUT', body: form }); setUser(result.data); setNotice('Profile saved.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function toggleNotifications() {
    setBusy(true); setError('');
    try { await api('/user/update_notification_setting', { method: 'PATCH' }); await refresh(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function deleteAccount() {
    if (!window.confirm('Delete your account? This cannot be undone.')) return;
    setBusy(true); setError('');
    try { await api('/auth/me', { method: 'DELETE' }); setUser(null); navigate('/', { replace: true }); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  return <div className="page narrow"><div className="page-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>Your profile<span className="accent">.</span></h1><p>Make this space yours.</p></div></div><div className="profile-summary panel"><Avatar name={user.name} /><div><strong>{user.name}</strong><span>@{user.username} · Joined {dateLabel(user.createdAt)}</span></div></div><Alert>{error}</Alert><Alert tone="success">{notice}</Alert><form className="panel form-stack" onSubmit={save}><h2>Profile details</h2><div className="form-row"><label>Name<input name="name" value={form.name} onChange={update} required /></label><label>Username<input name="username" value={form.username} onChange={update} minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" required /></label></div><label>Email address<input value={user.email || ''} disabled /><small>Email cannot be changed here.</small></label><label>Bio<textarea name="bio" value={form.bio} onChange={update} maxLength={200} rows={3} placeholder="A few words about you" /></label><label>Theme preference<select name="theme" value={form.theme} onChange={update}><option value="light">Light</option><option value="dark">Dark</option></select></label><div className="form-actions"><button className="button primary" disabled={busy}>Save changes ↗</button></div></form><div className="panel settings-panel"><div><h2>Notifications</h2><p>Receive updates when people interact with your posts.</p></div><button className="button secondary small" disabled={busy} onClick={toggleNotifications}>{user.notificationPermission ? 'On — turn off' : 'Off — turn on'}</button></div><div className="panel settings-panel danger-zone"><div><h2>Delete account</h2><p>Your contributions will remain under “Unknown User”. This action cannot be undone.</p></div><button className="button danger small" onClick={deleteAccount} disabled={busy}>Delete account</button></div></div>;
}

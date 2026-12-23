import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { Alert } from '../components/UI';

const categories = ['general', 'technology', 'gaming', 'music', 'sports', 'education', 'art', 'news', 'other'];

export default function CreateCommunity() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', description: '', category: 'general', type: 'public' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { const result = await api('/chats/communities', { method: 'POST', body: form }); navigate(`/communities/${result.data._id}`); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="page form-page"><Link to="/my-communities" className="back-link">← My communities</Link><div className="form-intro"><span className="eyebrow">BUILD YOUR SPACE</span><h1>Start a community<span className="accent">.</span></h1><p>Give your people a place to gather.</p></div><form onSubmit={submit} className="panel form-stack"><Alert>{error}</Alert><label>Community name<input name="name" value={form.name} onChange={update} maxLength={80} required placeholder="e.g. The Curious Collective" /></label><label>Description<textarea name="description" value={form.description} onChange={update} maxLength={500} rows={4} placeholder="What will your community talk about?" /></label><div className="form-row"><label>Category<select name="category" value={form.category} onChange={update}>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label>Visibility<select name="type" value={form.type} onChange={update}><option value="public">Public — anyone can discover it</option><option value="private">Private — invitation only</option></select></label></div><div className="form-actions"><button className="button primary" disabled={busy}>{busy ? 'Creating…' : 'Create community ↗'}</button></div></form></div>;
}

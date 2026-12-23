import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, dateLabel } from '../lib/api';
import { Alert, Avatar, Empty, Spinner } from '../components/UI';

export default function Invitations() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => { const result = await api('/user/invitations'); setItems(result.data); }, []);
  useEffect(() => { load().catch((err) => setError(err.message)); }, [load]);

  async function act(invitation, accept) {
    setBusy(true); setError(''); setNotice('');
    try { await api(accept ? '/user/invitations/accept' : `/user/invitations/${invitation}`, { method: accept ? 'POST' : 'DELETE', body: accept ? { invitation } : undefined }); await load(); setNotice(accept ? 'Invitation accepted. Welcome in!' : 'Invitation declined.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="page narrow"><Link className="back-link" to="/notifications">← Notifications</Link><div className="page-heading"><div><span className="eyebrow">SOMEONE WANTS YOU THERE</span><h1>Invitations<span className="accent">.</span></h1><p>New spaces to be part of.</p></div></div><Alert>{error}</Alert><Alert tone="success">{notice}</Alert>{items === null ? <Spinner /> : items.length ? <div className="panel list-panel">{items.map((item) => <div className="list-row" key={item._id}><Avatar name={item.sender?.name} /><div className="list-main"><p><strong>{item.sender?.name || 'Someone'}</strong> invited you to <strong>{item.community?.name || 'a community'}</strong></p><span>{dateLabel(item.date)}</span></div><div className="row-actions"><button className="button primary small" onClick={() => act(item._id, true)} disabled={busy}>Accept</button><button className="button secondary small" onClick={() => act(item._id, false)} disabled={busy}>Decline</button></div></div>)}</div> : <Empty title="No invitations right now" detail="When someone invites you to a community, you’ll see it here." action={<Link className="button primary" to="/">Explore communities</Link>} />}</div>;
}

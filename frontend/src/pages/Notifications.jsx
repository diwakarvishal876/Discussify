import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, dateLabel } from '../lib/api';
import { Alert, Avatar, Empty, Pagination, Spinner } from '../components/UI';

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await api(`/user/notifications?page=${page}&limit=12`);
    setResult(response);
  }, [page]);

  useEffect(() => { let active = true; setLoading(true); api(`/user/notifications?page=${page}&limit=12`).then((data) => { if (active) setResult(data); }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [page]);

  async function action(path, method) {
    setBusy(true); setError('');
    try { await api(path, { method }); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="page narrow"><div className="page-heading"><div><span className="eyebrow">STAY IN THE LOOP</span><h1>Notifications<span className="accent">.</span></h1><p>{result?.unread || 0} unread updates</p></div><Link className="button secondary" to="/invitations">View invitations ↗</Link></div><Alert>{error}</Alert>{result?.unread > 0 && <button className="text-link action-link" disabled={busy} onClick={() => action('/user/notifications/read', 'PATCH')}>Mark all as read</button>}{loading ? <Spinner /> : result?.data?.length ? <><div className="panel list-panel">{result.data.map((item) => <div className={`list-row ${item.read ? '' : 'unread'}`} key={item._id}><Avatar name={item.triggeredBy?.name} /><div className="list-main"><p>{item.content}</p><span>{dateLabel(item.createdAt)}</span></div><div className="row-actions">{!item.read && <button className="text-button" disabled={busy} onClick={() => action(`/user/notifications/${item._id}/read`, 'PATCH')}>Mark read</button>}<button className="text-button danger-text" disabled={busy} onClick={() => action(`/user/notifications/${item._id}`, 'DELETE')}>Remove</button></div></div>)}</div><Pagination page={page} totalPages={result.totalPages} onChange={setPage} /><button className="text-button danger-text clear-button" disabled={busy} onClick={() => { if (window.confirm('Clear all notifications?')) action('/user/notifications', 'DELETE'); }}>Clear all notifications</button></> : <Empty title="You’re all caught up" detail="New replies, likes, and invitations will show up here." />}</div>;
}

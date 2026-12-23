import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, dateLabel } from '../lib/api';
import { readImage } from '../lib/upload';
import { Alert, Avatar, Empty, Pagination, Spinner } from '../components/UI';
import Discussion from '../components/Discussion';

export default function Community() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [community, setCommunity] = useState(null);
  const [messages, setMessages] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [content, setContent] = useState('');
  const [file, setFile] = useState(null);
  const [invite, setInvite] = useState('');

  const loadCommunity = useCallback(async () => {
    const path = user ? `/chats/communities/${id}` : `/public/communities/${id}`;
    const result = await api(path);
    setCommunity(result.data);
  }, [id, user]);

  const loadMessages = useCallback(async () => {
    const path = user ? `/chats/messages/${id}` : `/public/communities/${id}/messages`;
    const result = await api(`${path}?page=${page}&limit=10`);
    setMessages(result);
  }, [id, page, user]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true); setError(''); setCommunity(null); setMessages(null);
    const detail = user ? `/chats/communities/${id}` : `/public/communities/${id}`;
    const feed = user ? `/chats/messages/${id}` : `/public/communities/${id}/messages`;
    Promise.all([api(detail), api(`${feed}?page=${page}&limit=10`)]).then(([a, b]) => {
      if (active) { setCommunity(a.data); setMessages(b); }
    }).catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, page, user, authLoading]);

  const isMember = Boolean(user && community?.members?.some((member) => (member._id || member) === user._id));
  const isOwner = Boolean(user && (community?.owner?._id || community?.owner) === user._id);

  async function membership(action) {
    setBusy(true); setError(''); setNotice('');
    try { await api(`/chats/communities/${id}/${action}`, { method: 'POST' }); await loadCommunity(); setNotice(action === 'join' ? 'Welcome to the community!' : 'You left the community.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function post(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const media = file ? await readImage(file) : undefined;
      await api('/chats/messages', { method: 'POST', body: { community: id, content: content.trim(), media } });
      setContent(''); setFile(null);
      if (page === 1) await loadMessages(); else setPage(1);
      await loadCommunity();
    }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function sendInvite(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await api('/user/invitations', { method: 'POST', body: { username: invite.trim(), community: id } }); setInvite(''); setNotice('Invitation sent.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (authLoading || loading) return <Spinner label="Opening community…" />;
  if (!community) return <div className="page narrow"><Link className="back-link" to="/">← Explore</Link><Alert>{error || 'Community not found'}</Alert></div>;

  return <div className="page community-page"><Link className="back-link" to="/">← Explore communities</Link><div className="community-banner"><div className="banner-decoration">✳</div><span className="pill">{community.category} · {community.type}</span><h1>{community.name}<span className="accent">.</span></h1><p>{community.description || 'A place for good conversation.'}</p><div className="banner-meta"><span>{community.memberCount ?? community.members?.length ?? 0} members</span><span>{community.messageCount ?? community.messages?.length ?? messages?.total ?? 0} discussions</span><span>Since {dateLabel(community.createdAt)}</span></div></div><div className="community-columns"><div className="feed-column"><div className="feed-heading"><div><span className="eyebrow">THE CONVERSATION</span><h2>Discussions</h2></div><span className="count-badge">{messages?.total || 0}</span></div><Alert>{error}</Alert><Alert tone="success">{notice}</Alert>{isMember && <form className="compose panel" onSubmit={post}><div className="compose-top"><Avatar name={user.name} /><strong>Share something with {community.name}</strong></div><textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={1000} required rows={3} placeholder="What's on your mind?" /><div className="compose-bottom"><label className="attach-label">＋ Image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label><span>{file?.name || `${content.length}/1000`}</span><button className="button primary small" disabled={busy || !content.trim()}>Post discussion ↗</button></div></form>}{messages?.data?.length ? <div className="discussion-list">{messages.data.map((message) => <Discussion key={message._id} message={message} communityId={id} isMember={isMember} onChanged={loadMessages} />)}<Pagination page={page} totalPages={messages.totalPages} onChange={setPage} /></div> : <Empty title="No discussions yet" detail={isMember ? 'Start the first conversation here.' : 'Join to start a conversation.'} />}</div><aside className="community-sidebar"><div className="panel side-panel"><span className="eyebrow">ABOUT THIS SPACE</span><h3>A little more about us</h3><p>{community.description || 'A welcoming place to talk about what matters to you.'}</p>{community.type === 'public' && (user ? isMember ? !isOwner && <button className="button secondary full" disabled={busy} onClick={() => membership('leave')}>Leave community</button> : <button className="button primary full" disabled={busy} onClick={() => membership('join')}>Join community ↗</button> : <Link className="button primary full" to="/login">Log in to join ↗</Link>)}{community.type === 'private' && !isMember && <p className="muted">Invitation required to join.</p>}</div>{isMember && <div className="panel side-panel"><span className="eyebrow">BRING SOMEONE IN</span><h3>Invite a friend</h3><form onSubmit={sendInvite} className="form-stack compact"><label>Username<input value={invite} onChange={(e) => setInvite(e.target.value)} required placeholder="their_username" /></label><button className="button secondary full" disabled={busy}>Send invitation</button></form></div>}{isOwner && <div className="panel side-panel"><span className="eyebrow">COMMUNITY OWNER</span><h3>Manage your space</h3><p>Review reports from the community settings.</p><Link className="text-link" to={`/communities/${id}/manage`}>Open settings →</Link></div>}</aside></div></div>;
}

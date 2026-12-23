import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, dateLabel } from '../lib/api';
import { Alert, Avatar, Pagination, Spinner } from './UI';

export default function Discussion({ message, communityId, isMember, onChanged }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [comments, setComments] = useState(null);
  const [content, setContent] = useState('');
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadComments(nextPage = page) {
    const path = user ? `/chats/comments/${message._id}` : `/public/messages/${message._id}/comments`;
    const result = await api(`${path}?page=${nextPage}&limit=10`);
    setComments(result);
  }

  useEffect(() => {
    if (!open) return;
    let active = true;
    const path = user ? `/chats/comments/${message._id}` : `/public/messages/${message._id}/comments`;
    api(`${path}?page=${page}&limit=10`).then((result) => { if (active) setComments(result); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [open, page, message._id, user]);

  async function submitComment(event) {
    event.preventDefault(); setError(''); setNotice(''); setBusy(true);
    try { await api('/chats/comments', { method: 'POST', body: { message: message._id, content: content.trim() } }); setContent(''); setPage(1); await loadComments(1); onChanged(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function saveMessage(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await api(`/chats/messages/${message._id}`, { method: 'PUT', body: { content: draft.trim() } }); setEdit(false); onChanged(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function deleteMessage() {
    if (!window.confirm('Delete this discussion and its comments?')) return;
    setBusy(true); setError('');
    try { await api(`/chats/messages/${message._id}`, { method: 'DELETE' }); onChanged(); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  async function submitReport(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await api('/chats/reports', { method: 'POST', body: { targetType: 'message', target: message._id, reason: reason.trim() } }); setReport(false); setReason(''); setNotice('Report sent to the community owner.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <article className="discussion panel">
    <div className="discussion-top"><Avatar name={message.user?.name} /><div><strong>{message.user?.name || 'Unknown User'}</strong><span>{message.user?.username ? `@${message.user.username} · ` : ''}{dateLabel(message.createdAt)}</span></div></div>
    {edit ? <form onSubmit={saveMessage} className="inline-form"><textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} required rows={3} /><div><button className="button primary small" disabled={busy}>Save</button><button type="button" className="text-button" onClick={() => setEdit(false)}>Cancel</button></div></form> : <p className="discussion-content">{message.content}</p>}
    {message.media?.length > 0 && <div className="attachments">{message.media.map((media) => media.mimeType?.startsWith('image/') ? <a key={media._id} href={media.url} target="_blank" rel="noreferrer"><img src={media.url} alt={media.name} loading="lazy" /></a> : <a className="file-attachment" key={media._id} href={media.url} target="_blank" rel="noreferrer">↧ {media.name}</a>)}</div>}
    <div className="discussion-actions"><button className="text-button" onClick={() => setOpen(!open)}>↳ {message.commentCount} comments</button>{user && <>{user._id === message.user?._id && <><button className="text-button" onClick={() => setEdit(true)}>Edit</button><button className="text-button danger-text" onClick={deleteMessage} disabled={busy}>Delete</button></>}<button className="text-button" onClick={() => setReport(!report)}>Report</button></>}</div>
    <Alert>{error}</Alert><Alert tone="success">{notice}</Alert>
    {report && <form className="inline-form" onSubmit={submitReport}><label>Why are you reporting this?<textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required rows={2} /></label><button className="button secondary small" disabled={busy}>Send report</button></form>}
    {open && <div className="comments-section"><h4>Conversation</h4>{!comments ? <Spinner label="Loading comments…" /> : comments.data?.length ? <>{comments.data.map((comment) => <Comment key={comment._id} comment={comment} canInteract={isMember} onChanged={() => loadComments()} />)}<Pagination page={page} totalPages={comments.totalPages} onChange={setPage} /></> : <p className="muted">No comments yet. Be the first to reply.</p>}{isMember ? <form className="comment-form" onSubmit={submitComment}><input value={content} onChange={(e) => setContent(e.target.value)} maxLength={500} required placeholder="Add to the conversation…" /><button className="button primary small" disabled={busy || !content.trim()}>Reply</button></form> : !user ? <p className="muted"><Link to="/login">Log in</Link> to join the conversation.</p> : <p className="muted">Join this community to comment.</p>}</div>}
  </article>;
}

function Comment({ comment, canInteract, onChanged }) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(Boolean(comment.likedByMe));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(comment.content);

  async function toggleLike() {
    setBusy(true); setError('');
    try { await api('/chats/likes', { method: liked ? 'DELETE' : 'POST', body: { comment: comment._id } }); setLiked(!liked); onChanged(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function save(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { await api(`/chats/comments/${comment._id}`, { method: 'PUT', body: { content: draft.trim() } }); setEdit(false); onChanged(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm('Delete this comment?')) return;
    setBusy(true); setError('');
    try { await api(`/chats/comments/${comment._id}`, { method: 'DELETE' }); onChanged(); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  return <div className="comment"><Avatar name={comment.user?.name} size="tiny" /><div className="comment-body"><div className="comment-meta"><strong>{comment.user?.name || 'Unknown User'}</strong><span>{dateLabel(comment.createdAt)}</span></div>{edit ? <form className="inline-form" onSubmit={save}><textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} required rows={2} /><button className="button primary small" disabled={busy}>Save</button><button type="button" className="text-button" onClick={() => setEdit(false)}>Cancel</button></form> : <p>{comment.content}</p>}<div className="comment-actions"><button className="text-button" onClick={toggleLike} disabled={!canInteract || busy} aria-label={liked ? 'Unlike comment' : 'Like comment'}>{liked ? '♥' : '♡'} {comment.likeCount}</button>{user?._id === comment.user?._id && <><button className="text-button" onClick={() => setEdit(true)}>Edit</button><button className="text-button danger-text" onClick={remove}>Delete</button></>}</div><Alert>{error}</Alert></div></div>;
}

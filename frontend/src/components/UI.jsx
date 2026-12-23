import { Link } from 'react-router-dom';
import { dateLabel, initials } from '../lib/api';

export function Alert({ children, tone = 'error' }) {
  return children ? <div className={`alert ${tone}`} role="status">{children}</div> : null;
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="loading" role="status"><span className="loader" />{label}</div>;
}

export function Empty({ title, detail, action }) {
  return <div className="empty"><div className="empty-mark">✦</div><h3>{title}</h3><p>{detail}</p>{action}</div>;
}

export function Avatar({ name, size = 'normal' }) {
  return <span className={`avatar ${size}`} aria-hidden="true">{initials(name)}</span>;
}

export function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return <div className="pagination">
    <button className="button secondary small" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Previous</button>
    <span>Page {page} of {totalPages}</span>
    <button className="button secondary small" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next →</button>
  </div>;
}

export function CommunityCard({ community }) {
  const palette = ['lilac', 'peach', 'mint', 'blue'];
  const color = palette[(community.name || '').length % palette.length];
  return <Link className="community-card" to={`/communities/${community._id}`}>
    <div className={`community-art ${color}`}><span>{initials(community.name)}</span><b>↗</b></div>
    <div className="community-card-body">
      <div className="eyebrow">{community.category || 'general'} · {community.type || 'public'}</div>
      <h3>{community.name}</h3>
      <p>{community.description || 'A place to share ideas and find your people.'}</p>
      <div className="card-meta"><span>{community.discussionCount ?? community.messages?.length ?? 0} discussions</span><span>Created {dateLabel(community.createdAt)}</span></div>
    </div>
  </Link>;
}

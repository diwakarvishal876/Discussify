import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, query } from '../lib/api';
import { Alert, CommunityCard, Empty, Pagination, Spinner } from '../components/UI';

export default function MyCommunities() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api(`/chats/communities${query({ page, limit: 9 })}`, { signal: controller.signal })
      .then(setResult).catch((err) => { if (err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page]);

  return <div className="page"><div className="page-heading"><div><span className="eyebrow">YOUR SPACES</span><h1>My communities<span className="accent">.</span></h1><p>The places you belong, all in one place.</p></div><Link className="button primary" to="/create-community">+ New community</Link></div><Alert>{error}</Alert>{loading ? <Spinner /> : result?.data?.length ? <><div className="community-grid">{result.data.map((item) => <CommunityCard community={item} key={item._id} />)}</div><Pagination page={page} totalPages={result.totalPages} onChange={setPage} /></> : <Empty title="No communities yet" detail="Explore what others are discussing or create a space of your own." action={<Link className="button primary" to="/">Explore communities</Link>} />}</div>;
}

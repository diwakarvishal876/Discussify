import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, query } from '../lib/api';
import { Alert, CommunityCard, Empty, Pagination, Spinner } from '../components/UI';

const categories = ['all', 'general', 'technology', 'gaming', 'music', 'sports', 'education', 'art', 'news', 'other'];

export default function Discover() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setPage(1); }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api(`/public/communities${query({ search: term, category: category === 'all' ? '' : category, sort, page, limit: 9 })}`, { signal: controller.signal })
      .then(setResult)
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [term, category, sort, page]);

  return <>
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-copy">
          <span className="pill">A space for every conversation</span>
          <h1>Find your people.<br /><em>Start talking.</em></h1>
          <p>Discover communities built around the things you care about. Share your thoughts, ask questions, and stay curious together.</p>
          <div className="hero-actions"><a href="#explore" className="button dark">Explore communities <span>↗</span></a>{!user && <Link className="button light" to="/signup">Create an account</Link>}</div>
        </div>
        <div className="hero-visual" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="hero-bubble bubble-a">What are you into? <span>✦</span></div><div className="hero-bubble bubble-b">Let's talk about it <span>↗</span></div><div className="hero-sticker">hello<span>!</span></div></div>
      </div>
    </section>
    <section className="page explore" id="explore">
      <div className="section-heading"><div><div className="eyebrow">EXPLORE THE CONVERSATION</div><h2>Communities for every curiosity<span className="accent">.</span></h2></div><p>Find a space that feels like yours.</p></div>
      <div className="filters"><label className="search-field"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search communities..." maxLength={100} aria-label="Search communities" /></label><select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} aria-label="Sort communities"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="active">Most discussions</option></select></div>
      <div className="category-list" aria-label="Filter by category">{categories.map((item) => <button key={item} className={`category ${category === item ? 'selected' : ''}`} onClick={() => { setCategory(item); setPage(1); }}>{item}</button>)}</div>
      <Alert>{error}</Alert>
      {loading ? <Spinner label="Finding communities…" /> : result?.data?.length ? <><div className="community-grid">{result.data.map((item) => <CommunityCard key={item._id} community={item} />)}</div><Pagination page={page} totalPages={result.totalPages} onChange={setPage} /></> : <Empty title="No communities found" detail="Try another search or category." />}
    </section>
    <section className="bottom-cta"><div><span className="eyebrow">YOUR NEXT CONVERSATION AWAITS</span><h2>Have something to share?</h2><p>Bring people together around a topic you love.</p></div><Link className="button light" to={user ? '/create-community' : '/signup'}>Start a community ↗</Link></section>
  </>;
}

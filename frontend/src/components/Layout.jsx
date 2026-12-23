import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './UI';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function signOut() {
    try { await logout(); navigate('/'); }
    catch (err) { setError(err.message); }
  }

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" to="/"><span className="brand-mark">d<span>.</span></span><span>discussify</span></Link>
        <nav className="topnav" aria-label="Main navigation">
          <NavLink to="/" end>Explore</NavLink>
          {user && <NavLink to="/my-communities">My communities</NavLink>}
        </nav>
        <div className="top-actions">
          {user ? <>
            <Link to="/create-community" className="button primary small">+ Create</Link>
            <Link to="/notifications" className="icon-button" aria-label="Notifications">♧</Link>
            <Link to="/profile" className="user-chip"><Avatar name={user.name} size="tiny" /><span>{user.name}</span></Link>
            <button className="text-button signout" onClick={signOut}>Log out</button>
          </> : <><Link to="/login" className="text-button">Log in</Link><Link to="/signup" className="button primary small">Join Discussify</Link></>}
        </div>
      </div>
      {error && <div className="header-error" role="alert">{error}</div>}
    </header>
    <main><Outlet /></main>
    <footer className="footer"><span>discussify<span className="accent">.</span></span><span>Good conversations start here.</span><span>© {new Date().getFullYear()} Discussify</span></footer>
  </div>;
}

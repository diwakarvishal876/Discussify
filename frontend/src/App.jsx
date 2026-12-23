import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Spinner } from './components/UI';
import Layout from './components/Layout';
import Discover from './pages/Discover';
import Community from './pages/Community';
import AuthPage from './pages/AuthPage';
import MyCommunities from './pages/MyCommunities';
import CreateCommunity from './pages/CreateCommunity';
import Notifications from './pages/Notifications';
import Invitations from './pages/Invitations';
import Profile from './pages/Profile';
import ManageCommunity from './pages/ManageCommunity';

function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner label="Checking your session…" />;
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

export default function App() {
  return <Routes>
    <Route element={<Layout />}>
      <Route index element={<Discover />} />
      <Route path="communities/:id" element={<Community />} />
      <Route path="communities/:id/manage" element={<Protected><ManageCommunity /></Protected>} />
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="signup" element={<AuthPage mode="signup" />} />
      <Route path="forgot-password" element={<AuthPage mode="forgot" />} />
      <Route path="reset-password" element={<AuthPage mode="reset" />} />
      <Route path="my-communities" element={<Protected><MyCommunities /></Protected>} />
      <Route path="create-community" element={<Protected><CreateCommunity /></Protected>} />
      <Route path="notifications" element={<Protected><Notifications /></Protected>} />
      <Route path="invitations" element={<Protected><Invitations /></Protected>} />
      <Route path="profile" element={<Protected><Profile /></Protected>} />
      <Route path="*" element={<div className="page narrow empty"><h1>Page not found</h1><p>That address does not exist.</p></div>} />
    </Route>
  </Routes>;
}

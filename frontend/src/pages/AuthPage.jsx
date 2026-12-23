import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Alert } from '../components/UI';

const copy = {
  login: { eyebrow: 'WELCOME BACK', title: 'Good to see you again.', detail: 'Your conversations are waiting.' },
  signup: { eyebrow: 'JOIN THE CONVERSATION', title: 'Make yourself at home.', detail: 'Create an account and find your people.' },
  forgot: { eyebrow: 'ACCOUNT RECOVERY', title: 'Reset your password.', detail: 'We’ll send a reset link if the address is registered.' },
  reset: { eyebrow: 'ACCOUNT RECOVERY', title: 'Choose a new password.', detail: 'Use the link from your email to finish resetting it.' }
};

export default function AuthPage({ mode }) {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', username: '', email: params.get('email') || '', password: '', otp: '', token: params.get('token') || '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [otpSent, setOtpSent] = useState(false);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function sendOtp() {
    setError(''); setNotice(''); setBusy(true);
    try { const result = await api('/auth/send-otp', { method: 'POST', body: { email: form.email.trim() } }); setOtpSent(true); setNotice(result.message); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'login') {
        await login(form.email.trim(), form.password);
        navigate(location.state?.from || '/my-communities', { replace: true });
      } else if (mode === 'signup') {
        await api('/auth/signup', { method: 'POST', body: { name: form.name.trim(), username: form.username.trim(), email: form.email.trim(), password: form.password, otp: form.otp.trim() } });
        navigate('/login', { replace: true, state: { message: 'Account created. Log in to get started.' } });
      } else if (mode === 'forgot') {
        const result = await api('/auth/forgot-password', { method: 'POST', body: { email: form.email.trim() } });
        setNotice(result.message);
      } else {
        await api('/auth/reset-password', { method: 'POST', body: { email: form.email.trim(), token: form.token.trim(), password: form.password } });
        navigate('/login', { replace: true, state: { message: 'Password reset. You can log in now.' } });
      }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="auth-wrap"><div className="auth-art"><span className="pill">The conversation starts here</span><div className="auth-art-quote">“The best ideas begin with a good conversation.”</div><div className="auth-art-shape">✳</div><p>Find your people. Share what matters.</p></div><div className="auth-content"><div className="auth-panel"><span className="eyebrow">{copy[mode].eyebrow}</span><h1>{copy[mode].title}</h1><p className="auth-detail">{copy[mode].detail}</p>{user && mode === 'login' && <Alert tone="success">You’re already logged in. <Link to="/my-communities">Go to your communities</Link>.</Alert>}<Alert>{error}</Alert><Alert tone="success">{notice || location.state?.message}</Alert><form onSubmit={submit} className="form-stack">
    {mode === 'signup' && <div className="form-row"><label>Your name<input name="name" value={form.name} onChange={update} required autoComplete="name" placeholder="Your name" /></label><label>Username<input name="username" value={form.username} onChange={update} required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" autoComplete="username" placeholder="your_handle" /></label></div>}
    <label>Email address<input name="email" type="email" value={form.email} onChange={update} required autoComplete="email" placeholder="you@example.com" /></label>
    {(mode === 'login' || mode === 'signup' || mode === 'reset') && <label>{mode === 'reset' ? 'New password' : 'Password'}<input name="password" type="password" value={form.password} onChange={update} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Enter your password" /></label>}
    {mode === 'signup' && <div className="verification"><label>Verification code<input name="otp" value={form.otp} onChange={update} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6-digit code" /></label><button type="button" className="button secondary" onClick={sendOtp} disabled={busy || !form.email.trim()}>{otpSent ? 'Resend code' : 'Send code'}</button></div>}
    {mode === 'reset' && <label>Reset token<input name="token" value={form.token} onChange={update} required placeholder="Token from your email link" /></label>}
    {mode === 'login' && <Link className="forgot-link" to="/forgot-password">Forgot password?</Link>}
    <button className="button primary full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in ↗' : mode === 'signup' ? 'Create account ↗' : mode === 'forgot' ? 'Send reset link ↗' : 'Reset password ↗'}</button>
  </form><div className="auth-switch">{mode === 'login' ? <>New here? <Link to="/signup">Create an account</Link></> : mode === 'signup' ? <>Already have an account? <Link to="/login">Log in</Link></> : <Link to="/login">← Back to log in</Link>}</div></div></div></div>;
}

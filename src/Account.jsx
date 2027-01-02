import { useState } from 'react';
import { region, REGIONS } from '../shared/region.js';
import { Penny } from './Friendly.jsx';
import { changePassword, deleteAccount, forgotPassword, keepRegion, resetPassword, signIn, signUp } from './api.js';

const Field = ({ label, hint, ...p }) => <label className="field"><span>{label}</span><input required {...p} />{hint && <small>{hint}</small>}</label>;
const NEW = { type: 'password', name: 'new-password', autoComplete: 'new-password', minLength: 10, maxLength: 128, hint: 'At least 10 characters. A few random words work well.' };

function Form({ button, go, children }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); const f = e.currentTarget; setBusy(true); setErr('');
    try { await go(Object.fromEntries(new FormData(f)), f); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return <form className="stack" onSubmit={submit}>{children}{err && <p className="alert" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? 'One moment' : button}</button></form>;
}

export default function Account({ status, why, entered, left, leave, forget, busy, country, signOut }) {
  const query = new URLSearchParams(location.search); const token = query.get('token');
  const [view, setView] = useState(token ? 'reset' : status.user ? 'me' : why ? 'up' : 'in'); const [note, setNote] = useState(query.get('error') ? 'That link has expired or was already used. Please ask for a new one.' : '');
  const show = (v, n = '') => { setView(v); setNote(n); if (location.search) history.replaceState(null, '', '/'); };
  const place = <label className="field"><span>Country</span><select value={region().id} disabled={!!busy} onChange={(e) => country(e.target.value)}>{Object.values(REGIONS).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><small>Sets the shops and money you see.</small></label>;
  const tell = note && <p className="notice" role="status">{note}</p>;

  if (view === 'reset') return <section className="account"><Penny size={84} /><h1>Choose a new password</h1>{tell}<Form button="Save password" go={async (f) => { await resetPassword(token, f['new-password']); show('in', 'Your password is changed. Please sign in.'); }}><Field label="New password" {...NEW} /></Form></section>;

  if (status.user) return <section className="account"><Penny size={84} /><h1>Hi {status.user.name}!</h1><p className="lead">{status.user.email}</p>{tell}
    <div className="stack">{place}</div>
    <h2>Your banks</h2>{status.linked ? <><p>{status.banks > 1 ? `${status.banks} connected` : 'Connected'}, read only. We disconnect it for you after 90 days without a visit.</p><button className="btn ghost" disabled={!!busy} onClick={leave}>{status.banks > 1 ? 'Disconnect all and delete bank data' : 'Disconnect and delete bank data'}</button></> : <p>No bank is connected.</p>}
    {status.statement && <><p>We also keep the totals from your bank statement, and delete them after 90 days without a visit.</p><button className="btn ghost" disabled={!!busy} onClick={forget}>Delete my statement results</button></>}
    <h2>Change password</h2><Form button="Change password" go={async (f, el) => { await changePassword(f['current-password'], f['new-password']); el.reset(); setNote('Your password is changed. Other devices were signed out.'); scrollTo(0, 0); }}>
      <Field label="Current password" type="password" name="current-password" autoComplete="current-password" /><Field label="New password" {...NEW} /></Form>
    <h2>Sign out</h2><button className="btn ghost" disabled={!!busy} onClick={signOut}>Sign out</button>
    <details><summary>Delete my account</summary><p>This disconnects your bank and permanently removes your account, results and progress.</p>
      <Form button="Delete my account forever" go={async (f) => { await deleteAccount(f['delete-password']); await left(); }}><Field label="Password" type="password" name="delete-password" autoComplete="current-password" /></Form></details></section>;

  if (view === 'forgot') return <section className="account"><Penny size={84} /><h1>Reset your password</h1>{tell}{status.email
    ? <Form button="Email me a link" go={async (f) => { await forgotPassword(f.email); show('in', 'If that address has an account, a link is on its way.'); }}><Field label="Email" type="email" name="email" autoComplete="email" /></Form>
    : <p>Password reset emails are not switched on yet.</p>}<button className="link" onClick={() => show('in')}>Back to sign in</button></section>;

  if (view === 'up') return <section className="account"><Penny size={84} /><h1>Let’s get you set up</h1><p className="lead">{why || 'Save your progress and learn from your own spending.'}</p>{tell}
    <Form button="Create account" go={async (f) => { const r = await signUp(f.name.trim(), f.email, f['new-password']); if (r.token) await entered(f.country); else { await keepRegion(f.country); show('in', 'Almost done. Open the link we emailed you, then sign in.'); } }}>
      <Field label="First name" name="name" autoComplete="given-name" maxLength={60} /><Field label="Email" type="email" name="email" autoComplete="email" /><Field label="Password" {...NEW} />
      <label className="field"><span>Country</span><select name="country" defaultValue={region().id}>{Object.values(REGIONS).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><small>Our best guess. It sets your shops and money, and you can change it later in your account.</small></label></Form>
    <p>Already have an account? <button className="link" onClick={() => show('in')}>Sign in</button></p></section>;

  return <section className="account"><Penny size={84} /><h1>Welcome back</h1>{why && <p className="lead">{why}</p>}{tell}
    <Form button="Sign in" go={async (f) => { await signIn(f.email, f.password); await entered(); }}>
      <Field label="Email" type="email" name="email" autoComplete="email" /><Field label="Password" type="password" name="password" autoComplete="current-password" /></Form>
    <button className="link" onClick={() => show('forgot')}>Forgot your password?</button><p>New here? <button className="link" onClick={() => show('up')}>Create an account</button></p><div className="stack aside">{place}</div></section>;
}

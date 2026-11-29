import React, { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, LogIn, Mail } from 'lucide-react';
import Field from '../components/ui/Field';
import Button from '../components/ui/Button';
import { normEmail } from '../lib/authApi';
import { addAccountSignIn, finishAddAccount, cancelAddAccount } from '../lib/accounts';
import Captcha from '../components/Captcha';
import LoginCode from '../components/LoginCode';

export default function AddAccount() {
  const [sp] = useSearchParams();
  const [f, setF] = useState({ email: normEmail(sp.get('email')), password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [cap, setCap] = useState('');
  const capRef = useRef(null);
  const [step, setStep] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!f.email.trim() || !f.password) return setErr('Enter the email and password.');
    if (!cap) return setErr('Complete the security check.');
    setBusy(true);
    const r = await addAccountSignIn(f.email, f.password, cap);
    if (r.needsCode) { setBusy(false); setStep({ email: normEmail(f.email), ticket: r.ticket }); return; }
    if (!r.ok) { setBusy(false); if (capRef.current) capRef.current.reset(); setErr(r.code === 'unconfirmed' ? 'That email is not verified yet. Verify it first, then add it here.' : r.error); }
  };

  if (step) {
    return (
      <section className="glass card ac-add">
        <h2>Check your email</h2>
        <p className="note">Enter the 6-digit code we sent to {step.email}.</p>
        <LoginCode email={step.email} ticket={step.ticket} onDone={finishAddAccount} onBack={() => { cancelAddAccount(); setStep(null); }} />
      </section>
    );
  }
  return (
    <section className="glass card ac-add">
      <h2>Add account</h2>
      <p className="note">Sign in with another account. Switch between accounts any time from the account menu.</p>
      {err ? <div className="alert err" role="alert">{err}</div> : null}
      <form onSubmit={submit} noValidate>
        <Field icon={Mail} label="Email Address" required type="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
        <Field icon={Lock} label="Password" required type="password" placeholder="Enter the password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" />
        <Captcha ref={capRef} onToken={setCap} />
        <Button type="submit" block loading={busy} disabled={!cap} icon={LogIn}>Sign in</Button>
      </form>
      <Link className="btn btn-secondary btn-sm" to="/home">Cancel</Link>
    </section>
  );
}

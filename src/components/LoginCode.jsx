import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Button from './ui/Button';
import Captcha from './Captcha';
import { sendLoginCode, verifyLoginCode } from '../lib/authApi';

export default function LoginCode({ email, ticket, onDone, onBack }) {
  const capRef = useRef(null);
  const sending = useRef(false);
  const [tok, setTok] = useState('');
  const [want, setWant] = useState(true);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    if (!want || !tok || sending.current) return;
    sending.current = true;
    setWant(false);
    setErr('');
    sendLoginCode(email, ticket, tok).then((r) => {
      if (capRef.current) capRef.current.reset();
      sending.current = false;
      if (r.ok) { setSent(true); setWait(60); } else setErr(r.error);
    });
  }, [want, tok, email, ticket]);

  const verify = async (c) => {
    setBusy(true);
    setErr('');
    const r = await verifyLoginCode(email, c, ticket);
    setBusy(false);
    if (!r.ok) { setErr(r.error); setCode(''); return; }
    if (onDone) onDone();
  };
  const change = (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(v);
    if (v.length === 6) verify(v);
  };

  return (
    <>
      {err ? <div className="alert err" role="alert">{err}</div> : null}
      {sent ? <div className="alert info" role="status">{'Code sent to ' + email + '. Check your inbox and Spam.'}</div> : null}
      {!sent && !err ? <div className="alert info" role="status">Sending your code...</div> : null}
      <input className="otp-input" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} placeholder="000000" aria-label="Verification code" value={code} onChange={change} disabled={busy} />
      <Captcha ref={capRef} onToken={setTok} quiet />
      <Button type="button" variant="secondary" block icon={RefreshCw} disabled={wait > 0 || busy || !tok} onClick={() => setWant(true)}>{wait > 0 ? 'Resend code in ' + wait + 's' : 'Resend code'}</Button>
      <Button type="button" variant="ghost" block onClick={onBack}>Use a different account</Button>
    </>
  );
}

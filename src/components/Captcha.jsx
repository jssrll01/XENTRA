import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

const KEY = String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loader = null;

function load() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => {
        let n = 0;
        const wait = () => {
          if (window.turnstile) resolve(window.turnstile);
          else if (n++ > 40) { loader = null; reject(new Error('load')); } else setTimeout(wait, 100);
        };
        wait();
      };
      s.onerror = () => { loader = null; reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }
  return loader;
}

const hint = (c) => {
  const x = String(c || '');
  if (x.indexOf('1102') === 0 || x.indexOf('110200') === 0) return 'This domain is not in the Turnstile hostname list.';
  if (x.indexOf('1101') === 0 || x.indexOf('4000') === 0) return 'The site key is invalid.';
  return 'Reload the page and try again.';
};

const Captcha = forwardRef(function Captcha({ onToken, quiet }, ref) {
  const box = useRef(null);
  const wid = useRef(null);
  const cb = useRef(onToken);
  const [err, setErr] = useState('');
  cb.current = onToken;
  useImperativeHandle(ref, () => ({
    reset() {
      cb.current('');
      try { if (window.turnstile && wid.current != null) window.turnstile.reset(wid.current); } catch (e) { /* ignore */ }
    },
  }), []);
  useEffect(() => {
    if (!KEY) return undefined;
    let dead = false;
    load().then((t) => {
      if (dead || !box.current) return;
      try {
        wid.current = t.render(box.current, {
          sitekey: KEY,
          theme: 'auto',
          appearance: quiet ? 'interaction-only' : 'always',
          callback: (tok) => { setErr(''); cb.current(tok); },
          'expired-callback': () => cb.current(''),
          'error-callback': (c) => { cb.current(''); setErr('Security check error ' + c + '. ' + hint(c)); return true; },
        });
      } catch (e) { setErr('Security check could not start. Reload the page.'); }
    }).catch(() => { if (!dead) setErr('Security check could not load. Check your connection and reload.'); });
    return () => {
      dead = true;
      try { if (window.turnstile && wid.current != null) window.turnstile.remove(wid.current); } catch (e) { /* ignore */ }
      wid.current = null;
    };
  }, [quiet]);
  if (!KEY) return <div className="alert err" role="alert">Security check is not configured. Sign-in is unavailable.</div>;
  return (
    <div className="captcha">
      <div ref={box} />
      {err ? <div className="alert err" role="alert">{err}</div> : null}
    </div>
  );
});

export default Captcha;

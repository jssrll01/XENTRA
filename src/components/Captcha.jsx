import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LEN = 5;
const W = 150;
const H = 52;

const rnd = (n) => {
  const a = new Uint32Array(1);
  window.crypto.getRandomValues(a);
  return a[0] % n;
};
const rf = (min, max) => min + (rnd(1000) / 1000) * (max - min);
const makeCode = () => Array.from({ length: LEN }, () => CHARS[rnd(CHARS.length)]).join('');

function draw(canvas, code) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#e9edf5';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = 'rgba(37,99,235,' + rf(0.25, 0.6) + ')';
    g.lineWidth = rf(1, 2);
    g.beginPath();
    g.moveTo(rf(0, W), rf(0, H));
    g.lineTo(rf(0, W), rf(0, H));
    g.stroke();
  }
  const step = W / (LEN + 0.6);
  for (let i = 0; i < code.length; i++) {
    g.save();
    g.translate(step * (i + 0.8), H / 2 + rf(-4, 4));
    g.rotate(rf(-0.35, 0.35));
    g.font = '700 ' + Math.round(rf(26, 32)) + 'px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = i % 2 ? '#1e3a8a' : '#0f172a';
    g.fillText(code[i], 0, 0);
    g.restore();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(15,23,42,' + rf(0.1, 0.4) + ')';
    g.fillRect(rf(0, W), rf(0, H), 2, 2);
  }
}

// Same typed-code check as XMARKET. onToken gets a non-empty value only once the typed code matches.
const Captcha = forwardRef(function Captcha({ onToken, quiet }, ref) {
  const canvas = useRef(null);
  const code = useRef('');
  const cb = useRef(onToken);
  const [val, setVal] = useState('');
  const [bad, setBad] = useState(false);
  cb.current = onToken;

  const fresh = useCallback(() => {
    code.current = makeCode();
    if (canvas.current) draw(canvas.current, code.current);
    setVal('');
    setBad(false);
    cb.current('');
  }, []);

  useImperativeHandle(ref, () => ({ reset: fresh }), [fresh]);

  useEffect(() => {
    if (quiet) { cb.current('local'); return undefined; }
    fresh();
    return undefined;
  }, [quiet, fresh]);

  if (quiet) return null;

  const change = (e) => {
    const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LEN);
    setVal(v);
    setBad(false);
    if (v.length < LEN) { cb.current(''); return; }
    if (v === code.current) cb.current('local');
    else { setBad(true); fresh(); setBad(true); }
  };

  return (
    <div className="captcha captcha-local">
      <div className="cap-title"><ShieldCheck size={16} /> Security check: type the code</div>
      <div className="cap-row">
        <canvas ref={canvas} className="cap-img" style={{ width: W, height: H }} aria-label="Security code image" />
        <button type="button" className="cap-refresh" onClick={fresh} aria-label="New code"><RefreshCw size={18} /></button>
        <input className="cap-input" value={val} onChange={change} placeholder="CODE" maxLength={LEN} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label="Type the code from the image" />
      </div>
      {bad ? <div className="alert err" role="alert">That code did not match. Try the new one.</div> : null}
    </div>
  );
});

export default Captcha;

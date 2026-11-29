import { ask } from '../lib/dialog';
import React, { useCallback, useEffect, useState } from 'react';
import Select from '../components/ui/Select';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, CircleDot, Database, Info, KeyRound, Lock, LogOut, Palette, Pencil, ShieldCheck, Smartphone, Trash2, Check, X } from 'lucide-react';
import Avatar from '../components/ui/Avatar';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { useAuth } from '../lib/auth';
import { useProfile } from '../lib/profile';
import { getMyPresence, setPresence, listDevices, removeDevice, listTrustedDevices, revokeTrustedDevice } from '../lib/api';
import { ago, fullName } from '../lib/format';
import { pushSupported, currentSub, enablePush, disablePush } from '../lib/push';
import { getTheme, applyTheme } from '../lib/theme';

import PrivacyPanel from '../components/PrivacyPanel';
import { Eye as EyeIcon } from 'lucide-react';
import { sendResetCode, verifyRecovery, setNewPassword, deviceId } from '../lib/authApi';
const STATES = [['online', 'Online'], ['dnd', 'Do not disturb'], ['invisible', 'Invisible']];
const HOURS = [['0', 'Never clears'], ['1', '1 hour'], ['4', '4 hours'], ['24', '24 hours']];
const THEMES = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];

function Row({ icon: Icon, title, sub, id, open, setOpen, tag, children }) {
  const on = open === id;
  return (
    <div className="sx-item">
      <button type="button" className="sx-row" aria-expanded={on} onClick={() => setOpen(on ? '' : id)}>
        <span className="sx-ic"><Icon size={22} /></span>
        <span className="sx-txt"><b>{title}</b><span>{sub}</span></span>
        {tag ? <span className="sx-tag">{tag}</span> : null}
        <ChevronRight size={20} className={'sx-chev' + (on ? ' on' : '')} />
      </button>
      {on ? <div className="sx-panel">{children}</div> : null}
    </div>
  );
}

export default function Settings() {
  const { signOut } = useAuth();
  const { profile } = useProfile();
  const [open, setOpen] = useState('');
  const [st, setSt] = useState(null);
  const [text, setText] = useState('');
  const [hrs, setHrs] = useState('0');
  const [dev, setDev] = useState(null);
  const [td, setTd] = useState(null);
  const [pw, setPw] = useState('');
  const [pwStep, setPwStep] = useState(0);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [theme, setTheme] = useState(getTheme());
  const name = fullName(profile);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([getMyPresence(), listDevices()]);
    if (!a.ok || !b.ok) { setErr(a.ok ? b.error : a.error); return; }
    setSt(a.data.status); setExpAt(a.data.status_expires_at || ''); setText(a.data.status_text || ''); setDev(b.data || []); setErr('');
  }, []);
  const loadTd = useCallback(async () => {
    const r = await listTrustedDevices(deviceId());
    if (r.ok) setTd(r.data || []); else setTd([]);
  }, []);
  useEffect(() => { load(); loadTd(); }, [load, loadTd]);
  useEffect(() => {
    if (pushSupported()) currentSub().then((s) => setPushOn(!!s && Notification.permission === 'granted')).catch(() => {});
  }, []);
  const togglePush = async () => {
    setBusy(true); setNote('');
    const r = await enablePush();
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setErr(''); setNote('This device is registered'); setPushOn(true); load();
  };
  const [expAt, setExpAt] = useState('');
  const saveStatus = async (next) => {
    setBusy(true); setNote('');
    const exp = Number(hrs) > 0 && text.trim() ? new Date(Date.now() + Number(hrs) * 3600000).toISOString() : null;
    const r = await setPresence(next || st, text, exp);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setErr(''); setNote('Status saved'); setExpAt(exp || '');
    window.dispatchEvent(new Event('xentra-presence'));
  };
  const pick = (s) => { setSt(s); saveStatus(s); };
  const sendCode = async () => {
    setBusy(true); setNote(''); setErr('');
    const r = await sendResetCode(profile.email);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setPwStep(1); setNote('A code was sent to ' + profile.email);
  };
  const checkCode = async () => {
    setBusy(true); setNote(''); setErr('');
    const r = await verifyRecovery(profile.email, code);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setCode(''); setPwStep(2); setNote('Identity verified. Choose a new password.');
  };
  const changePw = async () => {
    setBusy(true); setNote(''); setErr('');
    const r = await setNewPassword(pw);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setPw(''); setPwStep(0); setNote('Password changed');
  };
  const revokeTd = async (d) => {
    if (!await ask('Remove this trusted device? It will need an emailed code next time.')) return;
    setBusy(true);
    const r = await revokeTrustedDevice(d.id);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setNote('Device removed');
    loadTd();
  };
  const drop = async (d) => {
    setBusy(true);
    const r = await removeDevice(d.id);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    load();
  };
  const clear = async () => {
    if (!await ask('Clear cached data?')) return;
    try {
      const ks = await caches.keys();
      await Promise.all(ks.map((k) => caches.delete(k)));
      
      setNote('Cache cleared');
    } catch (x) { setErr('Could not clear the cache.'); }
  };
  const pwOk = [[pw.length >= 8, 'At least 8 characters'], [/[a-zA-Z]/.test(pw), 'A letter'], [/\d/.test(pw), 'A number']];
  const plabel = (STATES.find((s) => s[0] === st) || [0, ''])[1];
  const tlabel = (THEMES.find((t) => t[0] === theme) || [0, ''])[1];
  const R = { open, setOpen };
  return (
    <>
      {err ? <div className="alert err with-action"><span>{err}</span><button type="button" className="btn btn-secondary btn-sm" onClick={load}>Retry</button></div> : null}
      {note ? <div className="alert info" role="status">{note}</div> : null}

      <section className="glass card sx-me">
        <Avatar name={name} url={profile.avatar_url} size={72} presence={st === 'online' ? 'online' : st === 'dnd' ? 'dnd' : undefined} />
        <div className="sx-who"><b>{name}</b><span>{profile.email}</span></div>
        <Link className="sx-edit" to="/profile"><Pencil size={16} /> Edit Profile</Link>
      </section>

      <section className="glass card sx-group">
        <Row {...R} id="privacy" icon={ShieldCheck} title="Privacy & Security" sub="Password and sign-in">
          {pwStep === 0 ? (
            <>
              <p className="note">To change your password we send a code to {profile.email} to verify it is you.</p>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={sendCode}><KeyRound size={16} /> Send code</button>
            </>
          ) : null}
          {pwStep === 1 ? (
            <>
              <input type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Code from your email" aria-label="Verification code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />
              <div className="req-acts">
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || code.replace(/\D/g, '').length < 6} onClick={checkCode}>Verify</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={sendCode}>Resend code</button>
              </div>
            </>
          ) : null}
          {pwStep === 2 ? (
            <>
              <input type="password" placeholder="New password" aria-label="New password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <ul className="pw-hint">{pwOk.map((c) => <li key={c[1]} className={c[0] ? 'ok' : ''}>{c[0] ? <Check size={14} /> : <X size={14} />} {c[1]}</li>)}</ul>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !pwOk.every((c) => c[0])} onClick={changePw}><KeyRound size={16} /> Change password</button>
            </>
          ) : null}
        </Row>
        <Row {...R} id="trusted" icon={Smartphone} title="Trusted devices" sub="Skip the emailed code for 30 days" tag={td ? String(td.length) : ''}>
          {!td ? <Skeleton rows={2} /> : td.length === 0 ? <p className="note">No trusted devices yet.</p> : (
            <ul className="td-list">
              {td.map((d) => (
                <li key={d.id} className="td-item">
                  <span className="td-txt"><b>{d.label || 'Device'}{(d.current || d.is_current) ? ' (this device)' : ''}</b><span>{d.last_seen_at ? 'Last used ' + ago(d.last_seen_at) : ''}</span></span>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => revokeTd(d)}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </Row>
        <Row {...R} id="who" icon={EyeIcon} title="Profile Privacy" sub="Who can see or contact you">
          <PrivacyPanel />
        </Row>
        <Row {...R} id="notif" icon={Bell} title="Notifications" sub="Push alerts on this device" tag={pushOn ? 'On' : 'Off'}>
          {pushSupported() ? (
            <button type="button" role="switch" aria-checked={pushOn} className={'sx-switch' + (pushOn ? ' on' : '')} disabled={busy} onClick={async () => {
              setBusy(true); setNote('');
              const r = pushOn ? await disablePush() : await enablePush();
              setBusy(false);
              if (!r.ok) { setErr(r.error); return; }
              setErr(''); setPushOn(!pushOn); setNote(pushOn ? 'Notifications off' : 'Notifications on');
            }}><span className="sx-knob" />Push notifications</button>
          ) : <p className="note">This browser does not support push notifications. On iPhone, add XENTRA to the Home Screen first.</p>}
          <p className="note">When on, you are notified about everything except muted chats and Do not disturb. Turning it off removes this device.</p>
        </Row>
        <Row {...R} id="look" icon={Palette} title="Appearance" sub="Theme and display" tag={tlabel}>
          <div className="chips">
            {THEMES.map((x) => <button type="button" key={x[0]} className={'chip' + (theme === x[0] ? ' on' : '')} onClick={() => { setTheme(x[0]); applyTheme(x[0]); }}>{x[1]}</button>)}
          </div>
        </Row>
      </section>

      <section className="glass card sx-group">
        <Row {...R} id="status" icon={CircleDot} title="Status" sub="Online, Do not disturb or Invisible" tag={plabel}>
          {!st ? <Skeleton rows={2} /> : (
            <>
              <div className="chips">
                {STATES.map((s) => <button type="button" key={s[0]} className={'chip' + (st === s[0] ? ' on' : '')} disabled={busy} onClick={() => pick(s[0])}>{s[1]}</button>)}
              </div>
              <input type="text" placeholder="Custom status" aria-label="Custom status" maxLength={80} value={text} onChange={(e) => setText(e.target.value)} />
              <Select aria-label="Clear status after" value={hrs} onChange={(e) => setHrs(e.target.value)}>
                {HOURS.map((h) => <option key={h[0]} value={h[0]}>{h[1]}</option>)}
              </Select>
              {expAt && text.trim() ? <span className="note">Clears {new Date(expAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> : null}
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => saveStatus()}>Save status</button>
            </>
          )}
        </Row>
        <Row {...R} id="data" icon={Database} title="Storage & Data" sub="Cached data and drafts">
          <button type="button" className="btn btn-secondary btn-sm" onClick={clear}><Trash2 size={16} /> Clear cache</button>
        </Row>
        <Row {...R} id="about" icon={Info} title="About XENTRA" sub="One Ecosystem. Every Connection.">
          <p className="note"><Lock size={14} /> Powered by XMARKET.</p>
        </Row>
      </section>

      <button type="button" className="sx-out" onClick={signOut}><LogOut size={20} /> Log Out</button>
    </>
  );
}

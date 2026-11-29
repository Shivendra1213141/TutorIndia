import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth, dashboardPath } from '../lib/auth.jsx';
import { Alert } from '../components/ui.jsx';
import { Seo } from '../lib/ssr.jsx';

/** Only allow redirects within this site. */
const safeNext = n => n && n.startsWith('/') && !n.startsWith('//') ? n : null;
export function Login() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    signIn
  } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [f, setF] = useState({
    email: '',
    password: ''
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const d = await api('/auth/login', {
        method: 'POST',
        body: f
      });
      signIn(d);
      nav(safeNext(params.get('next')) || dashboardPath(d.user.role), {
        replace: true
      });
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return <div className="wrap page-pad narrow" style={{
    maxWidth: 440
  }}>
      <Seo title={siteText("Auth.Login.001")} description={siteText("Auth.Login.002")} noindex />
      <form className="panel stack" onSubmit={submit}>
        <h1 style={{
        fontSize: '1.8rem'
      }}>{siteText("Auth.Login.003")}</h1>
        <p className="muted">{siteText("Auth.Login.004")}</p>
        <div className="field"><label htmlFor="le">{siteText("Auth.Login.005")}</label>
          <input id="le" type="email" autoComplete="email" required value={f.email} onChange={e => setF({
          ...f,
          email: e.target.value
        })} /></div>
        <div className="field"><label htmlFor="lp">{siteText("Auth.Login.006")}</label>
          <input id="lp" type="password" autoComplete="current-password" required value={f.password} onChange={e => setF({
          ...f,
          password: e.target.value
        })} /></div>
        <Alert kind="err">{err}</Alert>
        <button className="btn block" disabled={busy}>{busy ? siteText("Auth.Login.007") : siteText("Auth.Login.008")}</button>
        <p className="small muted">{siteText("Auth.Login.009")}<Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`}>{siteText("Auth.Login.010")}</Link>{siteText("Auth.Login.011")}{' '}
          <Link to="/become-a-tutor">{siteText("Auth.Login.012")}</Link>{siteText("Auth.Login.013")}</p>
      </form>
    </div>;
}
export function AccountFields({
  f,
  set
}) {
  const {
    copy: siteText
  } = useSiteContent();
  return <>
      <div className="field"><label htmlFor="aName">{siteText("Auth.AccountFields.014")}</label>
        <input id="aName" required autoComplete="name" value={f.name} onChange={set('name')} /></div>
      <div className="field"><label htmlFor="aPhone">{siteText("Auth.AccountFields.015")}</label>
        <input id="aPhone" required inputMode="numeric" pattern="[6-9][0-9]{9}" title={siteText("Auth.AccountFields.016")} autoComplete="tel-national" value={f.phone} onChange={set('phone')} placeholder={siteText("Auth.AccountFields.017")} /></div>
      <div className="field"><label htmlFor="aEmail">{siteText("Auth.AccountFields.018")}</label>
        <input id="aEmail" required type="email" autoComplete="email" value={f.email} onChange={set('email')} /></div>
      <div className="field"><label htmlFor="aPass">{siteText("Auth.AccountFields.019")}</label>
        <input id="aPass" required type="password" minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} placeholder={siteText("Auth.AccountFields.020")} /></div>
    </>;
}
export function Register() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    signIn
  } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [f, setF] = useState({
    name: '',
    phone: '',
    email: '',
    password: ''
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({
    ...f,
    [k]: e.target.value
  });
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const d = await api('/auth/register', {
        method: 'POST',
        body: f
      });
      signIn(d);
      nav(safeNext(params.get('next')) || '/dashboard/parent', {
        replace: true
      });
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return <div className="wrap page-pad narrow" style={{
    maxWidth: 560
  }}>
      <Seo title={siteText("Auth.Register.021")} description={siteText("Auth.Register.022")} noindex />
      <form className="panel stack" onSubmit={submit}>
        <h1 style={{
        fontSize: '1.8rem'
      }}>{siteText("Auth.Register.023")}</h1>
        <p className="muted">{siteText("Auth.Register.024")}</p>
        <div className="form-grid"><AccountFields f={f} set={set} /></div>
        <Alert kind="err">{err}</Alert>
        <button className="btn block" disabled={busy}>{busy ? siteText("Auth.Register.025") : siteText("Auth.Register.026")}</button>
        <p className="small muted">{siteText("Auth.Register.027")}<Link to="/login">{siteText("Auth.Register.028")}</Link>{siteText("Auth.Register.029")}<Link to="/become-a-tutor">{siteText("Auth.Register.030")}</Link>{siteText("Auth.Register.031")}</p>
      </form>
    </div>;
}

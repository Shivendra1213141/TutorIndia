import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Alert } from '../components/ui.jsx';
import TutorProfileFields, { EMPTY_PROFILE, toPayload, checkProfile } from '../components/TutorProfileFields.jsx';
import { AccountFields } from './Auth.jsx';
import { Seo } from '../lib/ssr.jsx';
import { useSettings } from '../components/Layout.jsx';
export default function BecomeTutor() {
  const {
    copy: siteText,
    content
  } = useSiteContent();
  const {
    user,
    signIn
  } = useAuth();
  const nav = useNavigate();
  const settings = useSettings();
  const fee = {
    data: settings
  };
  const [step, setStep] = useState(1);
  const [acct, setAcct] = useState({
    name: '',
    phone: '',
    email: '',
    password: ''
  });
  const [p, setP] = useState(() => ({
    ...EMPTY_PROFILE,
    feeMin: content.defaults.tutorFee,
    mode: content.defaults.mode
  }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setA = k => e => setAcct({
    ...acct,
    [k]: e.target.value
  });
  const amount = fee.data ? `₹${fee.data.registrationFee}` : siteText("BecomeTutor.BecomeTutor.001");
  const next = e => {
    e.preventDefault();
    setErr('');
    setStep(2);
    window.scrollTo(0, 0);
  };
  const submit = async e => {
    e.preventDefault();
    const problem = checkProfile(p);
    if (problem) return setErr(problem);
    setBusy(true);
    setErr('');
    try {
      const d = await api('/auth/register-tutor', {
        method: 'POST',
        body: {
          ...acct,
          ...toPayload(p)
        }
      });
      signIn(d);
      nav('/dashboard/tutor?welcome=1', {
        replace: true
      });
    } catch (e2) {
      setErr(e2.message);
      if (/email|phone|password|name/i.test(e2.message)) setStep(1);
    } finally {
      setBusy(false);
    }
  };
  return <>
      <Seo title={siteText("BecomeTutor.BecomeTutor.002")} description={siteText("BecomeTutor.BecomeTutor.003", [settings?.registrationFee ?? ''])} />
      <section className="page-hero"><div className="wrap">
        <p className="eyebrow">{siteText("BecomeTutor.BecomeTutor.004")}</p>
        <h1>{siteText("BecomeTutor.BecomeTutor.005")}</h1>
        <p>{siteText("BecomeTutor.BecomeTutor.006")}{amount}{siteText("BecomeTutor.BecomeTutor.007")}</p>
      </div></section>

      <div className="wrap page-pad split">
        <div className="stack">
          {user ? <div className="panel stack">
              <p>{siteText("BecomeTutor.BecomeTutor.008")}<b>{user.name}</b>{siteText("BecomeTutor.BecomeTutor.009")}{user.role}{siteText("BecomeTutor.BecomeTutor.010")}</p>
              {user.role === 'tutor' ? <Link className="btn" to="/dashboard/tutor">{siteText("BecomeTutor.BecomeTutor.011")}</Link> : <p className="muted">{siteText("BecomeTutor.BecomeTutor.012")}</p>}
            </div> : step === 1 ? <form className="panel stack" onSubmit={next}>
              <p className="eyebrow">{siteText("BecomeTutor.BecomeTutor.013")}</p>
              <div className="form-grid"><AccountFields f={acct} set={setA} /></div>
              <Alert kind="err">{err}</Alert>
              <button className="btn block">{siteText("BecomeTutor.BecomeTutor.014")}</button>
              <p className="small muted">{siteText("BecomeTutor.BecomeTutor.015")}<Link to="/login">{siteText("BecomeTutor.BecomeTutor.016")}</Link></p>
            </form> : <form className="panel stack" onSubmit={submit}>
              <div className="row between"><p className="eyebrow">{siteText("BecomeTutor.BecomeTutor.017")}</p><button type="button" className="linkbtn" onClick={() => setStep(1)}>{siteText("BecomeTutor.BecomeTutor.018")}</button></div>
              <TutorProfileFields p={p} setP={setP} />
              <Alert kind="err">{err}</Alert>
              <button className="btn block" disabled={busy}>{busy ? siteText("BecomeTutor.BecomeTutor.019") : siteText("BecomeTutor.BecomeTutor.020")}</button>
              <p className="small muted">{siteText("BecomeTutor.BecomeTutor.021")}</p>
            </form>}
        </div>
        <div className="stack">
          <p className="eyebrow">{siteText("BecomeTutor.BecomeTutor.022")}</p>
          <ol className="steps">
            <li><div><h3>{siteText("BecomeTutor.BecomeTutor.023")}</h3><p>{siteText("BecomeTutor.BecomeTutor.024")}</p></div></li>
            <li><div><h3>{siteText("BecomeTutor.BecomeTutor.025")}</h3><p>{siteText("BecomeTutor.BecomeTutor.026")}</p></div></li>
            <li><div><h3>{siteText("BecomeTutor.BecomeTutor.027")}{amount}{siteText("BecomeTutor.BecomeTutor.028")}</h3><p>{siteText("BecomeTutor.BecomeTutor.029")}</p></div></li>
            <li><div><h3>{siteText("BecomeTutor.BecomeTutor.030")}</h3><p>{siteText("BecomeTutor.BecomeTutor.031")}</p></div></li>
          </ol>
          <Alert kind="info">{siteText("BecomeTutor.BecomeTutor.032")}</Alert>
        </div>
      </div>
    </>;
}

import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Alert } from '../components/ui.jsx';
import { AccountFields } from './Auth.jsx';
import { Seo } from '../lib/ssr.jsx';
import LocationFields from '../components/LocationFields.jsx';
import SubjectPicker from '../components/SubjectPicker.jsx';
const EMPTY = {
  studentClass: '',
  board: '',
  subjects: [],
  city: '',
  area: '',
  pincode: '',
  budget: '',
  mode: '',
  daysPerWeek: '',
  preferredGender: 'any',
  notes: ''
};
export default function PostRequirement() {
  const {
    copy: siteText,
    content,
    BOARDS,
    CLASSES,
    levelForClass
  } = useSiteContent();
  const {
    user,
    signIn
  } = useAuth();
  const [params] = useSearchParams();
  const [f, setF] = useState(() => ({
    ...EMPTY,
    budget: content.defaults.requirementBudget,
    mode: content.defaults.mode,
    daysPerWeek: content.defaults.daysPerWeek,
    ...(params.get('mode') === 'online' ? {
      mode: 'online'
    } : {}),
    ...(params.get('service') === 'guidance' ? content.defaults.guidanceRequirement : {})
  }));
  const [acct, setAcct] = useState({
    name: '',
    phone: '',
    email: '',
    password: ''
  });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const set = k => e => {
    const value = e.target.value;
    const level = k === 'studentClass' ? levelForClass(value) : '';
    setF({
      ...f,
      [k]: value,
      ...(level ? {
        subjects: [],
        board: content.defaults.boardByLevel[level] || f.board
      } : {})
    });
  };
  const setA = k => e => setAcct({
    ...acct,
    [k]: e.target.value
  });
  const submit = async e => {
    e.preventDefault();
    if (!f.subjects.length) return setMsg({
      err: siteText("PostRequirement.PostRequirement.006")
    });
    setBusy(true);
    setMsg({});
    try {
      if (!user) signIn(await api('/auth/register', {
        method: 'POST',
        body: acct
      }));
      const d = await api('/requirements', {
        method: 'POST',
        body: f
      });
      setMsg({
        ok: d.matchingTutors
      });
      setF(EMPTY);
    } catch (err) {
      setMsg({
        err: err.message
      });
    } finally {
      setBusy(false);
    }
  };
  if (user && user.role !== 'parent') return <div className="wrap page-pad"><div className="empty">{siteText("PostRequirement.PostRequirement.007")}<Link to="/tuitions">{siteText("PostRequirement.PostRequirement.008")}</Link>{siteText("PostRequirement.PostRequirement.009")}</div></div>;
  return <>
      <Seo title={siteText("PostRequirement.PostRequirement.010")} description={siteText("PostRequirement.PostRequirement.011")} />
      <section className="page-hero"><div className="wrap">
        <h1>{siteText("PostRequirement.PostRequirement.012")}</h1>
        <p>{siteText("PostRequirement.PostRequirement.013")}</p>
      </div></section>
      <div className="wrap page-pad split">
        <form className="panel stack" onSubmit={submit}>
          {msg.ok !== undefined && <Alert kind="ok">{siteText("PostRequirement.PostRequirement.014")}{msg.ok > 0 ? siteText("PostRequirement.PostRequirement.015", [msg.ok]) : siteText("PostRequirement.PostRequirement.016")}{' '}{siteText("PostRequirement.PostRequirement.017")}<Link to="/dashboard/parent">{siteText("PostRequirement.PostRequirement.018")}</Link>{siteText("PostRequirement.PostRequirement.019")}</Alert>}
          <div className="form-grid">
            <div className="field"><label htmlFor="rClass">{siteText("PostRequirement.PostRequirement.020")}</label>
              <select id="rClass" required value={f.studentClass} onChange={set('studentClass')}>
                <option value="">{siteText("PostRequirement.PostRequirement.021")}</option>{CLASSES.map(c => <option key={c}>{c}</option>)}
              </select></div>
            <div className="field"><label htmlFor="rBoard">{siteText("PostRequirement.PostRequirement.022")}</label>
              <select id="rBoard" required value={f.board} onChange={set('board')}>
                <option value="">{siteText("PostRequirement.PostRequirement.023")}</option>{BOARDS.map(b => <option key={b}>{b}</option>)}
              </select></div>
            <SubjectPicker value={f.subjects} onChange={v => setF({
            ...f,
            subjects: v
          })} level={f.studentClass ? levelForClass(f.studentClass) : ''} />
            <LocationFields prefix="r" value={f} onChange={setF} />
            <div className="field"><label htmlFor="rPin">{siteText("PostRequirement.PostRequirement.024")}</label>
              <input id="rPin" required inputMode="numeric" pattern="\d{6}" title={siteText("PostRequirement.PostRequirement.025")} value={f.pincode} onChange={set('pincode')} /></div>
            <div className="field"><label htmlFor="rBudget">{siteText("PostRequirement.PostRequirement.026")}</label>
              <input id="rBudget" required type="number" min="0" step="100" value={f.budget} onChange={set('budget')} /></div>
            <div className="field"><label htmlFor="rMode">{siteText("PostRequirement.PostRequirement.027")}</label>
              <select id="rMode" value={f.mode} onChange={set('mode')}>
                {content.catalog.modes.map(mode => <option key={mode.id} value={mode.id}>{mode.label}</option>)}
              </select></div>
            <div className="field"><label htmlFor="rDays">{siteText("PostRequirement.PostRequirement.031")}</label>
              <select id="rDays" value={f.daysPerWeek} onChange={set('daysPerWeek')}>{[1, 2, 3, 4, 5, 6, 7].map(d => <option key={d}>{d}</option>)}</select></div>
            <div className="field"><label htmlFor="rGender">{siteText("PostRequirement.PostRequirement.032")}</label>
              <select id="rGender" value={f.preferredGender} onChange={set('preferredGender')}>
                <option value="any">{siteText("PostRequirement.PostRequirement.033")}</option><option value="female">{siteText("PostRequirement.PostRequirement.034")}</option><option value="male">{siteText("PostRequirement.PostRequirement.035")}</option>
              </select></div>
            <div className="field full"><label htmlFor="rNotes">{siteText("PostRequirement.PostRequirement.036")}</label>
              <textarea id="rNotes" value={f.notes} onChange={set('notes')} placeholder={siteText("PostRequirement.PostRequirement.037")} /></div>
          </div>

          {!user && <>
              <hr style={{
            border: 0,
            borderTop: '1px dashed var(--line)',
            width: '100%'
          }} />
              <div className="row between"><h3>{siteText("PostRequirement.PostRequirement.038")}</h3><Link className="small" to="/login?next=/post-requirement">{siteText("PostRequirement.PostRequirement.039")}</Link></div>
              <div className="form-grid"><AccountFields f={acct} set={setA} /></div>
              <p className="small muted">{siteText("PostRequirement.PostRequirement.040")}</p>
            </>}
          <Alert kind="err">{msg.err}</Alert>
          <button className="btn block" disabled={busy}>{busy ? siteText("PostRequirement.PostRequirement.041") : siteText("PostRequirement.PostRequirement.042")}</button>
        </form>

        <div className="stack">
          <p className="eyebrow">{siteText("PostRequirement.PostRequirement.043")}</p>
          <ol className="steps">
            <li><div><h3>{siteText("PostRequirement.PostRequirement.044")}</h3><p>{siteText("PostRequirement.PostRequirement.045")}</p></div></li>
            <li><div><h3>{siteText("PostRequirement.PostRequirement.046")}</h3><p>{siteText("PostRequirement.PostRequirement.047")}</p></div></li>
            <li><div><h3>{siteText("PostRequirement.PostRequirement.048")}</h3><p>{siteText("PostRequirement.PostRequirement.049")}</p></div></li>
          </ol>
        </div>
      </div>
    </>;
}

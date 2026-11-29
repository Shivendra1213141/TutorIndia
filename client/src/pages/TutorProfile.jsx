import { useSiteContent } from "../lib/content.jsx";
import { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { inr, fmtDate } from '../lib/constants.js';
import { Seo, ldBreadcrumbs, useSiteUrl, absoluteUrl } from '../lib/ssr.jsx';
import { fileUrl } from '../lib/api.js';
export const ssr = ({
  params
}) => [`/tutors/${params.id}`];
import { useLoad, Avatar, Stars, TrustBadges, Alert } from '../components/ui.jsx';
function DemoForm({
  tutor
}) {
  const {
    copy: siteText,
    CLASSES
  } = useSiteContent();
  const {
    user
  } = useAuth();
  const loc = useLocation();
  const [f, setF] = useState({
    studentClass: '',
    subject: tutor.subjects[0] || '',
    preferredTime: '',
    message: ''
  });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({
    ...f,
    [k]: e.target.value
  });
  if (!user) return <div className="stack">
        <p>{siteText("TutorProfile.DemoForm.001")}</p>
        <div className="row">
          <Link className="btn" to={`/register?next=${encodeURIComponent(loc.pathname + '#demo')}`}>{siteText("TutorProfile.DemoForm.002")}</Link>
          <Link className="btn ghost" to={`/login?next=${encodeURIComponent(loc.pathname + '#demo')}`}>{siteText("TutorProfile.DemoForm.003")}</Link>
        </div>
      </div>;
  if (user.role !== 'parent') return <p className="muted">{siteText("TutorProfile.DemoForm.004")}</p>;
  if (msg.ok) return <Alert kind="ok">{msg.ok}</Alert>;
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setMsg({});
    try {
      await api('/demos', {
        method: 'POST',
        body: {
          ...f,
          tutorId: tutor.id
        }
      });
      setMsg({
        ok: siteText("TutorProfile.DemoForm.005", [tutor.name.split(' ')[0]])
      });
    } catch (err) {
      setMsg({
        err: err.message
      });
    } finally {
      setBusy(false);
    }
  };
  return <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <div className="field"><label htmlFor="dClass">{siteText("TutorProfile.DemoForm.006")}</label>
          <select id="dClass" required value={f.studentClass} onChange={set('studentClass')}>
            <option value="">{siteText("TutorProfile.DemoForm.007")}</option>{CLASSES.map(c => <option key={c}>{c}</option>)}
          </select></div>
        <div className="field"><label htmlFor="dSub">{siteText("TutorProfile.DemoForm.008")}</label>
          <select id="dSub" required value={f.subject} onChange={set('subject')}>
            {tutor.subjects.map(s => <option key={s}>{s}</option>)}
          </select></div>
        <div className="field full"><label htmlFor="dTime">{siteText("TutorProfile.DemoForm.009")}</label>
          <input id="dTime" value={f.preferredTime} onChange={set('preferredTime')} placeholder={siteText("TutorProfile.DemoForm.010")} /></div>
        <div className="field full"><label htmlFor="dMsg">{siteText("TutorProfile.DemoForm.011")}</label>
          <textarea id="dMsg" value={f.message} onChange={set('message')} placeholder={siteText("TutorProfile.DemoForm.012")} /></div>
      </div>
      <Alert kind="err">{msg.err}</Alert>
      <button className="btn" disabled={busy}>{busy ? siteText("TutorProfile.DemoForm.013") : siteText("TutorProfile.DemoForm.014")}</button>
    </form>;
}
export default function TutorProfile() {
  const {
    copy: siteText,
    LEVEL_LABEL,
    CITIES,
    modeLabel
  } = useSiteContent();
  const {
    id
  } = useParams();
  const siteUrl = useSiteUrl();
  const {
    data,
    error,
    loading
  } = useLoad(() => api(`/tutors/${id}`), [id], `/tutors/${id}`);
  const {
    hash
  } = useLocation();
  useEffect(() => {
    if (data && hash) document.getElementById(hash.slice(1))?.scrollIntoView({
      behavior: 'smooth'
    });
  }, [data, hash]);
  if (loading) return <div className="wrap page-pad"><p className="muted">{siteText("TutorProfile.TutorProfile.015")}</p></div>;
  if (error) return <div className="wrap page-pad"><Seo title={siteText("TutorProfile.TutorProfile.016")} noindex /><div className="empty">{error} <Link to="/tutors">{siteText("TutorProfile.TutorProfile.017")}</Link></div></div>;
  const {
    tutor: t,
    reviews
  } = data;
  const city = CITIES.find(c => c.name.toLowerCase() === String(t.city).toLowerCase());
  const subj = t.subjects.slice(0, 3).join(', ');
  const crumbs = [[siteText("TutorProfile.TutorProfile.018"), '/'], ...(city ? [[siteText("TutorProfile.TutorProfile.019", [city.name]), `/home-tuition/${city.slug}`]] : [[siteText("TutorProfile.TutorProfile.020"), '/tutors']]), [t.name, `/tutors/${t.id}`]];
  const person = {
    '@type': "Person",
    name: t.name,
    jobTitle: siteText("TutorProfile.TutorProfile.022", [subj]),
    description: t.about || siteText("TutorProfile.TutorProfile.023", [t.qualification, t.experienceYears]),
    knowsAbout: t.subjects,
    address: {
      '@type': "PostalAddress",
      addressLocality: t.city,
      postalCode: t.pincode,
      addressCountry: 'IN'
    },
    url: `${siteUrl}/tutors/${t.id}`,
    ...(t.photo ? {
      image: absoluteUrl(fileUrl(t.photo), siteUrl)
    } : {})
  };
  return <div className="wrap page-pad profile-grid">
      <Seo title={siteText("TutorProfile.TutorProfile.025", [t.name, subj, t.city])} description={siteText("TutorProfile.TutorProfile.026", [t.name, t.subjects.join(', '), t.boards.join(', '), [t.area, t.city].filter(Boolean).join(', '), t.qualification, t.experienceYears, t.ratingCount ? ` Rated ${t.ratingAvg}/5 by ${t.ratingCount} parents.` : ''])} ogType="profile" image={t.photo ? fileUrl(t.photo) : undefined} jsonLd={[person, ldBreadcrumbs(siteUrl, crumbs)]} />
      <div className="stack" style={{
      gap: 24
    }}>
        <div className="row" style={{
        gap: 18,
        alignItems: 'flex-start'
      }}>
          <Avatar name={t.name} photo={t.photo} size="lg" />
          <div className="stack" style={{
          gap: 8,
          minWidth: 0,
          flex: 1
        }}>
            <h1 style={{
            fontSize: 'clamp(1.6rem,3.5vw,2.3rem)'
          }}>{t.name}</h1>
            <p className="muted">{t.qualification}{siteText("TutorProfile.TutorProfile.027")}{t.experienceYears}{siteText("TutorProfile.TutorProfile.028")}{[t.area, t.city].filter(Boolean).join(', ')}</p>
            <div className="rating">
              {t.ratingCount ? <><Stars value={t.ratingAvg} /><b className="mono">{t.ratingAvg.toFixed(1)}</b><span className="muted">{siteText("TutorProfile.TutorProfile.029")}{t.ratingCount}{siteText("TutorProfile.TutorProfile.030")}</span></> : <span className="muted">{siteText("TutorProfile.TutorProfile.031")}</span>}
            </div>
            <TrustBadges t={t} />
          </div>
        </div>

        {t.about && <div className="stack" style={{
        gap: 8
      }}><h3>{siteText("TutorProfile.TutorProfile.032")}</h3><p style={{
          whiteSpace: 'pre-line'
        }}>{t.about}</p></div>}

        <dl className="meta panel" style={{
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))',
        borderTop: 0
      }}>
          <div><dt>{siteText("TutorProfile.TutorProfile.033")}</dt><dd>{t.subjects.join(', ')}</dd></div>
          <div><dt>{siteText("TutorProfile.TutorProfile.034")}</dt><dd>{t.boards.join(', ')}</dd></div>
          <div><dt>{siteText("TutorProfile.TutorProfile.035")}</dt><dd>{t.levels.map(l => LEVEL_LABEL[l]).join(', ')}</dd></div>
          <div><dt>{siteText("TutorProfile.TutorProfile.036")}</dt><dd>{modeLabel(t.mode)}</dd></div>
          <div><dt>{siteText("TutorProfile.TutorProfile.037")}</dt><dd>{t.city} <span className="mono">{t.pincode}</span></dd></div>
          <div><dt>{siteText("TutorProfile.TutorProfile.038")}</dt><dd className="mono">{t.feeMin ? siteText("TutorProfile.TutorProfile.039", [inr(t.feeMin)]) : siteText("TutorProfile.TutorProfile.040")}</dd></div>
        </dl>

        <div className="stack">
          <h3>{siteText("TutorProfile.TutorProfile.041")}</h3>
          {reviews.length === 0 && <p className="muted">{siteText("TutorProfile.TutorProfile.042")}</p>}
          {reviews.map(r => <div key={r.id} className="panel stack" style={{
          gap: 6,
          padding: 16
        }}>
              <div className="row between"><span><Stars value={r.rating} /> <b>{r.by}</b></span><span className="muted small">{fmtDate(r.at)}</span></div>
              {r.comment && <p>{r.comment}</p>}
            </div>)}
        </div>
      </div>

      <aside className="panel stack side" id="demo">
        <h3>{siteText("TutorProfile.TutorProfile.043")}</h3>
        <p className="muted small">{siteText("TutorProfile.TutorProfile.044")}</p>
        <DemoForm tutor={t} />
        <p className="muted small">{siteText("TutorProfile.TutorProfile.045")}</p>
      </aside>
    </div>;
}

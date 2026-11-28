import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { inr, ago } from '../lib/constants.js';
import { useLoad, Alert, StatusBadge, Avatar, Stars, Modal } from '../components/ui.jsx';
export function ChangePassword() {
  const {
    copy: siteText
  } = useSiteContent();
  const [f, setF] = useState({
    current: '',
    next: ''
  });
  const [msg, setMsg] = useState({});
  const submit = async e => {
    e.preventDefault();
    setMsg({});
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: f
      });
      setF({
        current: '',
        next: ''
      });
      setMsg({
        ok: siteText("ParentDashboard.ChangePassword.001")
      });
    } catch (err) {
      setMsg({
        err: err.message
      });
    }
  };
  return <form className="panel stack" style={{
    maxWidth: 440
  }} onSubmit={submit}>
      <h3>{siteText("ParentDashboard.ChangePassword.002")}</h3>
      <div className="field"><label htmlFor="cp1">{siteText("ParentDashboard.ChangePassword.003")}</label>
        <input id="cp1" type="password" required autoComplete="current-password" value={f.current} onChange={e => setF({
        ...f,
        current: e.target.value
      })} /></div>
      <div className="field"><label htmlFor="cp2">{siteText("ParentDashboard.ChangePassword.004")}</label>
        <input id="cp2" type="password" required minLength={8} autoComplete="new-password" value={f.next} onChange={e => setF({
        ...f,
        next: e.target.value
      })} /></div>
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert kind="err">{msg.err}</Alert>
      <button className="btn">{siteText("ParentDashboard.ChangePassword.005")}</button>
    </form>;
}
function Requirements() {
  const {
    copy: siteText,
    modeLabel
  } = useSiteContent();
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/requirements/mine'), []);
  const [err, setErr] = useState('');
  const act = async fn => {
    setErr('');
    try {
      await fn();
      reload();
    } catch (e) {
      setErr(e.message);
    }
  };
  if (loading) return <p className="muted">{siteText("ParentDashboard.Requirements.006")}</p>;
  if (error) return <Alert kind="err">{error}</Alert>;
  if (!data.items.length) return <div className="empty">{siteText("ParentDashboard.Requirements.007")}<Link to="/post-requirement">{siteText("ParentDashboard.Requirements.008")}</Link>{siteText("ParentDashboard.Requirements.009")}</div>;
  return <div className="stack">
      <Alert kind="err">{err}</Alert>
      {data.items.map(r => <div className="panel stack" key={r.id}>
          <div className="row between">
            <div className="stack" style={{
          gap: 4
        }}>
              <h3>{r.studentClass}{siteText("ParentDashboard.Requirements.010")}{r.subjects.join(', ')}{siteText("ParentDashboard.Requirements.011")}{r.board}</h3>
              <p className="muted small">{[r.area, r.city].filter(Boolean).join(', ')} {r.pincode}{siteText("ParentDashboard.Requirements.012")}{inr(r.budget)}{siteText("ParentDashboard.Requirements.013")}{modeLabel(r.mode)}{siteText("ParentDashboard.Requirements.014")}{ago(r.createdAt)}</p>
            </div>
            <div className="row">
              <StatusBadge s={r.status} />
              <button className="btn ghost sm" onClick={() => act(() => api(`/requirements/${r.id}`, {
            method: 'PATCH',
            body: {
              status: r.status === 'open' ? 'closed' : 'open'
            }
          }))}>
                {r.status === 'open' ? siteText("ParentDashboard.Requirements.015") : siteText("ParentDashboard.Requirements.016")}
              </button>
            </div>
          </div>
          <h4>{r.applications.length}{siteText("ParentDashboard.Requirements.017")}{r.applications.length === 1 ? '' : 's'}{siteText("ParentDashboard.Requirements.018")}</h4>
          {r.applications.length === 0 && <p className="muted small">{siteText("ParentDashboard.Requirements.019")}</p>}
          <div className="list">
            {r.applications.map(a => <div className="list-item" key={a.id}>
                <div className="row" style={{
            alignItems: 'flex-start',
            gap: 12
          }}>
                  <Avatar name={a.tutor.name} photo={a.tutor.photo} />
                  <div className="stack" style={{
              gap: 4,
              minWidth: 0
            }}>
                    <h4><Link to={`/tutors/${a.tutor.id}`}>{a.tutor.name}</Link></h4>
                    <p className="sub">{a.tutor.qualification}{siteText("ParentDashboard.Requirements.020")}{a.tutor.experienceYears}{siteText("ParentDashboard.Requirements.021")}{a.tutor.ratingCount ? <><Stars value={a.tutor.ratingAvg} /> {a.tutor.ratingAvg}</> : 'new'}</p>
                    {a.message && <p className="small">{siteText("ParentDashboard.Requirements.022")}{a.message}{siteText("ParentDashboard.Requirements.023")}</p>}
                    {a.status === 'shortlisted' && <p className="small">{siteText("ParentDashboard.Requirements.024")}<b className="mono">{a.tutor.phone}</b></p>}
                  </div>
                </div>
                <div className="stack" style={{
            gap: 8,
            alignItems: 'flex-end'
          }}>
                  <StatusBadge s={a.status} />
                  {a.status !== 'shortlisted' && <button className="btn sm ok" onClick={() => act(() => api(`/applications/${a.id}`, {
              method: 'PATCH',
              body: {
                status: 'shortlisted'
              }
            }))}>{siteText("ParentDashboard.Requirements.025")}</button>}
                  {a.status === 'applied' && <button className="btn sm danger" onClick={() => act(() => api(`/applications/${a.id}`, {
              method: 'PATCH',
              body: {
                status: 'rejected'
              }
            }))}>{siteText("ParentDashboard.Requirements.026")}</button>}
                </div>
              </div>)}
          </div>
        </div>)}
    </div>;
}
function ReviewModal({
  demo,
  onClose,
  onDone
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    try {
      await api(`/demos/${demo.id}/review`, {
        method: 'POST',
        body: {
          rating,
          comment
        }
      });
      onDone();
    } catch (e) {
      setErr(e.message);
    }
  };
  return <Modal title={siteText("ParentDashboard.ReviewModal.027", [demo.tutor.name])} onClose={onClose}>
      <div className="toggle-chips" role="radiogroup" aria-label={siteText("ParentDashboard.ReviewModal.028")}>
        {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" aria-pressed={rating === n} onClick={() => setRating(n)}>{'★'.repeat(n)}</button>)}
      </div>
      <div className="field"><label htmlFor="rc">{siteText("ParentDashboard.ReviewModal.029")}</label>
        <textarea id="rc" maxLength={800} value={comment} onChange={e => setComment(e.target.value)} /></div>
      <Alert kind="err">{err}</Alert>
      <button className="btn" onClick={submit}>{siteText("ParentDashboard.ReviewModal.030")}</button>
    </Modal>;
}
function Demos() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/demos/mine'), []);
  const [reviewing, setReviewing] = useState(null);
  const [err, setErr] = useState('');
  const act = async (id, status) => {
    setErr('');
    try {
      await api(`/demos/${id}`, {
        method: 'PATCH',
        body: {
          status
        }
      });
      reload();
    } catch (e) {
      setErr(e.message);
    }
  };
  if (loading) return <p className="muted">{siteText("ParentDashboard.Demos.031")}</p>;
  if (error) return <Alert kind="err">{error}</Alert>;
  if (!data.items.length) return <div className="empty">{siteText("ParentDashboard.Demos.032")}<Link to="/tutors">{siteText("ParentDashboard.Demos.033")}</Link>{siteText("ParentDashboard.Demos.034")}</div>;
  return <div className="stack">
      <Alert kind="err">{err}</Alert>
      <div className="list">
        {data.items.map(d => <div className="list-item" key={d.id}>
            <div className="row" style={{
          alignItems: 'flex-start',
          gap: 12
        }}>
              {d.tutor && <Avatar name={d.tutor.name} photo={d.tutor.photo} />}
              <div className="stack" style={{
            gap: 4
          }}>
                <h4>{d.tutor ? <Link to={`/tutors/${d.tutor.id}`}>{d.tutor.name}</Link> : siteText("ParentDashboard.Demos.035")}{siteText("ParentDashboard.Demos.036")}{d.studentClass} {d.subject}</h4>
                <p className="sub">{siteText("ParentDashboard.Demos.037")}{ago(d.at)}{d.preferredTime ? ` · ${d.preferredTime}` : ''}</p>
                {d.tutor?.phone && <p className="small">{siteText("ParentDashboard.Demos.038")}<b className="mono">{d.tutor.phone}</b></p>}
                {d.status === 'requested' && <p className="small muted">{siteText("ParentDashboard.Demos.039")}</p>}
              </div>
            </div>
            <div className="stack" style={{
          gap: 8,
          alignItems: 'flex-end'
        }}>
              <StatusBadge s={d.status} />
              {['requested', 'accepted'].includes(d.status) && <button className="btn sm danger" onClick={() => act(d.id, 'cancelled')}>{siteText("ParentDashboard.Demos.040")}</button>}
              {d.status === 'accepted' && <button className="btn sm ghost" onClick={() => act(d.id, 'completed')}>{siteText("ParentDashboard.Demos.041")}</button>}
              {['accepted', 'completed'].includes(d.status) && !d.reviewed && <button className="btn sm" onClick={() => setReviewing(d)}>{siteText("ParentDashboard.Demos.042")}</button>}
              {d.reviewed && <span className="small muted">{siteText("ParentDashboard.Demos.043")}</span>}
            </div>
          </div>)}
      </div>
      {reviewing && <ReviewModal demo={reviewing} onClose={() => setReviewing(null)} onDone={() => {
      setReviewing(null);
      reload();
    }} />}
    </div>;
}
const TABS = [['requirements', 'My requirements'], ['demos', 'Demo classes'], ['account', 'Account']];
export default function ParentDashboard() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    user
  } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'requirements';
  return <div className="wrap page-pad stack" style={{
    gap: 22
  }}>
      <div className="row between">
        <div><p className="eyebrow">{siteText("ParentDashboard.ParentDashboard.044")}</p><h1 style={{
          fontSize: '1.9rem'
        }}>{siteText("ParentDashboard.ParentDashboard.045")}{user.name.split(' ')[0]}</h1></div>
        <div className="row"><Link className="btn ghost" to="/tutors">{siteText("ParentDashboard.ParentDashboard.046")}</Link><Link className="btn" to="/post-requirement">{siteText("ParentDashboard.ParentDashboard.047")}</Link></div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setParams({
        tab: k
      })}>{l}</button>)}
      </div>
      {tab === 'requirements' && <Requirements />}
      {tab === 'demos' && <Demos />}
      {tab === 'account' && <ChangePassword />}
    </div>;
}

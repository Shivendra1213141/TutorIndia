import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { inr, ago } from '../lib/constants.js';
import { useLoad, Alert, Modal } from '../components/ui.jsx';
import { Seo } from '../lib/ssr.jsx';
import { listingFilters, listingPath, hasListingFilters } from '../lib/listings.js';
import Pagination from '../components/Pagination.jsx';
const feedKey = f => '/requirements/feed' + qs(f);
export const ssr = ({
  search
}) => [feedKey(listingFilters(search))];
export default function Tuitions() {
  const {
    copy: siteText,
    LEVELS,
    BOARDS,
    subjectsForLevel,
    modeLabel,
    CITIES
  } = useSiteContent();
  const {
    user
  } = useAuth();
  const [params, setParams] = useSearchParams();
  const f = listingFilters(params);
  const page = Number(f.page || 1);
  const fk = feedKey(f);
  const feed = useLoad(() => api(fk), [fk, user?.id], fk);
  const me = useLoad(() => user?.role === 'tutor' ? api('/tutors/me/profile') : Promise.resolve(null), [user?.id]);
  const [applying, setApplying] = useState(null);
  const [message, setMessage] = useState('');
  const [msg, setMsg] = useState({});
  const set = (k, v) => {
    const n = new URLSearchParams(params);
    v ? n.set(k, v) : n.delete(k);
    n.delete('page');
    if (k === 'level') n.delete('subject');
    setParams(n);
  };
  const active = me.data?.profile.status === 'active';
  const apply = async () => {
    setMsg({});
    try {
      await api(`/requirements/${applying.id}/apply`, {
        method: 'POST',
        body: {
          message
        }
      });
      setApplying(null);
      setMessage('');
      setMsg({
        ok: siteText("Tuitions.Tuitions.001")
      });
      feed.reload();
    } catch (e) {
      setMsg({
        err: e.message
      });
    }
  };
  return <>
      <Seo title={siteText("Tuitions.Tuitions.002", [f.q ? ` in ${f.q}` : '', page > 1 ? ` – Page ${page}` : ''])} description={siteText("Tuitions.Tuitions.003")} path={listingPath('/tuitions', f)} noindex={hasListingFilters(f) || Boolean(feed.error) || Boolean(feed.data && page > Math.max(1, feed.data.pages))} />
      <section className="page-hero"><div className="wrap">
        <h1>{siteText("Tuitions.Tuitions.004")}{f.q ? siteText("Tuitions.Tuitions.005", [f.q]) : ''}</h1>
        <p>{siteText("Tuitions.Tuitions.006")}</p>
      </div></section>
      <div className="wrap page-pad stack">
        {!user && <Alert kind="info">{siteText("Tuitions.Tuitions.007")}<Link to="/become-a-tutor">{siteText("Tuitions.Tuitions.008")}</Link>{siteText("Tuitions.Tuitions.009")}<Link to="/login?next=/tuitions">{siteText("Tuitions.Tuitions.010")}</Link>{siteText("Tuitions.Tuitions.011")}</Alert>}
        {user?.role === 'tutor' && me.data && !active && <Alert kind="warn">{siteText("Tuitions.Tuitions.012")}<Link to="/dashboard/tutor">{siteText("Tuitions.Tuitions.013")}</Link>{siteText("Tuitions.Tuitions.014")}</Alert>}
        <Alert kind="ok">{msg.ok}</Alert>

        <div className="panel" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))',
        gap: 12,
        padding: 14
      }}>
          <div className="field"><label htmlFor="jCity">{siteText("Tuitions.Tuitions.015")}</label><select id="jCity" value={f.city || ''} onChange={e => set('city', e.target.value)}><option value="">{siteText("Tuitions.Tuitions.016")}</option>{CITIES.map(c => <option key={c.slug}>{c.name}</option>)}</select></div>
          <div className="field"><label htmlFor="jq">{siteText("Tuitions.Tuitions.017")}</label>
            <input id="jq" defaultValue={f.q || ''} onKeyDown={e => e.key === 'Enter' && set('q', e.currentTarget.value.trim())} onBlur={e => e.target.value.trim() !== (f.q || '') && set('q', e.target.value.trim())} /></div>
          <div className="field"><label htmlFor="jl">{siteText("Tuitions.Tuitions.018")}</label>
            <select id="jl" value={f.level || ''} onChange={e => set('level', e.target.value)}>
              <option value="">{siteText("Tuitions.Tuitions.019")}</option>{LEVELS.map(l => <option key={l.id} value={l.id}>{l.id === 'comp' ? siteText("Tuitions.Tuitions.020") : l.label}</option>)}
            </select></div>
          <div className="field"><label htmlFor="jb">{siteText("Tuitions.Tuitions.021")}</label>
            <select id="jb" value={f.board || ''} onChange={e => set('board', e.target.value)}>
              <option value="">{siteText("Tuitions.Tuitions.022")}</option>{BOARDS.map(b => <option key={b}>{b}</option>)}
            </select></div>
          <div className="field"><label htmlFor="js">{siteText("Tuitions.Tuitions.023")}</label>
            <select id="js" value={f.subject || ''} onChange={e => set('subject', e.target.value)}>
              <option value="">{siteText("Tuitions.Tuitions.024")}</option>{subjectsForLevel(f.level).map(s => <option key={s.slug}>{s.name}</option>)}
            </select></div>
        </div>

        <div className="list">
          <div className="list-item" style={{
          alignItems: 'center'
        }}>
            <div className="row"><h3>{siteText("Tuitions.Tuitions.025")}</h3><span className="live">{siteText("Tuitions.Tuitions.026")}</span></div>
            <span className="muted small">{feed.data ? siteText("Tuitions.Tuitions.027", [feed.data.total]) : ''}</span>
          </div>
          {feed.loading && <div className="list-item"><p className="muted">{siteText("Tuitions.Tuitions.028")}</p></div>}
          {feed.error && <div className="list-item"><p className="muted">{feed.error}</p></div>}
          {feed.data?.items.length === 0 && <div className="list-item"><p className="muted">{siteText("Tuitions.Tuitions.029")}</p></div>}
          {feed.data?.items.map(j => <div className="list-item" key={j.id}>
              <div className="stack" style={{
            gap: 4
          }}>
                <h4>{j.studentClass}{siteText("Tuitions.Tuitions.030")}{j.subjects.join(', ')}{siteText("Tuitions.Tuitions.031")}{j.board}</h4>
                <p className="sub">{[j.area, j.city].filter(Boolean).join(', ')} <span className="mono">{j.pincode}</span></p>
                <p className="sub">{j.daysPerWeek}{siteText("Tuitions.Tuitions.032")}{modeLabel(j.mode)}{j.preferredGender !== 'any' ? siteText("Tuitions.Tuitions.033", [j.preferredGender]) : ''}{siteText("Tuitions.Tuitions.034")}<span suppressHydrationWarning>{siteText("Tuitions.Tuitions.035")}{ago(j.createdAt)}</span>{j.applicants ? siteText("Tuitions.Tuitions.036", [j.applicants]) : ''}</p>
                {j.notes && <p className="small">{j.notes}</p>}
              </div>
              <div className="stack" style={{
            gap: 8,
            alignItems: 'flex-end'
          }}>
                <div className="fee">{inr(j.budget)}<small>{siteText("Tuitions.Tuitions.037")}</small></div>
                {user?.role === 'tutor' && (j.applied ? <span className="badge">{siteText("Tuitions.Tuitions.038")}</span> : <button className="btn sm" disabled={!active} onClick={() => {
              setApplying(j);
              setMsg({});
            }}>{siteText("Tuitions.Tuitions.039")}</button>)}
              </div>
            </div>)}
        </div>
        {feed.data && <Pagination path="/tuitions" filters={f} page={page} pages={feed.data.pages} />}
      </div>

      {applying && <Modal title={siteText("Tuitions.Tuitions.040", [applying.studentClass, applying.subjects.join(', ')])} onClose={() => setApplying(null)}>
          <p className="muted small">{applying.city}{siteText("Tuitions.Tuitions.041")}{inr(applying.budget)}{siteText("Tuitions.Tuitions.042")}</p>
          <div className="field"><label htmlFor="am">{siteText("Tuitions.Tuitions.043")}</label>
            <textarea id="am" maxLength={600} value={message} onChange={e => setMessage(e.target.value)} placeholder={siteText("Tuitions.Tuitions.044")} /></div>
          <Alert kind="err">{msg.err}</Alert>
          <button className="btn" onClick={apply}>{siteText("Tuitions.Tuitions.045")}</button>
        </Modal>}
    </>;
}

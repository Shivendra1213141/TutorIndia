import { useSiteContent } from "../lib/content.jsx";
import { useSearchParams, Link } from 'react-router-dom';
import { api, qs } from '../lib/api.js';
import { useLoad, TutorCard } from '../components/ui.jsx';
import { Seo } from '../lib/ssr.jsx';
import { listingFilters, listingPath, hasListingFilters } from '../lib/listings.js';
import Pagination from '../components/Pagination.jsx';
const keyFor = f => '/tutors' + qs({
  ...f,
  limit: 12
});
export const ssr = ({
  search
}) => [keyFor(listingFilters(search))];
export default function FindTutors() {
  const {
    copy: siteText,
    LEVELS,
    BOARDS,
    subjectsForLevel,
    LEVEL_LABEL,
    CITIES
  } = useSiteContent();
  const [params, setParams] = useSearchParams();
  const f = listingFilters(params);
  const page = Number(f.page || 1);
  const key = keyFor(f);
  const {
    data,
    error,
    loading
  } = useLoad(() => api(key), [key], key);
  const what = [f.subject, f.level && LEVEL_LABEL[f.level], f.board].filter(Boolean).join(' ');
  const where = [f.q, f.city].filter(Boolean).length ? siteText("FindTutors.FindTutors.001", [[f.q, f.city].filter(Boolean).join(', ')]) : '';
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    next.delete('page');
    if (k === 'level') next.delete('subject');
    setParams(next);
  };
  return <>
      <Seo title={siteText("FindTutors.FindTutors.002", [what ? what + ' ' : '', where, page > 1 ? ` – Page ${page}` : ''])} description={siteText("FindTutors.FindTutors.003", [what ? what + ' ' : '', where])} path={listingPath('/tutors', f)} noindex={hasListingFilters(f) || Boolean(error) || Boolean(data && page > Math.max(1, data.pages))} />
      <section className="page-hero">
        <div className="wrap">
          <h1>{what ? siteText("FindTutors.FindTutors.004", [what, where]) : siteText("FindTutors.FindTutors.005", [where])}</h1>
          <p>{siteText("FindTutors.FindTutors.006")}</p>
        </div>
      </section>
      <div className="wrap page-pad with-side">
        <aside className="side panel" aria-label={siteText("FindTutors.FindTutors.007")}>
          <div className="field"><label htmlFor="fcity">{siteText("FindTutors.FindTutors.008")}</label><select id="fcity" value={f.city || ''} onChange={e => set('city', e.target.value)}><option value="">{siteText("FindTutors.FindTutors.009")}</option>{CITIES.map(c => <option key={c.slug}>{c.name}</option>)}</select></div>
          <div className="field"><label htmlFor="fq">{siteText("FindTutors.FindTutors.010")}</label>
            <input id="fq" key={f.city} list="findAreas" defaultValue={f.q || ''} placeholder={siteText("FindTutors.FindTutors.011")} onKeyDown={e => e.key === 'Enter' && set('q', e.currentTarget.value.trim())} onBlur={e => e.target.value.trim() !== (f.q || '') && set('q', e.target.value.trim())} />
          </div>
          <datalist id="findAreas">{CITIES.filter(c => !f.city || c.name === f.city).flatMap(c => c.areas.map(area => <option key={c.slug + area} value={area}>{c.name}</option>))}</datalist>
          <div className="field"><label htmlFor="fl">{siteText("FindTutors.FindTutors.012")}</label>
            <select id="fl" value={f.level || ''} onChange={e => set('level', e.target.value)}>
              <option value="">{siteText("FindTutors.FindTutors.013")}</option>
              {LEVELS.map(l => <option key={l.id} value={l.id}>{l.id === 'comp' ? siteText("FindTutors.FindTutors.014") : l.label}</option>)}
            </select></div>
          <div className="field"><label htmlFor="fb">{siteText("FindTutors.FindTutors.015")}</label>
            <select id="fb" value={f.board || ''} onChange={e => set('board', e.target.value)}>
              <option value="">{siteText("FindTutors.FindTutors.016")}</option>{BOARDS.map(b => <option key={b}>{b}</option>)}
            </select></div>
          <div className="field"><label htmlFor="fs">{siteText("FindTutors.FindTutors.017")}</label>
            <select id="fs" value={f.subject || ''} onChange={e => set('subject', e.target.value)}>
              <option value="">{siteText("FindTutors.FindTutors.018")}</option>{subjectsForLevel(f.level).map(s => <option key={s.slug}>{s.name}</option>)}
            </select></div>
          <div className="field"><label htmlFor="fm">{siteText("FindTutors.FindTutors.019")}</label>
            <select id="fm" value={f.mode || ''} onChange={e => set('mode', e.target.value)}>
              <option value="">{siteText("FindTutors.FindTutors.020")}</option><option value="home">{siteText("FindTutors.FindTutors.021")}</option><option value="online">{siteText("FindTutors.FindTutors.022")}</option>
            </select></div>
          <div className="field"><label htmlFor="fo">{siteText("FindTutors.FindTutors.023")}</label>
            <select id="fo" value={f.sort || 'rating'} onChange={e => set('sort', e.target.value)}>
              <option value="rating">{siteText("FindTutors.FindTutors.024")}</option><option value="experience">{siteText("FindTutors.FindTutors.025")}</option><option value="fee">{siteText("FindTutors.FindTutors.026")}</option>
            </select></div>
          {params.toString() && <button className="linkbtn" onClick={() => setParams({})}>{siteText("FindTutors.FindTutors.027")}</button>}
        </aside>

        <div className="stack">
          <p className="muted" aria-live="polite">
            {loading ? siteText("FindTutors.FindTutors.028") : data ? siteText("FindTutors.FindTutors.029", [data.total, data.total === 1 ? '' : 's']) : ''}
          </p>
          <div className="grid3" style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))'
        }}>
            {error && <div className="empty">{error}</div>}
            {data?.items.length === 0 && <div className="empty">{siteText("FindTutors.FindTutors.030")}{' '}
                <Link to="/post-requirement">{siteText("FindTutors.FindTutors.031")}</Link>{siteText("FindTutors.FindTutors.032")}</div>}
            {data?.items.map(t => <TutorCard key={t.id} t={t} />)}
          </div>
          {data && <Pagination path="/tutors" filters={f} page={page} pages={data.pages} />}
        </div>
      </div>
    </>;
}

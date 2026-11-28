import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Seo, ldBreadcrumbs, useSiteUrl } from '../lib/ssr.jsx';
import ContactOptions from '../components/ContactOptions.jsx';
export default function Subjects() {
  const {
    copy: siteText,
    LEVEL_GROUPS,
    subjectsForLevel
  } = useSiteContent();
  const [level, setLevel] = useState('');
  const siteUrl = useSiteUrl();
  const subjects = subjectsForLevel(level);
  return <>
    <Seo title={siteText("Subjects.Subjects.001")} description={siteText("Subjects.Subjects.002")} jsonLd={ldBreadcrumbs(siteUrl, [['Home', '/'], ['Subjects & activities', '/subjects']])} />
    <section className="page-hero"><div className="wrap stack"><h1>{siteText("Subjects.Subjects.003")}</h1><p>{siteText("Subjects.Subjects.004")}</p></div></section>
    <div className="wrap page-pad stack" style={{
      gap: 32
    }}>
      <div className="field"><label htmlFor="catalogueLevel">{siteText("Subjects.Subjects.005")}</label><select id="catalogueLevel" value={level} onChange={e => setLevel(e.target.value)}><option value="">{siteText("Subjects.Subjects.006")}</option>{LEVEL_GROUPS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></div>
      {[...new Set(subjects.map(s => s.category))].map(category => <section className="stack" key={category}>
        <h2>{category}</h2><div className="subjects">{subjects.filter(s => s.category === category).map(s => <Link className="subject" key={s.slug} to={`/tuition/${s.slug}`}><div><span className="cls">{s.classes}</span><h3>{s.name}</h3><p>{s.blurb}</p></div></Link>)}</div>
      </section>)}
      <ContactOptions />
    </div>
  </>;
}

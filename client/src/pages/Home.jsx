import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Seo, ldFaq, useSiteUrl } from '../lib/ssr.jsx';
import { useLoad, TutorCard, Photo, Icon, Faq } from '../components/ui.jsx';
import { useSettings } from '../components/Layout.jsx';
import ContactOptions from '../components/ContactOptions.jsx';
export function SearchBar({
  initial = {}
}) {
  const {
    copy: siteText,
    LEVELS,
    BOARDS,
    CITY_NAMES,
    CITIES,
    subjectsForLevel
  } = useSiteContent();
  const nav = useNavigate();
  const [f, setF] = useState({
    level: '',
    board: '',
    subject: '',
    city: '',
    q: '',
    ...initial
  });
  const set = k => e => setF({
    ...f,
    [k]: e.target.value,
    ...(k === 'level' ? {
      subject: ''
    } : {})
  });
  const submit = e => {
    e.preventDefault();
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    nav(`/tutors?${p}`);
  };
  return <form className="search" role="search" onSubmit={submit}>
      <div className="field"><label htmlFor="sLevel">{siteText("Home.SearchBar.001")}</label>
        <select id="sLevel" value={f.level} onChange={set('level')}>
          <option value="">{siteText("Home.SearchBar.002")}</option>
          {LEVELS.map(l => <option key={l.id} value={l.id}>{l.id === 'comp' ? siteText("Home.SearchBar.003") : l.label}</option>)}
        </select></div>
      <div className="field"><label htmlFor="sBoard">{siteText("Home.SearchBar.004")}</label>
        <select id="sBoard" value={f.board} onChange={set('board')}>
          <option value="">{siteText("Home.SearchBar.005")}</option>
          {BOARDS.map(b => <option key={b}>{b}</option>)}
        </select></div>
      <div className="field"><label htmlFor="sSubject">{siteText("Home.SearchBar.006")}</label>
        <select id="sSubject" value={f.subject} onChange={set('subject')}>
          <option value="">{siteText("Home.SearchBar.007")}</option>
          {subjectsForLevel(f.level).map(s => <option key={s.slug}>{s.name}</option>)}
        </select></div>
      <div className="field"><label htmlFor="sCity">{siteText("Home.SearchBar.008")}</label><select id="sCity" value={f.city} onChange={set('city')}><option value="">{siteText("Home.SearchBar.009")}</option>{CITY_NAMES.map(c => <option key={c}>{c}</option>)}</select></div>
      <div className="field"><label htmlFor="sQ">{siteText("Home.SearchBar.010")}</label>
        <input id="sQ" list="cityList" value={f.q} onChange={set('q')} placeholder={siteText("Home.SearchBar.011")} />
        <datalist id="cityList">{CITIES.filter(c => !f.city || c.name === f.city).flatMap(c => c.areas.map(area => <option key={c.slug + area} value={area}>{c.name}</option>))}</datalist>
      </div>
      <button className="btn sun" type="submit"><Icon name="Search" size={18} />{siteText("Home.SearchBar.012")}</button>
    </form>;
}
export function TrustChecklist() {
  const {
    content
  } = useSiteContent();
  return <div className="quotes">{content.trustChecklist.map(([title, text]) => <div className="panel stack" key={title}><h3>{title}</h3><p>{text}</p></div>)}</div>;
}
export function CtaBand({
  title,
  text
}) {
  const {
    copy: siteText
  } = useSiteContent();
  return <div className="cta">
      <Photo name="teacher" w={1600} alt="" />
      <div className="inner">
        <div><h2>{title ?? siteText('cta.title')}</h2><p>{text ?? siteText('cta.text')}</p></div>
        <div className="row">
          <Link className="btn sun" to="/post-requirement">{siteText("Home.CtaBand.013")}</Link>
          <Link className="btn ghost-white" to="/tutors">{siteText("Home.CtaBand.014")}</Link>
        </div>
      </div>
    </div>;
}
const FEATURED = '/tutors?limit=6';
export const ssr = () => [FEATURED];
export default function Home() {
  const {
    copy: siteText,
    content,
    BRAND,
    REGION,
    CITIES,
    SUBJECT_PAGES,
    LEVEL_PAGES,
    homeFaqs,
    FEATURES
  } = useSiteContent();
  const siteUrl = useSiteUrl();
  const featured = useLoad(() => api(FEATURED), [], FEATURED);
  const settings = useSettings();
  const faqs = homeFaqs(settings?.registrationFee);
  const org = {
    '@type': "EducationalOrganization",
    '@id': `${siteUrl}/#org`,
    name: BRAND,
    url: `${siteUrl}/`,
    description: siteText("Home.Home.016", [REGION]),
    areaServed: CITIES.map(c => ({
      '@type': "City",
      name: c.name
    })),
    ...(settings?.supportPhone ? {
      telephone: settings.supportPhone
    } : {}),
    ...(settings?.supportEmail ? {
      email: settings.supportEmail
    } : {})
  };
  const website = {
    '@type': "WebSite",
    '@id': `${siteUrl}/#website`,
    url: `${siteUrl}/`,
    name: BRAND,
    publisher: {
      '@id': `${siteUrl}/#org`
    }
  };
  return <>
      <Seo title={siteText("Home.Home.019")} description={siteText("Home.Home.020", [])} path="/" jsonLd={[org, website, ldFaq(faqs)]} />

      <section className="photo-hero">
        <Photo name="hero" eager w={1800} />
        <div className="wrap">
          <p className="hi">{siteText("Home.Home.021")}</p>
          <h1>{siteText("Home.Home.022")}<em>{siteText("Home.Home.023")}</em>{siteText("Home.Home.024")}</h1>
          <p className="lede">{siteText("Home.Home.025")}</p>
          <div className="hero-points">
            <span><Icon name="ShieldCheck" size={18} />{siteText("Home.Home.026")}</span>
            <span><Icon name="CalendarCheck" size={18} />{siteText("Home.Home.027")}</span>
            <span><Icon name="HandCoins" size={18} />{siteText("Home.Home.028")}</span>
          </div>
          <SearchBar />
          <div className="chips" aria-label={siteText("Home.Home.029")}>{content.display.heroBoards.map(board => <span key={board}>{board}</span>)}</div>
        </div>
      </section>

      <section className="block">
        <div className="wrap">
          <div className="center-head">
            <p className="eyebrow">{siteText("Home.Home.030")}</p>
            <h2>{siteText("Home.Home.031")}</h2>
            <p>{siteText("Home.Home.032")}</p>
          </div>
          <div className="subjects">
            {SUBJECT_PAGES.slice(0, content.display.featuredSubjects).map(s => <Link key={s.slug} className="subject" to={`/tuition/${s.slug}`}>
                <span className="ico"><Icon name={s.icon} size={26} /></span>
                <div>
                  <span className="cls">{s.classes}</span>
                  <h3>{s.name} {s.slug === 'all-subjects' ? 'tuition' : siteText("Home.Home.033")}</h3>
                  <p>{s.blurb}</p>
                </div>
              </Link>)}
          </div>
          <div className="row" style={{
          justifyContent: 'center',
          marginTop: 36
        }}>
            <Link className="btn sun" to="/post-requirement">{siteText("Home.Home.034")}</Link><Link className="btn ghost" to="/subjects">{siteText("Home.Home.035")}</Link>
          </div>
        </div>
      </section>

      <section className="block soft">
        <div className="wrap">
          <div className="head">
            <div><p className="eyebrow">{siteText("Home.Home.036")}</p><h2>{siteText("Home.Home.037")}</h2></div>
            <p>{siteText("Home.Home.038")}</p>
          </div>
          <div className="levels">
            {LEVEL_PAGES.map(l => <Link key={l.id} className="level" to={`/tutors?level=${l.id}`}>
                <Photo name={l.image} w={700} />
                <div className="body">
                  <span className="cls">{l.label}</span>
                  <h3>{l.title}</h3>
                  <ul>{l.points.map(p => <li key={p}>{p}</li>)}</ul>
                </div>
              </Link>)}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="wrap split">
          <div className="collage">
            <Photo name="homework" w={900} />
            <Photo name="classroom" w={700} />
            <Photo name="senior" w={700} />
          </div>
          <div className="stack" style={{
          gap: 18
        }}>
            <p className="eyebrow">{siteText("Home.Home.039")}{BRAND}</p>
            <h2>{siteText("Home.Home.040")}</h2>
            <p className="muted">{siteText("Home.Home.041")}</p>
            <div className="features">
              {FEATURES.map(([icon, title, text]) => <div className="feature" key={title}>
                  <span className="ico"><Icon name={icon} size={22} /></span>
                  <div><h4>{title}</h4><p>{text}</p></div>
                </div>)}
            </div>
            <div className="row"><Link className="btn" to="/tutors">{siteText("Home.Home.042")}</Link></div>
          </div>
        </div>
      </section>

      <section className="block soft"><div className="wrap replacement-callout stack">
        <p className="eyebrow">{siteText("Home.Home.043")}</p>
        <h2>{siteText("Home.Home.044")}</h2>
        <blockquote>{siteText("Home.Home.045")}</blockquote>
        <p>{siteText("Home.Home.046")}</p>
        <div className="row"><Link className="btn sun" to="/post-requirement">{siteText("Home.Home.047")}</Link><Link className="btn ghost" to="/tutors">{siteText("Home.Home.048")}</Link></div>
      </div></section>
      <section className="block soft">
        <div className="wrap">
          <div className="head">
            <div><p className="eyebrow">{siteText("Home.Home.049")}</p><h2>{siteText("Home.Home.050")}</h2></div>
            <Link className="btn ghost" to="/tutors">{siteText("Home.Home.051")}</Link>
          </div>
          <div className="grid3">
            {featured.loading && <p className="muted">{siteText("Home.Home.052")}</p>}
            {featured.error && <div className="empty">{featured.error}</div>}
            {featured.data?.items.length === 0 && <div className="empty">{siteText("Home.Home.053")}<Link to="/become-a-tutor">{siteText("Home.Home.054")}</Link>{siteText("Home.Home.055")}</div>}
            {featured.data?.items.map(t => <TutorCard key={t.id} t={t} />)}
          </div>
        </div>
      </section>

      <section className="block band">
        <div className="wrap split top">
          <div>
            <p className="eyebrow">{siteText("Home.Home.056")}</p>
            <h2>{siteText("Home.Home.057")}</h2>
            <ol className="steps">
              <li><div><h3>{siteText("Home.Home.058")}</h3><p>{siteText("Home.Home.059")}</p></div></li>
              <li><div><h3>{siteText("Home.Home.060")}</h3><p>{siteText("Home.Home.061")}</p></div></li>
              <li><div><h3>{siteText("Home.Home.062")}</h3><p>{siteText("Home.Home.063")}</p></div></li>
            </ol>
            <Link className="btn sun" style={{
            marginTop: 24
          }} to="/post-requirement">{siteText("Home.Home.064")}</Link>
          </div>
          <div>
            <p className="eyebrow">{siteText("Home.Home.065")}</p>
            <h2>{siteText("Home.Home.066")}</h2>
            <ol className="steps">
              <li><div><h3>{siteText("Home.Home.067")}</h3><p>{siteText("Home.Home.068")}</p></div></li>
              <li><div><h3>{siteText("Home.Home.069")}{settings?.registrationFee ?? ''}{siteText("Home.Home.070")}</h3><p>{siteText("Home.Home.071")}</p></div></li>
              <li><div><h3>{siteText("Home.Home.072")}</h3><p>{siteText("Home.Home.073")}</p></div></li>
            </ol>
            <Link className="btn ghost-white" style={{
            marginTop: 24
          }} to="/become-a-tutor">{siteText("Home.Home.074")}</Link>
          </div>
        </div>
      </section>

      <section className="block">
        <div className="wrap">
          <div className="head">
            <div><p className="eyebrow">{siteText("Home.Home.075")}</p><h2>{siteText("Home.Home.076")}</h2></div>
            <Link className="btn ghost" to="/home-tuition">{siteText("Home.Home.077")}</Link>
          </div>
          <div className="cities">
            {CITIES.map(c => <Link key={c.slug} className="city" to={`/home-tuition/${c.slug}`}>
                <b>{c.name}</b><span>{siteText("Home.Home.078")}{c.areas.slice(0, 2).join(', ')}{siteText("Home.Home.079")}</span>
              </Link>)}
          </div>
        </div>
      </section>

      <section className="block soft">
        <div className="wrap">
          <div className="center-head"><p className="eyebrow">{siteText("Home.Home.080")}</p><h2>{siteText("Home.Home.081")}</h2></div>
          <TrustChecklist />
        </div>
      </section>

      <section className="block">
        <div className="wrap split top">
          <div className="stack" style={{
          gap: 14
        }}>
            <p className="eyebrow">{siteText("Home.Home.082")}</p>
            <h2>{siteText("Home.Home.083")}</h2>
            <p className="muted">{siteText("Home.Home.084")}</p>
            <Photo name="online" w={900} className="rounded" />
          </div>
          <Faq items={faqs} />
        </div>
      </section>

      <section className="block soft"><div className="wrap"><ContactOptions compact /></div></section>
      <section className="wrap" style={{
      paddingTop: 8
    }}>
        <CtaBand />
      </section>
    </>;
}

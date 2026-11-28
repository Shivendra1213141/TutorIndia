import { useSiteContent } from "../lib/content.jsx";
import { catalogView } from '../../../shared/catalog.js';
import { Link, useParams } from 'react-router-dom';
import { api, qs } from '../lib/api.js';
import { Seo, ldBreadcrumbs, ldFaq, useSiteUrl } from '../lib/ssr.jsx';
import { useLoad, TutorCard, Photo, Icon, Faq, Breadcrumbs } from '../components/ui.jsx';
import { SearchBar, CtaBand } from './Home.jsx';
import { NotFound } from './Static.jsx';
const tutorsKey = p => '/tutors' + qs({
  ...p,
  limit: 9
});
function TutorGrid({
  k,
  emptyText
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    data,
    loading,
    error
  } = useLoad(() => api(k), [k], k);
  return <div className="grid3">
      {loading && <p className="muted">{siteText("SeoPages.TutorGrid.001")}</p>}
      {error && <div className="empty">{error}</div>}
      {data?.items.length === 0 && <div className="empty">{emptyText} <Link to="/post-requirement">{siteText("SeoPages.TutorGrid.002")}</Link>{siteText("SeoPages.TutorGrid.003")}</div>}
      {data?.items.map(t => <TutorCard key={t.id} t={t} />)}
    </div>;
}
const service = (content, siteUrl, name, area, path) => ({
  '@type': 'Service',
  name,
  serviceType: 'Home tuition',
  url: siteUrl + path,
  provider: {
    '@type': 'EducationalOrganization',
    name: content.branding.name,
    url: `${siteUrl}/`
  },
  areaServed: area ? {
    '@type': 'City',
    name: area
  } : {
    '@type': 'Place',
    name: content.branding.region
  },
  audience: {
    '@type': 'EducationalAudience',
    educationalRole: 'student'
  }
});

/* ---------- /home-tuition ---------- */
export function CitiesIndex() {
  const {
    copy: siteText,
    content,
    REGION,
    CITIES,
    subjectBySlug
  } = useSiteContent();
  const siteUrl = useSiteUrl();
  return <>
      <Seo title={siteText("SeoPages.CitiesIndex.004", [REGION])} description={siteText("SeoPages.CitiesIndex.005")} jsonLd={[service(content, siteUrl, `Home tuition in ${REGION}`, null, '/home-tuition'), ldBreadcrumbs(siteUrl, [['Home', '/'], ['Home tuition', '/home-tuition']])]} />
      <section className="page-hero">
        <div className="wrap stack" style={{
        gap: 10
      }}>
          <Breadcrumbs items={[[siteText("SeoPages.CitiesIndex.006"), '/'], [siteText("SeoPages.CitiesIndex.007"), '/home-tuition']]} />
          <h1>{siteText("SeoPages.CitiesIndex.008")}{REGION}</h1>
          <p>{siteText("SeoPages.CitiesIndex.009")}</p>
        </div>
      </section>
      <div className="wrap page-pad stack" style={{
      gap: 40
    }}>
        <div className="cities">
          {CITIES.map(c => <Link key={c.slug} className="city" to={`/home-tuition/${c.slug}`}>
              <b>{siteText("SeoPages.CitiesIndex.010")}{c.name}</b><span>{c.areas.slice(0, 4).join(', ')}</span>
            </Link>)}
        </div>
        <div className="stack">
          <h2>{siteText("SeoPages.CitiesIndex.011")}</h2>
          <div className="link-cloud">
            {CITIES.flatMap(c => content.display.popularSubjects.map(s => <Link key={c.slug + s} to={`/home-tuition/${c.slug}/${s}`}>{subjectBySlug(s)?.name}{siteText("SeoPages.CitiesIndex.012")}{c.name}</Link>))}
          </div>
        </div>
        <CtaBand />
      </div>
    </>;
}

/* ---------- /home-tuition/:city ---------- */
export const citySsr = ({
  params,
  content
}) => {
  const {
    cityBySlug
  } = catalogView(content);
  const c = cityBySlug(params.city);
  return c ? [tutorsKey({
    city: c.name
  })] : {
    status: 404
  };
};
export function CityPage() {
  const {
    copy: siteText,
    content,
    BRAND,
    CITIES,
    SUBJECT_PAGES,
    cityBySlug,
    cityFaqs,
    FEATURES
  } = useSiteContent();
  const {
    city
  } = useParams();
  const siteUrl = useSiteUrl();
  const c = cityBySlug(city);
  if (!c) return <NotFound />;
  const path = `/home-tuition/${c.slug}`;
  const faqs = cityFaqs(c);
  const crumbs = [[siteText("SeoPages.CityPage.013"), '/'], [siteText("SeoPages.CityPage.014"), '/home-tuition'], [c.name, path]];
  return <>
      <Seo title={siteText("SeoPages.CityPage.015", [c.name])} description={siteText("SeoPages.CityPage.016", [c.name])} path={path} jsonLd={[service(content, siteUrl, `Home tuition in ${c.name}`, c.name, path), ldBreadcrumbs(siteUrl, crumbs), ldFaq(faqs)]} />
      <section className="photo-hero compact">
        <Photo name="hero" eager w={1800} />
        <div className="wrap">
          <Breadcrumbs items={crumbs} />
          <h1>{siteText("SeoPages.CityPage.017")}{c.name}</h1>
          <p className="lede">{siteText("SeoPages.CityPage.018")}{c.name}{siteText("SeoPages.CityPage.019")}{c.areas.slice(0, 4).join(', ')}{siteText("SeoPages.CityPage.020")}</p>
          <SearchBar initial={{
          city: c.name
        }} />
        </div>
      </section>

      <section className="block">
        <div className="wrap">
          <div className="head">
            <div><p className="eyebrow">{c.name}</p><h2>{siteText("SeoPages.CityPage.021")}{c.name}</h2></div>
            <Link className="btn ghost" to={`/tutors?city=${encodeURIComponent(c.name)}`}>{siteText("SeoPages.CityPage.022")}{c.name}</Link>
          </div>
          <TutorGrid k={tutorsKey({
          city: c.name
        })} emptyText={siteText("SeoPages.CityPage.023", [c.name])} />
        </div>
      </section>

      <section className="block soft">
        <div className="wrap">
          <div className="head"><div><p className="eyebrow">{siteText("SeoPages.CityPage.024")}</p><h2>{siteText("SeoPages.CityPage.025")}{c.name}</h2></div></div>
          <div className="subjects">
            {SUBJECT_PAGES.map(s => <Link key={s.slug} className="subject" to={`${path}/${s.slug}`}>
                <span className="ico"><Icon name={s.icon} size={24} /></span>
                <div><span className="cls">{s.classes}</span><h3>{s.slug === 'all-subjects' ? siteText("SeoPages.CityPage.026") : s.name}{siteText("SeoPages.CityPage.027")}{c.name}</h3></div>
              </Link>)}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="wrap split">
          <div className="prose">
            <p className="eyebrow">{siteText("SeoPages.CityPage.028")}</p>
            <h2>{siteText("SeoPages.CityPage.029")}{c.name}{siteText("SeoPages.CityPage.030")}</h2>
            <p>{c.intro}</p>
            <p>{siteText("SeoPages.CityPage.031")}{c.name}{siteText("SeoPages.CityPage.032")}{BRAND}{siteText("SeoPages.CityPage.033")}</p>
            <p>{siteText("SeoPages.CityPage.034")}{c.name}{siteText("SeoPages.CityPage.035")}</p>
            <p>{siteText("SeoPages.CityPage.036")}</p>
            <h3>{siteText("SeoPages.CityPage.037")}{c.name}</h3>
            <p>{siteText("SeoPages.CityPage.038")}</p>
            <div className="chips">
              {c.areas.map(a => <Link key={a} to={`/tutors?city=${encodeURIComponent(c.name)}&q=${encodeURIComponent(a)}`}>{a}</Link>)}
            </div>
          </div>
          <div className="features">
            {FEATURES.map(([icon, title, text]) => <div className="feature" key={title}>
                <span className="ico"><Icon name={icon} size={22} /></span>
                <div><h4>{title}</h4><p>{text}</p></div>
              </div>)}
          </div>
        </div>
      </section>

      <section className="block soft">
        <div className="wrap split top">
          <div className="stack" style={{
          gap: 12
        }}>
            <p className="eyebrow">{siteText("SeoPages.CityPage.039")}</p>
            <h2>{siteText("SeoPages.CityPage.040")}{c.name}{siteText("SeoPages.CityPage.041")}</h2>
          </div>
          <Faq items={faqs} />
        </div>
      </section>

      <section className="block">
        <div className="wrap stack" style={{
        gap: 28
      }}>
          <CtaBand title={siteText("SeoPages.CityPage.042", [c.name])} />
          <Link to={`/online-tuition/${c.slug}`}>{siteText("SeoPages.CityPage.043")}{c.name}{siteText("SeoPages.CityPage.044")}</Link>
          <div className="stack">
            <h3>{siteText("SeoPages.CityPage.045")}</h3>
            <div className="link-cloud">
              {CITIES.filter(x => x.slug !== c.slug).map(x => <Link key={x.slug} to={`/home-tuition/${x.slug}`}>{siteText("SeoPages.CityPage.046")}{x.name}</Link>)}
            </div>
          </div>
        </div>
      </section>
    </>;
}

/* ---------- /home-tuition/:city/:subject ---------- */
export const citySubjectSsr = ({
  params,
  content
}) => {
  const {
    cityBySlug,
    subjectBySlug
  } = catalogView(content);
  const c = cityBySlug(params.city);
  const s = subjectBySlug(params.subject);
  return c && s ? [tutorsKey({
    city: c.name,
    subject: s.name
  })] : {
    status: 404
  };
};
export function CitySubjectPage() {
  const {
    copy: siteText,
    content,
    BRAND,
    CITIES,
    SUBJECT_PAGES,
    cityBySlug,
    subjectBySlug
  } = useSiteContent();
  const {
    city,
    subject
  } = useParams();
  const siteUrl = useSiteUrl();
  const c = cityBySlug(city);
  const s = subjectBySlug(subject);
  if (!c || !s) return <NotFound />;
  const path = `/home-tuition/${c.slug}/${s.slug}`;
  const heading = siteText("SeoPages.CitySubjectPage.047", [siteText('seo.subjectTitle', [s.name]), c.name]);
  const crumbs = [[siteText("SeoPages.CitySubjectPage.048"), '/'], [siteText("SeoPages.CitySubjectPage.049"), '/home-tuition'], [c.name, `/home-tuition/${c.slug}`], [s.name, path]];
  const faqs = [[siteText("SeoPages.CitySubjectPage.050", [s.label.toLowerCase(), c.name]), siteText("SeoPages.CitySubjectPage.051", [s.name, c.name, s.name])], [siteText("SeoPages.CitySubjectPage.052", [s.name, c.name]), siteText("SeoPages.CitySubjectPage.053", [s.name, BRAND, s.classes])], [siteText("SeoPages.CitySubjectPage.054", [s.name]), siteText("SeoPages.CitySubjectPage.055")]];
  return <>
      <Seo title={heading} description={siteText("SeoPages.CitySubjectPage.056", [s.name, c.name, s.classes])} path={path} jsonLd={[service(content, siteUrl, heading, c.name, path), ldBreadcrumbs(siteUrl, crumbs), ldFaq(faqs)]} />
      <section className="photo-hero compact">
        <Photo name={s.image} eager w={1800} />
        <div className="wrap">
          <Breadcrumbs items={crumbs} />
          <h1>{heading}</h1>
          <p className="lede">{s.blurb}{siteText("SeoPages.CitySubjectPage.057")}{c.name}{siteText("SeoPages.CitySubjectPage.058")}{s.classes}{siteText("SeoPages.CitySubjectPage.059")}</p>
          <SearchBar initial={{
          city: c.name,
          subject: s.name
        }} />
        </div>
      </section>

      <section className="block">
        <div className="wrap">
          <div className="head"><div><p className="eyebrow">{c.name}</p><h2>{s.name}{siteText("SeoPages.CitySubjectPage.060")}{c.name}</h2></div></div>
          <TutorGrid k={tutorsKey({
          city: c.name,
          subject: s.name
        })} emptyText={siteText("SeoPages.CitySubjectPage.061", [s.name, c.name])} />
        </div>
      </section>

      <section className="block soft">
        <div className="wrap split top">
          <div className="prose">
            <p className="eyebrow">{siteText("SeoPages.CitySubjectPage.062")}</p>
            <h2>{s.name}{siteText("SeoPages.CitySubjectPage.063")}{c.name}</h2>
            <p>{s.blurb}</p>
            <p>{siteText("SeoPages.CitySubjectPage.064")}</p>
            <ul className="stack" style={{
            gap: 6,
            paddingLeft: 20,
            margin: 0
          }}>
              {s.topics.map(t => <li key={t}>{t}</li>)}
            </ul>
          </div>
          <Faq items={faqs} />
        </div>
      </section>

      <section className="block">
        <div className="wrap stack" style={{
        gap: 28
      }}>
          <CtaBand title={siteText("SeoPages.CitySubjectPage.065", [s.name, c.name])} />
          <div className="split top">
            <div className="stack">
              <h3>{siteText("SeoPages.CitySubjectPage.066")}{c.name}</h3>
              <div className="link-cloud">
                {SUBJECT_PAGES.filter(x => x.slug !== s.slug).map(x => <Link key={x.slug} to={`/home-tuition/${c.slug}/${x.slug}`}>{x.name}{siteText("SeoPages.CitySubjectPage.067")}{c.name}</Link>)}
              </div>
            </div>
            <div className="stack">
              <h3>{s.name}{siteText("SeoPages.CitySubjectPage.068")}</h3>
              <div className="link-cloud">
                {CITIES.filter(x => x.slug !== c.slug).map(x => <Link key={x.slug} to={`/home-tuition/${x.slug}/${s.slug}`}>{s.name}{siteText("SeoPages.CitySubjectPage.069")}{x.name}</Link>)}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>;
}

/* ---------- /tuition/:subject ---------- */
export const subjectSsr = ({
  params,
  content
}) => {
  const {
    subjectBySlug
  } = catalogView(content);
  const s = subjectBySlug(params.subject);
  return s ? [tutorsKey({
    subject: s.name
  })] : {
    status: 404
  };
};
export function SubjectPage() {
  const {
    copy: siteText,
    content,
    REGION,
    CITIES,
    SUBJECT_PAGES,
    subjectBySlug
  } = useSiteContent();
  const {
    subject
  } = useParams();
  const siteUrl = useSiteUrl();
  const s = subjectBySlug(subject);
  if (!s) return <NotFound />;
  const path = `/tuition/${s.slug}`;
  const heading = s.slug === 'all-subjects' ? siteText("SeoPages.SubjectPage.070") : siteText("SeoPages.SubjectPage.071", [s.name]);
  const crumbs = [[siteText("SeoPages.SubjectPage.072"), '/'], [siteText("SeoPages.SubjectPage.073"), '/tuition/all-subjects'], [s.name, path]];
  const faqs = [[siteText("SeoPages.SubjectPage.074", [s.name]), siteText("SeoPages.SubjectPage.075", [s.blurb, s.topics.slice(0, 4).join(', ').toLowerCase()])], [siteText("SeoPages.SubjectPage.076", []), siteText("SeoPages.SubjectPage.077", [s.classes])], [siteText("SeoPages.SubjectPage.078", [s.name]), siteText("SeoPages.SubjectPage.079")]];
  return <>
      <Seo title={siteText("SeoPages.SubjectPage.080", [heading])} description={siteText("SeoPages.SubjectPage.081", [s.name, REGION, s.classes])} path={path} jsonLd={[service(content, siteUrl, heading, null, path), ldBreadcrumbs(siteUrl, crumbs), ldFaq(faqs)]} />
      <section className="photo-hero compact">
        <Photo name={s.image} eager w={1800} />
        <div className="wrap">
          <Breadcrumbs items={crumbs} />
          <h1>{heading}</h1>
          <p className="lede">{s.blurb}</p>
          <SearchBar initial={{
          subject: s.name
        }} />
        </div>
      </section>

      <section className="block">
        <div className="wrap">
          <div className="head"><div><p className="eyebrow">{s.classes}</p><h2>{siteText("SeoPages.SubjectPage.082")}{s.name}{siteText("SeoPages.SubjectPage.083")}</h2></div>
            <Link className="btn ghost" to={`/tutors?subject=${encodeURIComponent(s.name)}`}>{siteText("SeoPages.SubjectPage.084")}{s.name}{siteText("SeoPages.SubjectPage.085")}</Link></div>
          <TutorGrid k={tutorsKey({
          subject: s.name
        })} emptyText={siteText("SeoPages.SubjectPage.086", [s.name])} />
        </div>
      </section>

      <section className="block soft">
        <div className="wrap split top">
          <div className="prose">
            <p className="eyebrow">{siteText("SeoPages.SubjectPage.087")}</p>
            <h2>{siteText("SeoPages.SubjectPage.088")}{s.name}{siteText("SeoPages.SubjectPage.089")}</h2>
            <ul className="stack" style={{
            gap: 6,
            paddingLeft: 20,
            margin: 0
          }}>{s.topics.map(t => <li key={t}>{t}</li>)}</ul>
            <h3>{s.name}{siteText("SeoPages.SubjectPage.090")}</h3>
            <div className="link-cloud">
              {CITIES.map(c => <Link key={c.slug} to={`/home-tuition/${c.slug}/${s.slug}`}>{s.name}{siteText("SeoPages.SubjectPage.091")}{c.name}</Link>)}
            </div>
          </div>
          <Faq items={faqs} />
        </div>
      </section>

      <section className="block">
        <div className="wrap stack" style={{
        gap: 28
      }}>
          <CtaBand title={siteText("SeoPages.SubjectPage.092", [s.name])} />
          <div className="stack">
            <h3>{siteText("SeoPages.SubjectPage.093")}</h3>
            <div className="link-cloud">
              {SUBJECT_PAGES.filter(x => x.slug !== s.slug).map(x => <Link key={x.slug} to={`/tuition/${x.slug}`}>{x.name}{siteText("SeoPages.SubjectPage.094")}</Link>)}
            </div>
          </div>
        </div>
      </section>
    </>;
}

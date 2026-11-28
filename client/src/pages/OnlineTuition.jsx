import { useSiteContent } from "../lib/content.jsx";
import { catalogView } from '../../../shared/catalog.js';
import { Link, useParams } from 'react-router-dom';
import { api, qs } from '../lib/api.js';
import { Seo, ldBreadcrumbs, useSiteUrl } from '../lib/ssr.jsx';
import { useLoad, TutorCard, Breadcrumbs } from '../components/ui.jsx';
import { SearchBar } from './Home.jsx';
import { NotFound } from './Static.jsx';
import ContactOptions from '../components/ContactOptions.jsx';
const keyFor = city => '/tutors' + qs({
  city,
  mode: 'online',
  limit: 9
});
export const ssr = ({
  params,
  content
}) => {
  const {
    cityBySlug
  } = catalogView(content);
  const city = cityBySlug(params.city);
  return city ? [keyFor(city.name)] : {
    status: 404
  };
};
export default function OnlineTuition() {
  const {
    copy: siteText,
    cityBySlug,
    BRAND
  } = useSiteContent();
  const {
    city: slug
  } = useParams();
  const city = cityBySlug(slug);
  const siteUrl = useSiteUrl();
  const key = city ? keyFor(city.name) : '';
  const {
    data,
    error
  } = useLoad(() => city ? api(key) : Promise.resolve(null), [key], key);
  if (!city) return <NotFound />;
  const path = `/online-tuition/${city.slug}`;
  const crumbs = [[siteText("OnlineTuition.OnlineTuition.001"), '/'], [siteText("OnlineTuition.OnlineTuition.002", [city.name]), `/home-tuition/${city.slug}`], [siteText("OnlineTuition.OnlineTuition.003"), path]];
  return <>
    <Seo title={siteText("OnlineTuition.OnlineTuition.004", [city.name])} description={siteText("OnlineTuition.OnlineTuition.005", [city.name])} path={path} jsonLd={[ldBreadcrumbs(siteUrl, crumbs), {
      '@type': 'Service',
      name: `Online tuition in ${city.name}`,
      serviceType: 'Online tuition',
      url: siteUrl + path,
      areaServed: {
        '@type': 'City',
        name: city.name
      },
      provider: {
        '@type': 'Organization',
        name: BRAND,
        url: siteUrl
      }
    }]} />
    <section className="page-hero"><div className="wrap stack"><Breadcrumbs items={crumbs} /><h1>{siteText("OnlineTuition.OnlineTuition.006")}{city.name}</h1><p>{siteText("OnlineTuition.OnlineTuition.007")}</p><SearchBar initial={{
          city: city.name,
          mode: 'online'
        }} /></div></section>
    <div className="wrap page-pad stack" style={{
      gap: 32
    }}><h2>{siteText("OnlineTuition.OnlineTuition.008")}</h2>
      {error && <p>{error}</p>}
      {data?.items.length === 0 && <p>{siteText("OnlineTuition.OnlineTuition.009")}<Link to="/post-requirement?mode=online">{siteText("OnlineTuition.OnlineTuition.010")}</Link>{siteText("OnlineTuition.OnlineTuition.011")}</p>}
      <div className="grid3">{data?.items.map(t => <TutorCard key={t.id} t={t} />)}</div>
      <ContactOptions />
    </div>
  </>;
}

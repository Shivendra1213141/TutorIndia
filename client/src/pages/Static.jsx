import { useSiteContent } from "../lib/content.jsx";
import { Link } from 'react-router-dom';
import { Seo } from '../lib/ssr.jsx';
import { useSettings } from '../components/Layout.jsx';
import { TrustChecklist, CtaBand } from './Home.jsx';
import ContactOptions from '../components/ContactOptions.jsx';
export function HowItWorks() {
  const {
    copy: siteText,
    BRAND
  } = useSiteContent();
  const settings = useSettings();
  const amount = settings ? `₹${settings.registrationFee}` : siteText("Static.HowItWorks.001");
  return <>
      <Seo title={siteText("Static.HowItWorks.002")} description={siteText("Static.HowItWorks.003", [BRAND])} />
      <section className="page-hero"><div className="wrap"><h1>{siteText("Static.HowItWorks.004")}{BRAND}{siteText("Static.HowItWorks.005")}</h1><p>{siteText("Static.HowItWorks.006")}</p></div></section>
      <section className="block">
        <div className="wrap split top">
          <div>
            <p className="eyebrow">{siteText("Static.HowItWorks.007")}</p>
            <h2>{siteText("Static.HowItWorks.008")}</h2>
            <ol className="steps">
              <li><div><h3>{siteText("Static.HowItWorks.009")}</h3><p>{siteText("Static.HowItWorks.010")}</p></div></li>
              <li><div><h3>{siteText("Static.HowItWorks.011")}</h3><p>{siteText("Static.HowItWorks.012")}</p></div></li>
              <li><div><h3>{siteText("Static.HowItWorks.013")}</h3><p>{siteText("Static.HowItWorks.014")}</p></div></li>
              <li><div><h3>{siteText("Static.HowItWorks.015")}</h3><p>{siteText("Static.HowItWorks.016")}</p></div></li>
            </ol>
            <Link className="btn sun" style={{
            marginTop: 22
          }} to="/post-requirement">{siteText("Static.HowItWorks.017")}</Link>
          </div>
          <div>
            <p className="eyebrow">{siteText("Static.HowItWorks.018")}</p>
            <h2>{amount}{siteText("Static.HowItWorks.019")}</h2>
            <ol className="steps">
              <li><div><h3>{siteText("Static.HowItWorks.020")}</h3><p>{siteText("Static.HowItWorks.021")}</p></div></li>
              <li><div><h3>{siteText("Static.HowItWorks.022")}</h3><p>{siteText("Static.HowItWorks.023")}</p></div></li>
              <li><div><h3>{siteText("Static.HowItWorks.024")}</h3><p>{siteText("Static.HowItWorks.025")}</p></div></li>
              <li><div><h3>{siteText("Static.HowItWorks.026")}</h3><p>{siteText("Static.HowItWorks.027")}</p></div></li>
            </ol>
            <Link className="btn" style={{
            marginTop: 22
          }} to="/become-a-tutor">{siteText("Static.HowItWorks.028")}</Link>
          </div>
        </div>
      </section>
      <section className="block soft"><div className="wrap"><TrustChecklist /></div></section>
      <section className="wrap" style={{
      paddingTop: 56
    }}><CtaBand /></section>
    </>;
}
export function Contact() {
  const {
    copy: siteText
  } = useSiteContent();
  return <>
    <Seo title={siteText("Static.Contact.029")} description={siteText("Static.Contact.030")} />
    <div className="wrap page-pad stack"><h1>{siteText("Static.Contact.031")}</h1><ContactOptions /><p className="muted">{siteText("Static.Contact.032")}</p></div>
  </>;
}
export function Terms() {
  const {
    copy: siteText,
    BRAND
  } = useSiteContent();
  return <div className="wrap page-pad narrow stack">
      <Seo title={siteText("Static.Terms.033")} description={siteText("Static.Terms.034", [BRAND])} />
      <h1>{siteText("Static.Terms.035")}</h1>
      <p className="muted">{siteText("Static.Terms.036")}</p>
      <div className="stack">
        <h3>{siteText("Static.Terms.037")}</h3>
        <p>{siteText("Static.Terms.038")}{BRAND}{siteText("Static.Terms.039")}</p>
        <h3>{siteText("Static.Terms.040")}</h3>
        <p>{siteText("Static.Terms.041")}{BRAND}{siteText("Static.Terms.042")}</p>
        <h3>{siteText("Static.Terms.043")}</h3>
        <p>{siteText("Static.Terms.044")}</p>
        <h3>{siteText("Static.Terms.045")}</h3>
        <p>{siteText("Static.Terms.046")}</p>
      </div>
    </div>;
}
export function NotFound() {
  const {
    copy: siteText
  } = useSiteContent();
  return <div className="wrap page-pad narrow stack">
      <Seo title={siteText("Static.NotFound.047")} description={siteText("Static.NotFound.048")} noindex />
      <h1>{siteText("Static.NotFound.049")}</h1>
      <p className="muted">{siteText("Static.NotFound.050")}</p>
      <div className="row"><Link className="btn" to="/">{siteText("Static.NotFound.051")}</Link><Link className="btn ghost" to="/tutors">{siteText("Static.NotFound.052")}</Link><Link className="btn ghost" to="/home-tuition">{siteText("Static.NotFound.053")}</Link></div>
    </div>;
}

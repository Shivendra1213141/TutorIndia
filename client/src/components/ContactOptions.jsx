import { useSiteContent } from "../lib/content.jsx";
import { Link } from 'react-router-dom';
import { useSettings } from './Layout.jsx';
import { phoneNumber } from '../lib/contact.js';
import { whatsappGroupUrl } from '../../../shared/contact.js';
export default function ContactOptions({
  compact = false
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const settings = useSettings();
  const groupUrl = whatsappGroupUrl(settings?.whatsappGroupUrl);
  return <section className={`contact-options ${compact ? 'compact' : 'panel'}`} aria-label={siteText("ContactOptions.ContactOptions.001")}>
    <div className="stack">
      <p className="eyebrow">{siteText("ContactOptions.ContactOptions.002")}</p>
      <h2>{siteText("ContactOptions.ContactOptions.003")}</h2>
      <p>{siteText("ContactOptions.ContactOptions.004")}</p>
      <div className="row">
        {groupUrl && <a className="btn" href={groupUrl} target="_blank" rel="noopener noreferrer">{siteText("ContactOptions.ContactOptions.005")}</a>}
        {settings?.supportPhone && <a className="btn ghost" href={`tel:+${phoneNumber(settings.supportPhone)}`}>{siteText("ContactOptions.ContactOptions.006")}{phoneNumber(settings.supportPhone)}</a>}
        {settings?.supportEmail && <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a>}
      </div>
      <div className="service-choices">
        {[[siteText("ContactOptions.ContactOptions.007"), '/post-requirement', siteText("ContactOptions.ContactOptions.008")], [siteText("ContactOptions.ContactOptions.009"), '/post-requirement?mode=online', siteText("ContactOptions.ContactOptions.010")], [siteText("ContactOptions.ContactOptions.011"), '/become-a-tutor', siteText("ContactOptions.ContactOptions.012")], [siteText("ContactOptions.ContactOptions.013"), '/post-requirement?service=guidance', siteText("ContactOptions.ContactOptions.014")]].map(([label, href, text]) => <div className="service-choice" key={label}>
          <h3>{label}</h3><p>{text}</p>
          <Link to={href}>{siteText("ContactOptions.ContactOptions.015")}</Link>
        </div>)}
      </div>
    </div>
  </section>;
}

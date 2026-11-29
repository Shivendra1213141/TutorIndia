import { useSiteContent } from "../lib/content.jsx";
export default function LocationFields({
  prefix,
  value,
  onChange,
  required = true
}) {
  const {
    copy: siteText,
    CITIES
  } = useSiteContent();
  const city = CITIES.find(c => c.name === value.city);
  const areas = city?.areas || [];
  return <>
    <div className="field"><label htmlFor={`${prefix}City`}>{siteText("LocationFields.LocationFields.001")}</label>
      <select id={`${prefix}City`} required={required} value={value.city || ''} onChange={e => onChange({
        ...value,
        city: e.target.value,
        area: ''
      })}>
        <option value="">{required ? siteText("LocationFields.LocationFields.002") : siteText("LocationFields.LocationFields.003")}</option>
        {CITIES.map(c => <option key={c.slug}>{c.name}</option>)}
      </select></div>
    <div className="field"><label htmlFor={`${prefix}Area`}>{siteText("LocationFields.LocationFields.004")}</label>
      <input id={`${prefix}Area`} list={`${prefix}Areas`} value={value.area || ''} onChange={e => onChange({
        ...value,
        area: e.target.value
      })} placeholder={siteText("LocationFields.LocationFields.005")} />
      <datalist id={`${prefix}Areas`}>{areas.map(area => <option key={area} value={area} />)}</datalist></div>
  </>;
}

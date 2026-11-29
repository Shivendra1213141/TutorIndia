import { useSiteContent } from "../lib/content.jsx";
import { ChipSelect } from './ui.jsx';
import LocationFields from './LocationFields.jsx';
import SubjectPicker from './SubjectPicker.jsx';
export const EMPTY_PROFILE = {
  gender: '',
  qualification: '',
  experienceYears: 0,
  about: '',
  subjects: [],
  levels: [],
  boards: [],
  city: '',
  area: '',
  pincode: '',
  servicePincodes: '',
  mode: '',
  feeMin: ''
};

/** Converts form state to API payload. */
export const toPayload = p => ({
  ...p,
  experienceYears: Number(p.experienceYears) || 0,
  feeMin: Number(p.feeMin) || 0,
  servicePincodes: String(p.servicePincodes || '').split(/[\s,]+/).filter(x => /^\d{6}$/.test(x))
});
export function checkProfile(p) {
  if (!p.subjects.length) return 'Pick at least one subject.';
  if (!p.levels.length) return 'Pick at least one class group.';
  if (!p.boards.length) return 'Pick at least one board or exam.';
  return '';
}
export default function TutorProfileFields({
  p,
  setP
}) {
  const {
    copy: siteText,
    content,
    BOARDS,
    LEVEL_LABEL
  } = useSiteContent();
  const set = k => e => setP({
    ...p,
    [k]: e.target.value
  });
  return <div className="form-grid">
      <div className="field full"><label htmlFor="tQual">{siteText("TutorProfileFields.TutorProfileFields.001")}</label>
        <input id="tQual" required value={p.qualification} onChange={set('qualification')} placeholder={siteText("TutorProfileFields.TutorProfileFields.002")} />
        <span className="hint">{siteText("TutorProfileFields.TutorProfileFields.003")}</span></div>
      <div className="field"><label htmlFor="tExp">{siteText("TutorProfileFields.TutorProfileFields.004")}</label>
        <input id="tExp" type="number" min="0" max="60" value={p.experienceYears} onChange={set('experienceYears')} /></div>
      <div className="field"><label htmlFor="tGender">{siteText("TutorProfileFields.TutorProfileFields.005")}</label>
        <select id="tGender" value={p.gender} onChange={set('gender')}>
          <option value="">{siteText("TutorProfileFields.TutorProfileFields.006")}</option><option value="female">{siteText("TutorProfileFields.TutorProfileFields.007")}</option><option value="male">{siteText("TutorProfileFields.TutorProfileFields.008")}</option><option value="other">{siteText("TutorProfileFields.TutorProfileFields.009")}</option>
        </select></div>
      <SubjectPicker value={p.subjects} onChange={v => setP({
      ...p,
      subjects: v
    })} label={siteText("TutorProfileFields.TutorProfileFields.010")} />
      <div className="field full"><span className="label">{siteText("TutorProfileFields.TutorProfileFields.011")}</span>
        <ChipSelect options={Object.keys(LEVEL_LABEL)} labels={LEVEL_LABEL} value={p.levels} onChange={v => setP({
        ...p,
        levels: v
      })} /></div>
      <div className="field full"><span className="label">{siteText("TutorProfileFields.TutorProfileFields.012")}</span>
        <ChipSelect options={BOARDS} value={p.boards} onChange={v => setP({
        ...p,
        boards: v
      })} /></div>
      <LocationFields prefix="t" value={p} onChange={setP} />
      <div className="field"><label htmlFor="tPin">{siteText("TutorProfileFields.TutorProfileFields.013")}</label>
        <input id="tPin" required inputMode="numeric" pattern="\d{6}" title={siteText("TutorProfileFields.TutorProfileFields.014")} value={p.pincode} onChange={set('pincode')} /></div>
      <div className="field"><label htmlFor="tPins">{siteText("TutorProfileFields.TutorProfileFields.015")}</label>
        <input id="tPins" value={p.servicePincodes} onChange={set('servicePincodes')} placeholder={siteText("TutorProfileFields.TutorProfileFields.016")} /></div>
      <div className="field"><label htmlFor="tMode">{siteText("TutorProfileFields.TutorProfileFields.017")}</label>
        <select id="tMode" value={p.mode} onChange={set('mode')}>
          {content.catalog.modes.map(mode => <option key={mode.id} value={mode.id}>{mode.label}</option>)}
        </select></div>
      <div className="field"><label htmlFor="tFee">{siteText("TutorProfileFields.TutorProfileFields.021")}</label>
        <input id="tFee" type="number" min="0" step="100" value={p.feeMin} onChange={set('feeMin')} /></div>
      <div className="field full"><label htmlFor="tAbout">{siteText("TutorProfileFields.TutorProfileFields.022")}</label>
        <textarea id="tAbout" maxLength={1500} value={p.about} onChange={set('about')} placeholder={siteText("TutorProfileFields.TutorProfileFields.023")} /></div>
    </div>;
}

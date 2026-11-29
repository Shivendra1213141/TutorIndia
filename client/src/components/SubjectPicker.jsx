import { useSiteContent } from "../lib/content.jsx";
import { ChipSelect } from './ui.jsx';
export default function SubjectPicker({
  value,
  onChange,
  level = '',
  label
}) {
  const {
    copy: siteText,
    subjectsForLevel,
    LEVEL_LABELS
  } = useSiteContent();
  const subjects = subjectsForLevel(level);
  const groups = [...new Set(subjects.map(s => s.category))];
  return <div className="field full subject-picker">
    <span className="label">{label ?? siteText('subjectPicker.label')}{level ? ` · ${LEVEL_LABELS[level]}` : ''}</span>
    {groups.map(category => <details key={category} open={Boolean(level) || groups.length < 3}>
      <summary>{category}</summary>
      <ChipSelect options={subjects.filter(s => s.category === category).map(s => s.name)} value={value} onChange={onChange} />
    </details>)}
    {value.length > 0 && <p className="small muted">{siteText("SubjectPicker.SubjectPicker.001")}{value.join(', ')}</p>}
  </div>;
}

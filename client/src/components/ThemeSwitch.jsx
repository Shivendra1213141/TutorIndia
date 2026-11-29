import { useSiteContent } from '../lib/content.jsx';
import { useSyncExternalStore } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
const subscribe = callback => {
  window.addEventListener('tutorsetu:theme-change', callback);
  return () => window.removeEventListener('tutorsetu:theme-change', callback);
};
const getSnapshot = () => window.__TUTORSETU_THEME__?.getPreference() || 'system';
// A stable snapshot keeps server HTML and the first hydration render identical.
const getServerSnapshot = () => 'system';
const choices = [['light', 'theme.light', Sun], ['dark', 'theme.dark', Moon], ['system', 'theme.system', Monitor]];
export default function ThemeSwitch() {
    const { copy: siteText } = useSiteContent();
    const preference = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
    const index = choices.findIndex(([value]) => value === preference);
    const [, labelKey, Icon] = choices[index];
    const [next, nextLabelKey] = choices[(index + 1) % choices.length];
    const label = siteText(labelKey);

    return (
        <button
            className="theme-switch"
            type="button"
            title={`${label} → ${siteText(nextLabelKey)}`}
            aria-label={`${siteText('ThemeSwitch.ThemeSwitch.001')}: ${label}`}
            onClick={() => window.__TUTORSETU_THEME__?.setPreference(next)}
        >
            <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
        </button>
    );
}

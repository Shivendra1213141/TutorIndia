import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from './api.js';
import { catalogView } from '../../../shared/catalog.js';
import { assembleContent, contentSectionsForUrl, sectionQueryPath, matchesSection } from '../../../shared/content-sections.js';

export const CONTENT_UPDATED = 'content-updated';
export const SiteContentContext = createContext(null);
export { contentSectionsForUrl, sectionQueryPath };

export function useSiteContent() {
    const value = useContext(SiteContentContext);
    if (!value) throw new Error('Site content has not been loaded.');
    return value;
}

export function SiteContentProvider({ initial, children }) {
    const location = useLocation();
    const selectors = contentSectionsForUrl(location.pathname + location.search);
    const queryKey = sectionQueryPath(selectors);
    const [state, setState] = useState(() => ({
        records: Object.fromEntries((initial || []).map((section) => [section.key, section])),
        loaded: initial ? selectors : [], error: '',
    }));
    const loaded = (selector, current) => current.loaded.includes(selector) ||
        (!selector.endsWith('.*') && Boolean(current.records[selector]));
    useEffect(() => {
        let active = true;
        const merge = (sections, completed) => setState((current) => {
            const records = { ...current.records };
            for (const section of sections) {
                if (!records[section.key] || records[section.key].revision <= section.revision) records[section.key] = section;
            }
            return { records, loaded: [...new Set([...current.loaded, ...completed])], error: '' };
        });
        const load = (keys) => api(sectionQueryPath(keys)).then((data) => {
            if (active) merge(data.sections, keys);
        }).catch((error) => { if (active) setState((current) => ({ ...current, error: error.message })); });
        const missing = selectors.filter((key) => !loaded(key, state));
        if (missing.length) load(missing);
        const onPublished = (event) => {
            if (event.detail?.section) merge([event.detail.section], []);
            else load(selectors);
        };
        const onVisible = () => { if (document.visibilityState === 'visible') load(selectors); };
        window.addEventListener(CONTENT_UPDATED, onPublished);
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            active = false;
            window.removeEventListener(CONTENT_UPDATED, onPublished);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [queryKey]); // Each page requests only missing sections; published events update a single cache entry.
    const ready = selectors.every((key) => loaded(key, state));
    const value = useMemo(() => {
        if (!ready) return null;
        const sections = Object.values(state.records).filter((section) => selectors.some((selector) => matchesSection(section.key, selector)));
        const content = assembleContent(sections);
        const view = catalogView(content);
        return { ...view, LEVELS: content.catalog.levels, modeLabel: (mode) => view.MODE_LABEL[mode] || mode };
    }, [state.records, ready, queryKey]);
    if (!value) return <div role="status" className="wrap page-pad">{state.error || 'Loading site content…'}{state.error && <button className="btn" onClick={() => window.location.reload()}>Retry</button>}</div>;
    return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

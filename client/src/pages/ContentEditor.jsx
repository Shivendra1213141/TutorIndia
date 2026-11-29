import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { CONTENT_UPDATED } from '../lib/content.jsx';
import { useLoad, Alert } from '../components/ui.jsx';
import { contentDiff } from '../../../shared/content-patch.js';

const title = (key) => String(key).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_.-]/g, ' ');
const blank = (value) => Array.isArray(value) ? [] : value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blank(item)]))
  : typeof value === 'number' ? 0 : typeof value === 'boolean' ? false : '';

function Fields({ value, onChange, label, depth = 0 }) {
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === 'string')) return <label className="field">
      <span className="label">{title(label)} <small>(one item per line)</small></span>
      <textarea rows={Math.min(10, Math.max(3, value.length))} value={value.join('\n')} onChange={(event) => onChange(event.target.value.split('\n'))} />
    </label>;
    return <div className="stack content-list">
      <span className="label">{title(label)} ({value.length})</span>
      {value.map((item, index) => <details key={index} className="content-record">
        <summary>{item.name || item.label || item.title || item.slug || `${title(label)} ${index + 1}`}</summary>
        <div className="stack">
          <Fields value={item} label={`${label} ${index + 1}`} depth={depth + 1} onChange={(next) => onChange(value.map((existing, i) => i === index ? next : existing))} />
          <div className="row">
            <button type="button" className="btn ghost sm" disabled={!index} onClick={() => { const next = [...value]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next); }}>Move up</button>
            <button type="button" className="btn ghost sm" disabled={index === value.length - 1} onClick={() => { const next = [...value]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; onChange(next); }}>Move down</button>
            <button type="button" className="btn ghost sm" onClick={() => onChange(value.filter((_, i) => i !== index))}>Remove</button>
          </div>
        </div>
      </details>)}
      <button className="btn ghost sm" type="button" disabled={!value.length} onClick={() => onChange([...value, blank(value[0])])}>Add item</button>
    </div>;
  }
  if (value && typeof value === 'object') return <div className="stack">
    {Object.entries(value).map(([key, item]) => {
      const field = <Fields label={key} value={item} depth={depth + 1} onChange={(next) => onChange({ ...value, [key]: next })} />;
      return item && typeof item === 'object' ? <details className="content-record" key={key} open={depth === 0}>
        <summary>{title(key)}</summary>{field}
      </details> : <div key={key}>{field}</div>;
    })}
  </div>;
  return <label className="field">
    <span className="label">{title(label)}</span>
    {typeof value === 'boolean' ? <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      : typeof value === 'number' ? <input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
      : <textarea rows={String(value).length > 130 ? 4 : 2} value={value} onChange={(event) => onChange(event.target.value)} />}
  </label>;
}

export default function ContentEditor() {
    const manifest = useLoad(() => api('/admin/content'), []);
    const [key, setKey] = useState('branding');
    const [record, setRecord] = useState(null);
    const [draft, setDraft] = useState(null);
    const [loadError, setLoadError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const [sectionSearch, setSectionSearch] = useState('');
    const [query, setQuery] = useState('');
    const [limit, setLimit] = useState(40);
    const [message, setMessage] = useState({});
    const [busy, setBusy] = useState(false);
    const [json, setJson] = useState('');
    const ready = record?.key === key && draft !== null;
    const operations = useMemo(() => ready ? contentDiff(record.value, draft) : [], [record, draft, ready]);
    const dirty = operations.length > 0;
    useEffect(() => {
        let active = true;
        setDraft(null); setLoadError(''); setMessage({}); setJson(''); setQuery(''); setLimit(40);
        api(`/admin/content/${encodeURIComponent(key)}`).then(({ section }) => {
            if (active) { setRecord(section); setDraft(section.value); }
        }).catch((error) => { if (active) setLoadError(error.message); });
        return () => { active = false; };
    }, [key, refresh]);
    useEffect(() => {
        const guard = (event) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
        window.addEventListener('beforeunload', guard);
        return () => window.removeEventListener('beforeunload', guard);
    }, [dirty]);
    const update = (value) => { setDraft(value); setMessage({}); };
    const save = async () => {
        if (!dirty || busy) return;
        setBusy(true); setMessage({});
        try {
            const { section } = await api(`/admin/content/${encodeURIComponent(key)}`, {
                method: 'PATCH', body: { revision: record.revision, operations },
            });
            setRecord(section); setDraft(section.value);
            window.dispatchEvent(new CustomEvent(CONTENT_UPDATED, { detail: { section } }));
            manifest.reload();
            setMessage({ ok: 'This section is published. Other sections are unchanged.' });
        } catch (error) { setMessage({ err: error.message }); }
        finally { setBusy(false); }
    };
    const changeSection = (next) => {
        if (!dirty || window.confirm('Discard unpublished edits to this section?')) setKey(next);
    };
    const exportJson = () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify({ key, value: draft }, null, 4)], { type: 'application/json' }));
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = `content-${key}.json`; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const importJson = async (file) => {
        if (!file) return;
        setBusy(true);
        try {
            const parsed = JSON.parse(await file.text());
            if (parsed.content || (parsed.branding && parsed.catalog)) throw new Error('Import one exported section. Full-site datasets belong in the migration script.');
            if (parsed.key && parsed.key !== key) throw new Error(`This file belongs to ${parsed.key}. Select that section first.`);
            update(Object.prototype.hasOwnProperty.call(parsed, 'value') ? parsed.value : parsed);
            setMessage({ ok: 'Imported into this section draft. Publish to validate and save.' });
        } catch (error) { setMessage({ err: error.message }); }
        finally { setBusy(false); }
    };
    if (manifest.error) return <Alert kind="err">{manifest.error}</Alert>;
    if (!manifest.data) return <p role="status">Loading section index?</p>;
    const sections = manifest.data.sections.filter((section) => section.key.toLowerCase().includes(sectionSearch.toLowerCase()) || section.key === key);
    const entries = ready && key.startsWith('copy.') ? Object.entries(draft).filter(([name, value]) => `${name} ${value}`.toLowerCase().includes(query.toLowerCase())) : [];
    return <section className="panel stack content-editor">
        <div className="row between"><div><h2>Website content</h2><p className="small muted">{key} ? {ready ? `Revision ${record.revision}` : 'Loading'} ? {dirty ? `${operations.length} unpublished field edits` : 'Published'}</p></div><button className="btn" disabled={busy || !dirty} onClick={save}>{busy ? 'Publishing?' : 'Publish this section'}</button></div>
        <p>Load and edit one section at a time. Publishing sends only the changed fields. Keep existing slugs and IDs stable to preserve links and profiles. Text placeholders such as <code>{'{0}'}</code> and <code>{'{brand}'}</code> insert live values.</p>
        <div className="content-toolbar">
            <label className="field"><span className="label">Filter sections</span><input type="search" value={sectionSearch} onChange={(event) => setSectionSearch(event.target.value)} placeholder="e.g. Home, subjects, branding" /></label>
            <label className="field"><span className="label">Section</span><select value={key} disabled={busy} onChange={(event) => changeSection(event.target.value)}>{sections.map((section) => <option key={section.key} value={section.key}>{section.key}</option>)}</select></label>
            <button className="btn ghost" disabled={!ready || busy} onClick={exportJson}>Export section</button>
            <label className="btn ghost">Import section<input type="file" accept="application/json,.json" disabled={!ready || busy} className="content-import" onChange={(event) => { importJson(event.target.files[0]); event.target.value = ''; }} /></label>
        </div>
        <Alert kind="ok">{message.ok}</Alert><Alert kind="err">{message.err || loadError}</Alert>
        {!ready ? <p role="status">{loadError ? 'Could not load this section.' : 'Loading selected section?'}</p> : <>
            {key.startsWith('copy.') ? <>
                <label className="field"><span className="label">Search text in this component</span><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(40); }} /></label>
                <p className="small muted">{entries.length} entries in this section</p>
                {entries.slice(0, limit).map(([name, value]) => <label className="field" key={name}><span className="label">{name}</span><textarea rows={value.length > 130 ? 4 : 2} value={value} onChange={(event) => update({ ...draft, [name]: event.target.value })} /></label>)}
                {entries.length > limit && <button className="btn ghost" onClick={() => setLimit(limit + 40)}>Show more text</button>}
            </> : <Fields key={key} label={key} value={draft} onChange={update} />}
            <details className="content-record"><summary>Advanced JSON for this section</summary><div className="stack">
                <button className="btn ghost sm" onClick={() => setJson(JSON.stringify(draft, null, 4))}>Load section JSON</button>
                <textarea className="content-json" aria-label="Section JSON" rows={16} value={json} onChange={(event) => setJson(event.target.value)} spellCheck={false} />
                <button className="btn ghost" onClick={() => { try { update(JSON.parse(json)); } catch (error) { setMessage({ err: error.message }); } }}>Apply JSON to draft</button>
            </div></details>
        </>}
        <div className="row"><button className="btn" disabled={busy || !dirty} onClick={save}>Publish this section</button><button className="btn ghost" disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unpublished edits to this section?')) setRefresh(refresh + 1); }}>Reload this section</button></div>
    </section>;
}

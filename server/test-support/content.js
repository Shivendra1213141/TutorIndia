import fs from 'node:fs';
import { ContentSection } from '../src/models/index.js';
import { catalogView } from '../../shared/catalog.js';
import { splitContent, matchesSection } from '../../shared/content-sections.js';

export const migrationFixture = JSON.parse(fs.readFileSync(new URL('../data/site-content.json', import.meta.url), 'utf8'));
export const contentFixture = migrationFixture.content;
export const catalogFixture = catalogView(contentFixture);
export function mockContent(t, data = contentFixture) {
  const records = new Map(splitContent(data).map((section) => [section.key, { ...structuredClone(section), revision: 1 }]));
  const reads = [], writes = [];
  const query = (load, info) => {
    let fields;
    const result = {
      select: (selection) => { fields = selection; if (info) info.fields = selection; return result; },
      sort: () => result,
      lean: async () => {
        const value = load();
        const project = (item) => !item ? null : fields
          ? Object.fromEntries(fields.split(' ').filter((key) => !key.startsWith('-') && key in item).map((key) => [key, structuredClone(item[key])]))
          : structuredClone(item);
        return Array.isArray(value) ? value.map(project) : project(value);
      },
    };
    return result;
  };
  t.mock.method(ContentSection, 'find', (filter) => {
    const info = { filter }; reads.push(info);
    return query(() => [...records.values()].filter((section) => !filter.$or || filter.$or.some((part) => typeof part.key === 'string' ? section.key === part.key : part.key.test(section.key))), info);
  });
  t.mock.method(ContentSection, 'findOne', (filter) => {
    const info = { filter }; reads.push(info); return query(() => records.get(filter.key), info);
  });
  t.mock.method(ContentSection, 'findOneAndUpdate', (filter, operation) => query(() => {
    const current = records.get(filter.key);
    if (!current || current.revision !== filter.revision) return null;
    const record = { ...current, value: structuredClone(operation.$set.value), revision: current.revision + 1, updatedAt: new Date() };
    records.set(filter.key, record); writes.push({ key: filter.key, operation }); return record;
  }));
  return { records, reads, writes };
}

export function sectionResponse(path, content = contentFixture) {
  const url = new URL(path, 'http://local');
  const selectors = (url.searchParams.get('keys') || '').split(',');
  return { status: 200, body: { sections: splitContent(content).filter((section) => selectors.some((selector) => matchesSection(section.key, selector))).map((section) => ({ ...section, revision: 1 })) } };
}

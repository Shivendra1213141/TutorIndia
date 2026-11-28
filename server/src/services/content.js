import { z } from 'zod';
import { ContentSection } from '../models/index.js';
import { catalogView } from '../../../shared/catalog.js';
import { HttpError, parse } from '../utils/helpers.js';
import { assembleContent, copyGroup } from '../../../shared/content-sections.js';
import { applyContentPatch } from '../../../shared/content-patch.js';

const text = z.string().trim().min(1).max(20000);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const strings = z.array(text).min(1).max(2000);
const imageUrl = z.string().refine((value) => {
  if (!value) return true;
  if (/^\/(?!\/)/.test(value)) return true;
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; }
  catch { return false; }
}, 'Use a local path or an HTTP(S) image URL');
const pair = z.tuple([text, text]);
const contentBaseSchema = z.object({
  version: z.literal(1),
  branding: z.object({ name: text, region: text, tagline: text, logoText: text }).strict(),
  catalog: z.object({
    cities: z.array(z.object({ slug: id, name: text, intro: text, areas: strings }).strict()).min(1),
    levels: z.array(z.object({ id, label: text, title: text, image: text, points: strings }).strict()).min(1),
    boards: strings,
    classes: z.array(z.object({ name: text, level: id }).strict()).min(1),
    subjects: z.array(z.object({ slug: id, name: text, label: text, classes: text, levels: z.array(id).min(1), category: text, blurb: text, topics: strings, icon: text, image: text, aliases: z.array(text).optional() }).strict()).min(1),
    modes: z.array(z.object({ id: z.enum(['home', 'online', 'both']), label: text }).strict()).length(3),
  }).strict(),
  images: z.record(z.string().regex(/^[\w-]+$/), z.object({ src: imageUrl, fallback: imageUrl, alt: z.string().max(2000) }).strict()),
  faqs: z.object({ home: z.array(pair), city: z.array(pair) }).strict(),
  features: z.array(z.tuple([text, text, text])),
  trustChecklist: z.array(pair),
  defaults: z.object({ mode: z.enum(['home', 'online', 'both']), tutorFee: z.number().min(0).max(100000), requirementBudget: z.number().min(0).max(200000), daysPerWeek: z.number().int().min(1).max(7), guidanceRequirement: z.object({ studentClass: text, board: text, subjects: strings }).strict(), boardByLevel: z.record(text) }).strict(),
  display: z.object({ footerSubjects: z.array(id), popularSubjects: z.array(id), heroBoards: z.array(text), featuredSubjects: z.number().int().min(1).max(100) }).strict(),
  seo: z.object({ title: text, description: text, locale: text }).strict(),
  statusLabels: z.record(text),
  copy: z.record(z.string().regex(/^[\w.-]+$/), z.string().max(20000)),
}).strict();
export const contentSchema = contentBaseSchema.superRefine((data, ctx) => {
  const checkUnique = (values, path) => {
    if (new Set(values.map((value) => value.toLowerCase())).size !== values.length) ctx.addIssue({ code: 'custom', path, message: 'Values must be unique (ignoring case)' });
  };
  for (const [list, key] of [['cities','slug'],['cities','name'],['levels','id'],['subjects','slug'],['subjects','name'],['classes','name'],['modes','id']]) checkUnique(data.catalog[list].map((item) => item[key]), ['catalog', list]);
  checkUnique(data.catalog.boards, ['catalog','boards']);
  const levels = new Set(data.catalog.levels.map((item) => item.id));
  const subjects = new Set(data.catalog.subjects.map((item) => item.slug));
  for (const [index, item] of data.catalog.classes.entries()) if (!levels.has(item.level)) ctx.addIssue({ code: 'custom', path: ['catalog','classes',index,'level'], message: 'Unknown learning stage' });
  for (const [index, item] of data.catalog.subjects.entries()) if (item.levels.some((level) => !levels.has(level))) ctx.addIssue({ code: 'custom', path: ['catalog','subjects',index,'levels'], message: 'Unknown learning stage' });
  for (const key of ['footerSubjects','popularSubjects']) if (data.display[key].some((slug) => !subjects.has(slug))) ctx.addIssue({ code: 'custom', path: ['display',key], message: 'Unknown subject slug' });
  for (const image of ['hero','teacher',...data.catalog.levels.map((item) => item.image), ...data.catalog.subjects.map((item) => item.image)]) if (!data.images[image]) ctx.addIssue({ code: 'custom', path: ['images'], message: `Missing image: ${image}` });
  const boards = new Set(data.catalog.boards);
  const classes = new Set(data.catalog.classes.map((item) => item.name));
  if (!classes.has(data.defaults.guidanceRequirement.studentClass) || !boards.has(data.defaults.guidanceRequirement.board) || data.defaults.guidanceRequirement.subjects.some((name) => !data.catalog.subjects.some((subject) => subject.name === name))) ctx.addIssue({ code: 'custom', path: ['defaults','guidanceRequirement'], message: 'Choose classes, boards and subjects from the catalogue' });
  if (Object.entries(data.defaults.boardByLevel).some(([level, board]) => !levels.has(level) || !boards.has(board))) ctx.addIssue({ code: 'custom', path: ['defaults','boardByLevel'], message: 'Choose learning stages and boards from the catalogue' });
});

export const sectionKeySchema = z.string().max(160).regex(/^[A-Za-z][\w-]*(?:\.[\w-]+)*$/);
const selectorSchema = z.string().max(162).regex(/^[A-Za-z][\w-]*(?:\.[\w-]+)*(?:\.\*)?$/);
const catalogKeys = ['catalog.cities', 'catalog.levels', 'catalog.boards', 'catalog.classes', 'catalog.subjects', 'catalog.modes', 'defaults'];
const dependencies = {
    'catalog.levels': ['catalog.subjects', 'catalog.classes', 'defaults', 'images'],
    'catalog.subjects': ['catalog.levels', 'display', 'defaults', 'images'],
    'catalog.boards': ['defaults'],
    'catalog.classes': ['catalog.levels', 'defaults'],
    defaults: ['catalog.levels', 'catalog.boards', 'catalog.classes', 'catalog.subjects'],
    display: ['catalog.subjects'],
    images: ['catalog.levels', 'catalog.subjects'],
};

function schemaForSection(key) {
    parse(sectionKeySchema, key);
    if (key.startsWith('copy.')) return contentBaseSchema.shape.copy;
    let schema = contentBaseSchema;
    for (const part of key.split('.')) schema = schema?.shape && Object.prototype.hasOwnProperty.call(schema.shape, part) ? schema.shape[part] : undefined;
    if (!schema || key === 'catalog' || key === 'faqs' || key === 'version' || key === 'copy') {
        throw new HttpError(404, 'Unknown content section.');
    }
    return schema;
}

export function selectorsQuery(selectors) {
    parse(z.array(selectorSchema).min(1).max(40), selectors);
    if (selectors.some((key) => key.endsWith('.*') && key.split('.').length < 3)) {
        throw new HttpError(400, 'Select a specific content component or section.');
    }
    return { $or: selectors.map((key) => key.endsWith('.*')
        ? { key: new RegExp('^' + key.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }
        : { key }) };
}

export async function listContentSections() {
    return ContentSection.find({}).select('key revision updatedAt -_id').sort({ key: 1 }).lean();
}

export async function getContentSections(selectors) {
    const sections = await ContentSection.find(selectorsQuery(selectors)).select('key value revision updatedAt -_id').lean();
    const missing = selectors.filter((key) => !key.endsWith('.*') && !sections.some((section) => section.key === key));
    if (missing.length) throw new HttpError(503, `Missing content sections: ${missing.join(', ')}. Run npm run migrate:content.`);
    return sections;
}

export async function getContentSection(key) {
    schemaForSection(key);
    const section = await ContentSection.findOne({ key }).select('key value revision updatedAt -_id').lean();
    if (!section) throw new HttpError(404, 'Content section not found.');
    return section;
}

export async function getCatalog(keys = catalogKeys) {
    return catalogView(assembleContent(await getContentSections(keys)));
}

function checkReferences(values) {
    const fail = (message) => { throw new HttpError(400, message); };
    const levels = values['catalog.levels'] && new Set(values['catalog.levels'].map((item) => item.id));
    const subjects = values['catalog.subjects'] && new Set(values['catalog.subjects'].map((item) => item.slug));
    if (levels && values['catalog.classes']?.some((item) => !levels.has(item.level))) fail('Classes reference an unknown learning stage.');
    if (levels && values['catalog.subjects']?.some((item) => item.levels.some((level) => !levels.has(level)))) fail('Subjects reference an unknown learning stage.');
    if (subjects && values.display && [...values.display.footerSubjects, ...values.display.popularSubjects].some((slug) => !subjects.has(slug))) fail('Display selections reference an unknown subject.');
    if (values.images) {
        const required = ['hero', 'teacher', ...(values['catalog.levels'] || []).map((item) => item.image), ...(values['catalog.subjects'] || []).map((item) => item.image)];
        if (required.some((key) => !values.images[key])) fail('An image used by the website or catalogue is missing.');
    }
    const defaults = values.defaults;
    if (defaults) {
        const guidance = defaults.guidanceRequirement;
        if (levels && Object.keys(defaults.boardByLevel).some((level) => !levels.has(level))) fail('Default boards reference an unknown learning stage.');
        if (values['catalog.boards'] && [guidance.board, ...Object.values(defaults.boardByLevel)].some((board) => !values['catalog.boards'].includes(board))) fail('Default requirements reference an unknown board.');
        if (values['catalog.classes'] && !values['catalog.classes'].some((item) => item.name === guidance.studentClass)) fail('Default guidance references an unknown class.');
        if (values['catalog.subjects'] && guidance.subjects.some((name) => !values['catalog.subjects'].some((item) => item.name === name))) fail('Default guidance references an unknown subject.');
    }
}

export async function patchContentSection(key, input, userId) {
    const { revision, operations } = parse(z.object({
        revision: z.number().int().positive(),
        operations: z.array(z.object({ op: z.enum(['add', 'replace', 'remove']), path: z.string().max(500), value: z.unknown().optional() }).strict()).min(1).max(1000),
    }).strict(), input);
    const current = await getContentSection(key);
    if (current.revision !== revision) throw new HttpError(409, 'This section changed in another session. Reload this section before saving.');
    let candidate;
    try { candidate = applyContentPatch(current.value, operations); }
    catch (error) { throw new HttpError(400, error.message); }
    const value = parse(schemaForSection(key), candidate);
    if (key.startsWith('copy.')) {
        if (Object.keys(value).some((name) => `copy.${copyGroup(name)}` !== key)) throw new HttpError(400, 'Text keys must belong to the selected component.');
        if (Object.keys(current.value).some((name) => !(name in value))) throw new HttpError(400, 'Keep the existing text keys for this component.');
    }
    const uniqueFields = { 'catalog.cities': ['slug', 'name'], 'catalog.levels': ['id'], 'catalog.subjects': ['slug', 'name'], 'catalog.classes': ['name'], 'catalog.modes': ['id'], 'catalog.boards': [null] };
    for (const field of uniqueFields[key] || []) {
        const names = value.map((item) => String(field ? item[field] : item).toLowerCase());
        if (new Set(names).size !== names.length) throw new HttpError(400, `Duplicate ${field || 'board'} values.`);
    }
    const related = dependencies[key]?.length ? await getContentSections(dependencies[key]) : [];
    checkReferences(Object.fromEntries([...related.map((section) => [section.key, section.value]), [key, value]]));
    const updated = await ContentSection.findOneAndUpdate({ key, revision }, {
        $set: { value, updatedBy: userId }, $inc: { revision: 1 },
    }, { new: true, runValidators: true }).select('key value revision updatedAt -_id').lean();
    if (!updated) throw new HttpError(409, 'This section changed in another session. Reload this section before saving.');
    return updated;
}


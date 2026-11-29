// Content addresses and route dependencies only; values are always read from MongoDB.
export const BASE_SECTION_KEYS = [
    'branding', 'catalog.cities', 'catalog.levels', 'catalog.boards', 'catalog.classes',
    'catalog.subjects', 'catalog.modes', 'images', 'faqs.home', 'faqs.city', 'features',
    'trustChecklist', 'defaults', 'display', 'seo', 'statusLabels',
];

export function copyGroup(key) {
    const parts = key.split('.');
    return parts.length >= 3 ? parts.slice(0, 2).join('.') : parts[0];
}

export function splitContent(content) {
    const sections = BASE_SECTION_KEYS.map((key) => ({ key, value: key.split('.').reduce((value, part) => value[part], content) }));
    const groups = new Map();
    for (const [key, value] of Object.entries(content.copy)) {
        const group = `copy.${copyGroup(key)}`;
        if (!groups.has(group)) groups.set(group, {});
        groups.get(group)[key] = value;
    }
    return [...sections, ...[...groups].map(([key, value]) => ({ key, value }))];
}

export function assembleContent(sections) {
    const content = {
        version: 1, branding: {}, catalog: { cities: [], levels: [], boards: [], classes: [], subjects: [], modes: [] },
        images: {}, faqs: { home: [], city: [] }, features: [], trustChecklist: [], defaults: {}, display: {}, seo: {}, statusLabels: {}, copy: {},
    };
    for (const { key, value } of sections) {
        if (key.startsWith('copy.')) Object.assign(content.copy, value);
        else if (key.startsWith('catalog.')) content.catalog[key.slice(8)] = value;
        else if (key.startsWith('faqs.')) content.faqs[key.slice(5)] = value;
        else content[key] = value;
    }
    return content;
}

export function matchesSection(key, selector) {
    return selector.endsWith('.*') ? key.startsWith(selector.slice(0, -1)) : key === selector;
}

export function sectionQueryPath(selectors) {
    return `/content/sections?keys=${encodeURIComponent([...new Set(selectors)].sort().join(','))}`;
}

export function contentSectionsForUrl(url) {
    const { pathname: path, searchParams } = new URL(url, 'http://local');
    const keys = ['branding', 'seo', 'images', 'display', 'catalog.cities', 'catalog.subjects', 'copy.Layout.*', 'copy.ThemeSwitch.*', 'copy.theme', 'copy.Static.NotFound'];
    const add = (...items) => keys.push(...items);
    const cards = () => add('copy.ui.Avatar', 'copy.ui.TrustBadges', 'copy.ui.TutorCard');
    const search = () => add('catalog.levels', 'catalog.boards', 'copy.Home.SearchBar');
    const cta = () => add('copy.cta', 'copy.Home.CtaBand');
    const contact = () => add('copy.ContactOptions.*');
    const fields = () => add('catalog.levels', 'catalog.boards', 'catalog.classes', 'catalog.modes', 'defaults', 'copy.Auth.AccountFields', 'copy.LocationFields.*', 'copy.SubjectPicker.*', 'copy.subjectPicker', 'copy.TutorProfileFields.*');
    if (path === '/') {
        add('copy.Home.Home', 'features', 'trustChecklist', 'faqs.home'); search(); cards(); cta(); contact();
    } else if (path === '/tutors') {
        add('copy.FindTutors.*', 'copy.Pagination.*', 'catalog.levels', 'catalog.boards'); cards();
    } else if (path.startsWith('/tutors/')) {
        add('copy.TutorProfile.*', 'catalog.levels', 'catalog.classes', 'catalog.modes', 'copy.ui.Breadcrumbs', 'copy.ui.TrustBadges', 'copy.ui.Avatar');
    } else if (path === '/home-tuition') {
        add('copy.SeoPages.CitiesIndex', 'copy.ui.Breadcrumbs'); cta();
    } else if (path.startsWith('/home-tuition/')) {
        add(path.split('/').length > 3 ? 'copy.SeoPages.CitySubjectPage' : 'copy.SeoPages.CityPage', 'copy.SeoPages.TutorGrid', 'copy.ui.Breadcrumbs', 'copy.seo', 'features', 'faqs.city');
        cards(); search(); cta();
    } else if (path.startsWith('/tuition/')) {
        add('copy.SeoPages.SubjectPage', 'copy.SeoPages.TutorGrid', 'copy.ui.Breadcrumbs'); cards(); search(); cta();
    } else if (path.startsWith('/online-tuition/')) {
        add('copy.OnlineTuition.*', 'copy.ui.Breadcrumbs'); cards(); search(); contact();
    } else if (path === '/subjects') {
        add('copy.Subjects.*', 'catalog.levels'); contact();
    } else if (path === '/tuitions') {
        add('copy.Tuitions.*', 'copy.Pagination.*', 'copy.ui.Modal', 'statusLabels', 'catalog.levels', 'catalog.boards', 'catalog.modes');
    } else if (path === '/post-requirement') {
        add('copy.PostRequirement.*'); fields();
    } else if (path === '/become-a-tutor') {
        add('copy.BecomeTutor.*'); fields();
    } else if (path === '/register') add('copy.Auth.Register', 'copy.Auth.AccountFields');
    else if (path === '/login') add('copy.Auth.Login');
    else if (path === '/contact') { add('copy.Static.Contact'); contact(); }
    else if (path === '/terms') add('copy.Static.Terms');
    else if (path === '/how-it-works') { add('copy.Static.HowItWorks', 'trustChecklist'); cta(); }
    else if (path.startsWith('/dashboard/parent')) add('copy.ParentDashboard.*', 'copy.ui.*', 'statusLabels', 'catalog.levels', 'catalog.modes');
    else if (path.startsWith('/dashboard/tutor')) { add('copy.TutorDashboard.*', 'copy.ParentDashboard.ChangePassword', 'copy.ui.*', 'statusLabels'); fields(); }
    else if (path.startsWith('/admin')) {
        const tabs = { overview: 'Overview', payments: 'Payments', tutors: 'Tutors', requirements: 'Requirements', users: 'Users', settings: 'Settings' };
        const tab = searchParams.get('tab') || 'overview';
        add('copy.Admin.Admin', 'copy.admin.tab', 'copy.ui.*', 'statusLabels');
        if (tabs[tab]) add(`copy.Admin.${tabs[tab]}`);
        if (tab === 'tutors' || tab === 'payments') add('copy.Admin.FileViewer', 'copy.Admin.DecisionForm');
        if (tab === 'settings') add('copy.ParentDashboard.ChangePassword');
    }
    return [...new Set(keys)].sort();
}

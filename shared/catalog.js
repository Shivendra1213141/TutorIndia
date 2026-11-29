// Pure, request-scoped helpers. All business values come from the database document.
export function interpolate(template, values = {}) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (token, key) => values[key] == null ? token : String(values[key]));
}

export function catalogView(content) {
  const { catalog, branding, images } = content;
  const CITIES = catalog.cities;
  const LEVEL_GROUPS = catalog.levels;
  const SUBJECT_PAGES = catalog.subjects;
  const CITY_NAMES = CITIES.map((city) => city.name);
  const LEVEL_LABELS = Object.fromEntries(LEVEL_GROUPS.map((level) => [level.id, level.label]));
  const subjectBySlug = (slug) => SUBJECT_PAGES.find((subject) => subject.slug === slug);
  const variables = { brand: branding.name, region: branding.region, cities: CITY_NAMES.join(', ') };
  const copy = (key, values = {}) => interpolate(content.copy[key], { ...variables, ...values });
  return {
    content, BRAND: branding.name, REGION: branding.region, TAGLINE: branding.tagline,
    CITIES, CITY_NAMES, LEVEL_GROUPS, LEVELS: LEVEL_GROUPS.map((level) => level.id),
    LEVEL_LABELS, LEVEL_LABEL: LEVEL_LABELS, LEVEL_PAGES: LEVEL_GROUPS,
    SUBJECT_PAGES, SUBJECTS: SUBJECT_PAGES.map((subject) => subject.name),
    BOARDS: catalog.boards, CLASSES: catalog.classes.map((item) => item.name),
    MODES: catalog.modes.map((mode) => mode.id), MODE_LABEL: Object.fromEntries(catalog.modes.map((mode) => [mode.id, mode.label])),
    cityBySlug: (slug) => CITIES.find((city) => city.slug === slug),
    cityByName: (name) => CITIES.find((city) => city.name.toLowerCase() === String(name).trim().toLowerCase()),
    subjectBySlug,
    subjectSlug: (name) => SUBJECT_PAGES.find((subject) => subject.name === name || subject.aliases?.includes(name))?.slug,
    subjectsForLevel: (level) => SUBJECT_PAGES.filter((subject) => !level || subject.levels.includes(level)),
    levelForClass: (name) => catalog.classes.find((item) => item.name === name)?.level,
    IMAGES: images, imageLocal: (name) => images[name]?.src || '',
    imageRemote: (name) => images[name]?.fallback || images[name]?.src || '',
    homeFaqs: (registrationFee) => content.faqs.home.map((pair) => pair.map((text) => interpolate(text, { ...variables, registrationFee }))),
    cityFaqs: (city) => content.faqs.city.map((pair) => pair.map((text) => interpolate(text, { ...variables, city: city.name, areas: city.areas.slice(0, 4).join(', ') }))),
    FEATURES: content.features, copy,
  };
}

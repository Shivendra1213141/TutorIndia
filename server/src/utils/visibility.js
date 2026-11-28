import { getCatalog } from '../services/content.js';
import { escapeRegex } from './helpers.js';

// Re-check evidence at every public entry point; a status flag alone is not verification.
export const liveTutorFilter = async () => ({
  status: 'active', aadhaarStatus: 'verified', feePaid: true,
  city: { $in: (await getCatalog(['catalog.cities'])).CITY_NAMES }, isSample: { $ne: true },
});
export async function applyCityFilter(filter, city) {
  if (city) filter.city = (await getCatalog(['catalog.cities'])).cityByName(city)?.name || { $in: [] };
  return filter;
}

export function locationRegex(query) {
  const text = String(query).trim();
  const numbered = /^(sector|phase)[\s-]*(\d+[a-z]*)$/i.exec(text);
  return new RegExp(numbered ? `${numbered[1]}[\\s-]*${numbered[2]}\\b` : escapeRegex(text), 'i');
}

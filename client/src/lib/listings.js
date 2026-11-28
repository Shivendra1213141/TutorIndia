// Keep tracking parameters out of API requests and canonical URLs. Dedicated city
// and subject pages are indexed; arbitrary search/filter combinations are not.
const FILTERS = ['city', 'q', 'level', 'board', 'subject', 'mode', 'sort'];

export function listingFilters(search) {
  const params = new URLSearchParams(search);
  const filters = {};
  for (const key of FILTERS) {
    const value = params.get(key)?.trim();
    if (value && !(key === 'sort' && value === 'rating') && !(key === 'mode' && value === 'any')) filters[key] = value;
  }
  const page = Number(params.get('page'));
  if (Number.isSafeInteger(page) && page > 1) filters.page = String(page);
  return filters;
}

export function listingPath(path, filters, page = Number(filters.page || 1)) {
  const params = new URLSearchParams(filters);
  params.delete('page');
  if (page > 1) params.set('page', String(page));
  params.sort();
  const query = params.toString();
  return path + (query ? `?${query}` : '');
}

export const hasListingFilters = (filters) => FILTERS.some((key) => Boolean(filters[key]));

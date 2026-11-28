import { useSiteContent } from "../lib/content.jsx";
import { Link } from 'react-router-dom';
import { listingPath } from '../lib/listings.js';
export default function Pagination({
  path,
  filters,
  page,
  pages
}) {
  const {
    copy: siteText
  } = useSiteContent();
  if (pages <= 1) return null;
  return <nav className="pager" aria-label={siteText("Pagination.Pagination.001")}>
      {page > 1 ? <Link className="btn ghost sm" rel="prev" to={listingPath(path, filters, page - 1)}>{siteText("Pagination.Pagination.002")}</Link> : <span className="btn ghost sm" aria-disabled="true">{siteText("Pagination.Pagination.003")}</span>}
      <span className="mono" aria-current="page">{page}{siteText("Pagination.Pagination.004")}{pages}</span>
      {page < pages ? <Link className="btn ghost sm" rel="next" to={listingPath(path, filters, page + 1)}>{siteText("Pagination.Pagination.005")}</Link> : <span className="btn ghost sm" aria-disabled="true">{siteText("Pagination.Pagination.006")}</span>}
    </nav>;
}

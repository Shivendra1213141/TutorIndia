import { useSiteContent } from "../lib/content.jsx";
import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PencilLine, Sigma, FlaskConical, BookOpen, Languages, Globe2, Atom, TestTubes, Leaf, IndianRupee, LineChart, Monitor, Phone, Mail, MapPin, ShieldCheck, BadgeCheck, Star, MessageCircle, ChevronDown, Search, Home, Users, Clock, Wallet, GraduationCap, CheckCircle2, ArrowRight, Circle, HandCoins, UserCheck, CalendarCheck } from 'lucide-react';
const ICONS = {
  PencilLine,
  Sigma,
  FlaskConical,
  BookOpen,
  Languages,
  Globe2,
  Atom,
  TestTubes,
  Leaf,
  IndianRupee,
  LineChart,
  Monitor,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  BadgeCheck,
  Star,
  MessageCircle,
  ChevronDown,
  Search,
  Home,
  Users,
  Clock,
  Wallet,
  GraduationCap,
  CheckCircle2,
  ArrowRight,
  Circle,
  HandCoins,
  UserCheck,
  CalendarCheck
};
import { inr, initials } from '../lib/constants.js';
import { fileUrl } from '../lib/api.js';
import { usePrefetched } from '../lib/ssr.jsx';
/**
 * Runs an async loader and exposes {data, error, loading, reload}.
 * `key` (the API path) lets the page start from data the server already fetched.
 */
export function useLoad(fn, deps = [], key) {
  const pre = usePrefetched(key);
  const [state, set] = useState(() => pre === undefined ? {
    data: null,
    error: '',
    loading: true
  } : pre && pre.__error ? {
    data: null,
    error: pre.__error,
    loading: false
  } : {
    data: pre,
    error: '',
    loading: false
  });
  const skipFirst = useRef(pre !== undefined);
  const run = useCallback(() => {
    set(s => ({
      ...s,
      loading: true,
      error: ''
    }));
    return fn().then(data => set({
      data,
      error: '',
      loading: false
    })).catch(e => set({
      data: null,
      error: e.message,
      loading: false
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    run();
  }, [run]);
  return {
    ...state,
    reload: run
  };
}
export function Icon({
  name,
  size = 20,
  ...rest
}) {
  const C = ICONS[name] || Circle;
  return <C size={size} aria-hidden="true" strokeWidth={1.8} {...rest} />;
}

/**
 * Photo from site.js. Uses /images/<name>.jpg from your own server when present,
 * otherwise the remote Pexels copy, otherwise a soft placeholder.
 */
export function Photo({
  name,
  w = 1200,
  className = '',
  eager = false,
  alt
}) {
  const {
    IMAGES,
    imageLocal,
    imageRemote
  } = useSiteContent();
  const img = IMAGES[name];
  const ref = useRef(null);
  const [stage, setStage] = useState(0); // 0 local, 1 remote, 2 failed
  useEffect(() => setStage(0), [name, img?.src, img?.fallback]);
  const src = stage === 0 ? imageLocal(name) : imageRemote(name, w);
  const fail = useCallback(() => setStage(s => Math.min(s + 1, 2)), []);
  useEffect(() => {
    // the image may have failed before React attached onError (server-rendered HTML)
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) fail();
  }, [fail, stage]);
  if (!img || stage === 2) return <div className={`photo-fallback ${className}`} role="img" aria-label={alt ?? img?.alt ?? ''} />;
  return <img ref={ref} className={className} src={src} alt={alt ?? img.alt} loading={eager ? 'eager' : 'lazy'} fetchpriority={eager ? 'high' : undefined} decoding="async" width="1200" height="800" onError={fail} />;
}
export const Alert = ({
  kind = 'info',
  children
}) => {
  return children ? <div className={`alert ${kind}`} role={kind === 'err' ? 'alert' : 'status'}>{children}</div> : null;
};
export function Stars({
  value = 0
}) {
  const n = Math.round(value);
  return <span className="stars" aria-hidden="true">{'★'.repeat(n) + '☆'.repeat(5 - n)}</span>;
}
export function Avatar({
  name,
  photo,
  size = ''
}) {
  const {
    copy: siteText
  } = useSiteContent();
  return photo ? <img className={`avatar ${size}`} src={fileUrl(photo)} alt={name ? siteText("ui.Avatar.001", [name]) : ''} loading="lazy" /> : <span className={`avatar ${size}`} aria-hidden="true">{initials(name)}</span>;
}

/** Multi-select chips for subjects, boards and class groups. */
export function ChipSelect({
  options,
  value,
  onChange,
  labels
}) {
  const toggle = o => onChange(value.includes(o) ? value.filter(x => x !== o) : [...value, o]);
  return <div className="toggle-chips">
      {options.map(o => <button type="button" key={o} aria-pressed={value.includes(o)} onClick={() => toggle(o)}>
          {labels ? labels[o] : o}
        </button>)}
    </div>;
}
export function Modal({
  title,
  onClose,
  children
}) {
  const {
    copy: siteText
  } = useSiteContent();
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return <div className="modal-back" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between">
          <h3>{title}</h3>
          <button className="linkbtn" onClick={onClose}>{siteText("ui.Modal.002")}</button>
        </div>
        {children}
      </div>
    </div>;
}
export function TrustBadges({
  t
}) {
  const {
    copy: siteText
  } = useSiteContent();
  return <div className="badges">
      {t.aadhaarVerified ? <span className="badge"><Icon name="ShieldCheck" size={13} />{siteText("ui.TrustBadges.003")}</span> : <span className="badge neutral">{siteText("ui.TrustBadges.004")}</span>}
      <span className="badge neutral" title={siteText("ui.TrustBadges.005")}>{siteText("ui.TrustBadges.006")}</span>
    </div>;
}
export function TutorCard({
  t,
  cta
}) {
  const {
    copy: siteText,
    LEVEL_LABEL,
    subjectSlug
  } = useSiteContent();
  return <article className="tutor">
      <div className="t-top">
        <Avatar name={t.name} photo={t.photo} />
        <div>
          <h3><Link className="plain" to={`/tutors/${t.id}`}>{t.name}</Link></h3>
          <p>{t.qualification}{siteText("ui.TutorCard.007")}{t.experienceYears}{siteText("ui.TutorCard.008")}</p>
        </div>
      </div>
      <div className="rating">
        {t.ratingCount ? <>
            <Stars value={t.ratingAvg} />
            <b className="mono">{t.ratingAvg.toFixed(1)}</b>
            <span className="muted">{siteText("ui.TutorCard.009")}{t.ratingCount}{siteText("ui.TutorCard.010")}</span>
          </> : <span className="muted">{siteText("ui.TutorCard.011")}</span>}
      </div>
      <TrustBadges t={t} />
      <div className="tags">
        {t.subjects.map(s => {
        const slug = subjectSlug(s);
        return slug ? <Link className="tag" key={s} to={`/tuition/${slug}`}>{s}</Link> : <span className="tag" key={s}>{s}</span>;
      })}
      </div>
      <dl className="meta">
        <div><dt>{siteText("ui.TutorCard.012")}</dt><dd>{t.boards.join(', ')}</dd></div>
        <div><dt>{siteText("ui.TutorCard.013")}</dt><dd>{t.levels.map(l => LEVEL_LABEL[l]).join(', ')}</dd></div>
        <div><dt>{siteText("ui.TutorCard.014")}</dt><dd>{[t.area, t.city].filter(Boolean).join(', ')} <span className="mono">{t.pincode}</span></dd></div>
        <div><dt>{siteText("ui.TutorCard.015")}</dt><dd className="mono">{t.feeMin ? siteText("ui.TutorCard.016", [inr(t.feeMin)]) : siteText("ui.TutorCard.017")}</dd></div>
      </dl>
      <div className="actions">
        {cta || <>
            <Link className="btn ghost" to={`/tutors/${t.id}`}>{siteText("ui.TutorCard.018")}</Link>
            <Link className="btn" to={`/tutors/${t.id}#demo`}>{siteText("ui.TutorCard.019")}</Link>
          </>}
      </div>
    </article>;
}

/** Accordion of questions; pair with ldFaq() in <Seo jsonLd>. */
export function Faq({
  items
}) {
  return <div className="faq">
      {items.map(([q, a], i) => <details key={q} open={i === 0}>
          <summary>{q}<Icon name="ChevronDown" size={18} /></summary>
          <p>{a}</p>
        </details>)}
    </div>;
}
export function Breadcrumbs({
  items
}) {
  const {
    copy: siteText
  } = useSiteContent();
  return <nav aria-label={siteText("ui.Breadcrumbs.020")} className="crumbs">
      {items.map(([name, path], i) => <span key={path}>
          {i < items.length - 1 ? <Link to={path}>{name}</Link> : <span aria-current="page">{name}</span>}
          {i < items.length - 1 && <span aria-hidden="true">{siteText("ui.Breadcrumbs.021")}</span>}
        </span>)}
    </nav>;
}
const STATUS = {
  "open": "info",
  "closed": "neutral",
  "applied": "info",
  "shortlisted": "",
  "rejected": "err",
  "requested": "warn",
  "accepted": "",
  "declined": "err",
  "completed": "",
  "cancelled": "neutral",
  "pending": "warn",
  "approved": "",
  "active": "",
  "under_review": "warn",
  "payment_pending": "warn",
  "suspended": "err",
  "verified": "",
  "not_submitted": "neutral"
};
export function StatusBadge({
  s
}) {
  const {
    content
  } = useSiteContent();
  const k = STATUS[s] || 'neutral';
  const l = content.statusLabels[s] || s;
  return <span className={`badge ${k}`}>{l}</span>;
}

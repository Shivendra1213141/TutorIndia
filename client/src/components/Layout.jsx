import { useSiteContent } from "../lib/content.jsx";
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, dashboardPath } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { useLoad, Icon } from './ui.jsx';
import { phoneNumber } from '../lib/contact.js';
import { whatsappGroupUrl } from '../../../shared/contact.js';
import ThemeSwitch from './ThemeSwitch.jsx';
export const SETTINGS_KEY = '/payments/settings';
export const SETTINGS_UPDATED = 'settings-updated';
export function useSettings() {
  const {
    data,
    reload
  } = useLoad(() => api(SETTINGS_KEY), [], SETTINGS_KEY);
  useEffect(() => {
    window.addEventListener(SETTINGS_UPDATED, reload);
    return () => window.removeEventListener(SETTINGS_UPDATED, reload);
  }, [reload]);
  return data;
}
export default function Layout() {
  const {
    copy: siteText,
    content,
    BRAND,
    CITIES,
    SUBJECT_PAGES
  } = useSiteContent();
  const {
    user,
    signOut
  } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const settings = useSettings();
  const groupUrl = whatsappGroupUrl(settings?.whatsappGroupUrl);
  useEffect(() => {
    setOpen(false);
    if (!loc.hash) window.scrollTo(0, 0);
  }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const isApp = /^\/(dashboard|admin)/.test(loc.pathname);
  return <>
      <div className="topbar">
        <div className="wrap">
          {settings?.supportPhone && <a href={`tel:+${phoneNumber(settings.supportPhone)}`}><Icon name="Phone" size={14} /> {settings.supportPhone}</a>}
          {settings?.supportEmail && <a className="hide-sm" href={`mailto:${settings.supportEmail}`}><Icon name="Mail" size={14} /> {settings.supportEmail}</a>}
          <span className="hide-sm"><Icon name="MapPin" size={14} /> {CITIES.map(city => city.name).join(' · ')}</span>
          <span className="right"><Icon name="ShieldCheck" size={14} />{siteText("Layout.Layout.001")}</span>
        </div>
      </div>
      <header className="top">
        <div className={`wrap nav ${open ? 'open' : ''}`}>
          <Link className="logo" to="/" aria-label={siteText("Layout.Layout.002", [BRAND])}><i>{content.branding.logoText}</i>{BRAND}</Link>
          <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? siteText("Layout.Layout.003") : siteText("Layout.Layout.004")}</button>
          <nav className="nav-links" aria-label={siteText("Layout.Layout.005")}>
            <NavLink to="/tutors">{siteText("Layout.Layout.006")}</NavLink>
            <NavLink to="/home-tuition">{siteText("Layout.Layout.007")}</NavLink><NavLink to="/subjects">{siteText("Layout.Layout.008")}</NavLink>
            <NavLink to="/tuitions">{siteText("Layout.Layout.009")}</NavLink>
            <NavLink to="/become-a-tutor">{siteText("Layout.Layout.010")}</NavLink>
            <NavLink to="/contact">{siteText("Layout.Layout.011")}</NavLink>
          </nav>
          <div className="nav-cta">
            {user ? <>
                <Link className="btn ghost" to={dashboardPath(user.role)}>{user.role === 'admin' ? siteText("Layout.Layout.012") : siteText("Layout.Layout.013")}</Link>
                <button className="linkbtn" onClick={() => {
              signOut();
              nav('/');
            }}>{siteText("Layout.Layout.014")}</button>
              </> : <>
                <Link className="linkbtn" to="/login">{siteText("Layout.Layout.015")}</Link>
                <Link className="btn sun" to="/post-requirement">{siteText("Layout.Layout.016")}</Link>
              </>}
          </div>
          <ThemeSwitch />
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site">
        <div className="wrap foot-grid">
          <div className="stack" style={{
          gap: 12
        }}>
            <Link className="logo" to="/"><i>{content.branding.logoText}</i>{BRAND}</Link>
            <p>{siteText("Layout.Layout.017")}</p>
          </div>
          <div>
            <h4>{siteText("Layout.Layout.018")}</h4>
            <Link to="/tutors">{siteText("Layout.Layout.019")}</Link>
            <Link to="/post-requirement">{siteText("Layout.Layout.020")}</Link>
            <Link to="/how-it-works">{siteText("Layout.Layout.021")}</Link>
            <Link to="/register">{siteText("Layout.Layout.022")}</Link>
          </div>
          <div>
            <h4>{siteText("Layout.Layout.023")}</h4>
            {CITIES.slice(0, 6).map(c => <Link key={c.slug} to={`/home-tuition/${c.slug}`}>{c.name}</Link>)}
            <Link to="/home-tuition">{siteText("Layout.Layout.024")}</Link>
          </div>
          <div>
            <h4>{siteText("Layout.Layout.025")}</h4>
            {SUBJECT_PAGES.filter(s => content.display.footerSubjects.includes(s.slug)).map(s => <Link key={s.slug} to={`/tuition/${s.slug}`}>{s.name}{siteText("Layout.Layout.026")}</Link>)}
          </div>
          <div className="contact">
            <h4>{siteText("Layout.Layout.027")}</h4>
            <Link to="/become-a-tutor">{siteText("Layout.Layout.028")}</Link>
            <Link to="/tuitions">{siteText("Layout.Layout.029")}</Link>
            {settings?.supportPhone && <a href={`tel:+${phoneNumber(settings.supportPhone)}`}><Icon name="Phone" size={15} /> {settings.supportPhone}</a>}
            {settings?.supportEmail && <a href={`mailto:${settings.supportEmail}`}><Icon name="Mail" size={15} /> {settings.supportEmail}</a>}
            {groupUrl && <a href={groupUrl} target="_blank" rel="noopener noreferrer">{siteText("Layout.Layout.030")}</a>}
            <Link to="/contact">{siteText("Layout.Layout.031")}</Link>
          </div>
        </div>
        <div className="foot-bottom">
          <div className="wrap">
            <span>{siteText("Layout.Layout.032")}{new Date().getFullYear()} {BRAND}{siteText("Layout.Layout.033")}</span>
            <span><Link to="/terms">{siteText("Layout.Layout.034")}</Link></span>
          </div>
        </div>
      </footer>

      {!isApp && groupUrl && <a className="group-link" href={groupUrl} target="_blank" rel="noopener noreferrer" aria-label={siteText("Layout.Layout.035")}>
          <Icon name="MessageCircle" size={20} /><span>{siteText("Layout.Layout.036")}</span>
        </a>}

    </>;
}

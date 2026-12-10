import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import useDismissDisclosure from "../hooks/useDismissDisclosure";
import { adminLinks } from "./adminCopy";

function AdminNavigationContent({ session, onLogout, signingOut }) {
  const [open, setOpen] = useState(null);
  const [scrolledDown, setScrolledDown] = useState(false);
  const accountTrigger = useRef(null);
  const navigationTrigger = useRef(null);

  useEffect(() => {
    let last = Math.max(0, window.scrollY);
    function onScroll() {
      const y = Math.max(0, window.scrollY);
      if (y < 80 || Math.abs(y - last) >= 12) {
        setScrolledDown(y >= 80 && y > last);
        last = y;
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const dismiss = useCallback(() => setOpen(null), []);
  useDismissDisclosure(open === "account" ? accountTrigger : open === "navigation" ? navigationTrigger : null, dismiss, true);

  useEffect(() => {
    if (!open) return;
    const mobile = window.matchMedia("(max-width: 960px)");
    const dismissOnResize = () => { if (!mobile.matches) setOpen(null); };
    mobile.addEventListener("change", dismissOnResize);
    return () => mobile.removeEventListener("change", dismissOnResize);
  }, [open]);

  return <header className={`admin-sidebar${scrolledDown && !open ? " admin-header-hidden" : ""}`}>
    <Link className="admin-brand" to="/admin" aria-label="Marina Rodrigues · Painel do estúdio" onClick={() => setOpen(null)}>
      <img src="/assets/images/ui/logo-black.png" alt="" />
      <span>Marina Rodrigues<small>Painel do estúdio</small></span>
    </Link>
    <div className="admin-mobile-controls">
      <button ref={accountTrigger} type="button" aria-label="Conta" aria-controls="admin-account"
        aria-expanded={open === "account"} onClick={() => setOpen(previous => previous === "account" ? null : "account")}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="8" r="3.5" /><path d="M5 20v-2a7 7 0 0 1 14 0v2" />
        </svg>
      </button>
      <section id="admin-account" className="admin-account-panel" aria-label="Conta" hidden={open !== "account"}>
        <p>{session.email}</p>
        <Link to="/admin/password" onClick={dismiss}>Alterar senha</Link>
        <button type="button" onClick={onLogout} disabled={signingOut}>{signingOut ? "Saindo…" : "Sair"}</button>
      </section>
      <button ref={navigationTrigger} type="button" aria-label={open === "navigation" ? "Fechar menu" : "Abrir menu"}
        aria-controls="admin-navigation" aria-expanded={open === "navigation"}
        onClick={() => setOpen(previous => previous === "navigation" ? null : "navigation")}>
        <span aria-hidden="true">{open === "navigation" ? "×" : "☰"}</span>
      </button>
    </div>
    <nav id="admin-navigation" className={open === "navigation" ? "is-open" : ""} aria-label="Administração">
      {[...adminLinks, ...(import.meta.env.DEV
        ? [{ to: "/admin/projects", label: "Projetos pessoais · Prévia", icon: "◇" }] : [])].map(({ to, label, icon, end }) =>
        <NavLink key={to} to={to} end={end} onClick={dismiss}>
          <span className="admin-nav-icon" aria-hidden="true">{icon}</span>
          <span className="admin-nav-label">{label}</span>
        </NavLink>)}
    </nav>
  </header>;
}


export default function AdminNavigation(props) {
  const { key, pathname, search, hash } = useLocation();
  return <AdminNavigationContent key={`${key}:${pathname}${search}${hash}`} {...props} />;
}

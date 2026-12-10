import { lazy, Suspense, useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { portfolioTypes as categories } from "../pages/Category/portfolioData";
import { adminLinks, categoryLabels } from "./adminCopy";
import PortfolioTrash from "./PortfolioTrash";
import PortfolioPhotoManager from "./PortfolioPhotoManager";
import usePortfolioPhotos from "./usePortfolioPhotos";
import AdminNavigation from "./AdminNavigation";
import AdminPasswordForm from "./AdminPasswordForm";
import BackToTop from "../components/BackToTop/BackToTop";
import "./prototype.css";

const ProjectSamples = import.meta.env.DEV
  ? lazy(() => import("./AdminProjectSamples").then(module => ({ default: module.ProjectSamples }))) : null;
const ProjectSampleStatistics = import.meta.env.DEV
  ? lazy(() => import("./AdminProjectSamples").then(module => ({ default: module.ProjectSampleStatistics }))) : null;

function Overview({ photos, status, changes }) {
  const gallery = photos.filter(photo => !photo.dedicatedCover);
  const active = gallery.filter(photo => !photo.trashedAt);
  const counts = [
    [active.filter(photo => photo.published).length, "Fotografias publicadas"],
    [active.filter(photo => !photo.published).length, "Fotografias ocultas"],
    [gallery.length - active.length, "Fotografias na lixeira"],
  ];
  return <>
    <div className="admin-section-heading">
      <div><p className="prototype-eyebrow">Visão geral do estúdio</p><h1>Meu espaço de trabalho</h1></div>
      <Link className="admin-primary" to="/admin/photos">Abrir biblioteca de fotos ↗</Link>
    </div>
    <div className="admin-statistics">
      {counts.map(([value, label]) => <article key={label}>
        <strong>{status === "ready" ? value : "—"}</strong><h2>{label}</h2>
      </article>)}
      {import.meta.env.DEV && <Suspense fallback={null}><ProjectSampleStatistics /></Suspense>}
    </div>
    <div className="admin-overview-columns">
      <section>
        <div className="admin-section-heading"><h2>Coleções</h2><Link to="/admin/photos">Gerenciar →</Link></div>
        {categories.map(category => <div className="admin-collection" key={category}>
          <span>{categoryLabels[category]}</span>
          <span>{status === "ready" ? active.filter(photo => photo.category === category).length : "—"}</span>
        </div>)}
      </section>
      <section>
        <h2>Atividade desta sessão</h2>
        {changes.length
          ? <ol className="admin-history">{changes.map(change => <li key={change.id}><time>{change.time}</time>{change.message}</li>)}</ol>
          : <p>Nenhuma alteração nesta sessão.</p>}
      </section>
    </div>
  </>;
}

export default function AdminPrototype({ mainRef, session, onLogout, signingOut, sessionMessage, onSessionExpired, onPasswordChanged }) {
  const library = usePortfolioPhotos(onSessionExpired);
  const { photos, status } = library;
  const [changes, setChanges] = useState([]);
  const record = message => {
    const change = { id: crypto.randomUUID(), message, time: new Date().toLocaleTimeString("pt-BR") };
    setChanges(current => [change, ...current].slice(0, 8));
  };

  return <div className="admin-shell admin-workspace">
    <AdminNavigation
      session={session} onLogout={onLogout} signingOut={signingOut} />
    <main ref={mainRef} tabIndex={-1} className="admin-main">
      <div className="admin-session-bar">
        <span>{session.email}</span>
        <button type="button" onClick={onLogout} disabled={signingOut}>{signingOut ? "Saindo…" : "Sair"}</button>
      </div>
      {sessionMessage && <p role="alert">{sessionMessage}</p>}
      {import.meta.env.VITE_PUBLIC_PORTFOLIO_API !== "true" && <aside className="demo-notice"><strong>Portfólio comercial</strong><p>Esta versão do site público usa as fotos da galeria original.</p></aside>}
      <Routes>
        <Route index element={<Overview photos={photos} status={status} changes={changes} />} />
        <Route path="photos" element={<PortfolioPhotoManager library={library} record={record} />} />
        <Route path="trash" element={<PortfolioTrash library={library} record={record} />} />
        <Route path="password" element={<AdminPasswordForm onChanged={onPasswordChanged} onExpired={onSessionExpired} />} />
        {import.meta.env.DEV && <Route path="projects" element={<Suspense fallback={null}><ProjectSamples /></Suspense>} />}
        <Route path="*" element={<><h1>Página do painel não encontrada</h1><Link to="/admin">Voltar à visão geral</Link></>} />
      </Routes>
      <footer className="admin-footer">
        <nav aria-label="Links do rodapé">
          {adminLinks.map(({ to, label }) => <Link key={to} to={to}>{label}</Link>)}
          <Link to="/">Ver site público ↗</Link>
        </nav>
        <a href="https://lorenaferreira.dev">Desenvolvido por Lorena Ferreira</a>
      </footer>
    </main>
    <BackToTop focusTarget=".admin-brand" label="Voltar ao topo" />
  </div>;
}

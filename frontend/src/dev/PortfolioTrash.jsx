import { useEffect, useState } from "react";
import { categoryLabels } from "./adminCopy";
import { changeWorkspacePhoto } from "./portfolioPhotoApi";

const recoveryDays = 30;
const day = 86_400_000;

export default function PortfolioTrash({ library, record }) {
  const { photos, status, saving, feedback, save, reload } = library;
  const trashed = photos.filter(photo => photo.trashedAt)
    .sort((a, b) => Date.parse(b.trashedAt) - Date.parse(a.trashedAt));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return <>
    <div className="admin-section-heading">
      <h1>Lixeira</h1>
      <div className="admin-actions"><button type="button" onClick={reload} disabled={saving || status === "loading"}>Atualizar</button></div>
    </div>
    <p>As fotografias podem ser restauradas por 30 dias.</p>
    {status === "loading" && <p role="status">Carregando lixeira…</p>}
    {saving && <p role="status">Restaurando fotografia…</p>}
    {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
    {status === "ready" && !trashed.length && <p className="admin-empty-state">A lixeira está vazia.</p>}
    <ul className="admin-trash-list">
      {trashed.map(photo => {
        const remaining = Math.max(0, Math.ceil((Date.parse(photo.trashedAt) + recoveryDays * day - now) / day));
        const label = photo.title || photo.originalFilename;
        return <li key={photo.id}>
          <img src={photo.thumbnailUrl} alt="" loading="lazy" />
          <div>
            <h2>{label}</h2>
            <p>{categoryLabels[photo.category]} · {photo.published ? "Publicada antes da exclusão" : "Oculta antes da exclusão"}</p>
            <p>Movida em <time dateTime={photo.trashedAt}>{new Date(photo.trashedAt).toLocaleDateString("pt-BR")}</time></p>
            <p>{remaining ? `${remaining} ${remaining === 1 ? "dia restante" : "dias restantes"}` : "Prazo de restauração encerrado"}</p>
          </div>
          <button type="button" disabled={saving || status !== "ready" || !remaining} aria-label={`Restaurar ${label}`}
            onClick={async () => {
              if (await save(signal => changeWorkspacePhoto(`photos/${photo.id}/restore`, signal), "Fotografia restaurada.")) record(`Foto restaurada · ${label}`);
            }}>Restaurar</button>
        </li>;
      })}
    </ul>
  </>;
}

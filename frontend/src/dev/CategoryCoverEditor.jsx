import { useState } from "react";
import { portfolioTypes } from "../pages/Category/portfolioData";
import { categoryCover } from "../pages/Portfolio/categoryCovers";
import { categoryLabels } from "./adminCopy";
import { categoryPhotos, changeWorkspacePhoto, updateCategoryCover } from "./portfolioPhotoApi";

import WorkspaceImageForm from "./WorkspaceImageForm";

function CoverPreview({ label, photo }) {
  return <figure>
    {photo && <img src={photo.thumbnailUrl} alt={photo.altText || ""} />}
    <figcaption><strong>{label}</strong><br />{photo ? photo.title || photo.originalFilename : "Sem foto publicada"}</figcaption>
  </figure>;
}

export default function CategoryCoverEditor({ photos, disabled, save, saveImage, confirmUpload }) {
  const [category, setCategory] = useState(portfolioTypes[0]);
  const [photoId, setPhotoId] = useState("");
  const [uploading, setUploading] = useState(false);
  const custom = photos.find(photo => photo.dedicatedCover && photo.category === category);
  const activeCustom = custom?.published ? custom : null;
  const coverPath = `photo-categories/${category}/cover`;
  const published = categoryPhotos(photos, category).filter(photo => photo.published);
  const current = categoryCover(published, category);
  const selected = published.find(photo => String(photo.id) === photoId) ?? current;
  const changed = selected && (activeCustom || selected.id !== current?.id || !current.categoryCover);

  async function saveCover(event) {
    event.preventDefault();
    if (changed && await save(signal => updateCategoryCover(category, selected.id, signal), "Capa da categoria salva.")) {
      setPhotoId("");
    }
  }

  return <section aria-labelledby="portfolio-covers-title">
    <h2 id="portfolio-covers-title">Capas das categorias</h2>
    <p className="admin-workspace-note">Escolha uma foto da galeria ou envie uma imagem exclusiva para representar a categoria na página inicial.</p>
    <div className="admin-photo-editor">
      <label>Categoria da capa<select value={category} disabled={disabled} onChange={event => {
        setCategory(event.target.value);
        setPhotoId("");
        setUploading(false);
      }}>
        {portfolioTypes.map(type => <option key={type} value={type}>{categoryLabels[type]}</option>)}
      </select></label>
    </div>
    <form className="admin-photo-editor" onSubmit={saveCover}>
      <label>Foto publicada<select value={String(selected?.id ?? "")} disabled={disabled || !published.length}
        onChange={event => setPhotoId(event.target.value)}>
        {!published.length && <option value="">Nenhuma foto publicada</option>}
        {published.map(photo => <option key={photo.id} value={photo.id}>
          {photo.title || photo.originalFilename}{!activeCustom && photo.id === current?.id ? " (capa atual)" : ""}
        </option>)}
      </select></label>
      <div className="admin-cover-previews">
        <CoverPreview label={activeCustom ? "Capa atual · imagem exclusiva" : current?.categoryCover ? "Capa atual · escolhida" : "Capa atual · automática"}
          photo={activeCustom ?? current} />
        {selected && selected.id !== (activeCustom ?? current)?.id && <CoverPreview label="Prévia da foto da galeria" photo={selected} />}
      </div>
      <button className="admin-primary" type="submit" disabled={disabled || !changed}>Usar foto da galeria como capa</button>
    </form>
    <div className="admin-actions admin-photo-management">
      <button type="button" aria-expanded={uploading} disabled={disabled} onClick={() => setUploading(open => !open)}>
        {custom ? "Trocar imagem exclusiva" : "Enviar imagem exclusiva"}
      </button>
      {custom && <button type="button" disabled={disabled || uploading} onClick={() =>
        save(signal => changeWorkspacePhoto(coverPath, signal, "DELETE"), "Imagem exclusiva removida.")}>Remover imagem exclusiva</button>}
    </div>
    {uploading && <WorkspaceImageForm label="Salvar imagem exclusiva" path={coverPath} disabled={disabled}
      onCancel={() => setUploading(false)} onVerified={() => {
        setUploading(false);
        confirmUpload("Imagem da capa salva.");
      }} onConfirm={async (...attempt) => {
        await saveImage(coverPath, "Imagem da capa salva.", ...attempt);
        setUploading(false);
      }} />}
  </section>;
}

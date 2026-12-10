import { useRef, useState } from "react";
import { portfolioTypes } from "../pages/Category/portfolioData";
import { categoryLabels } from "./adminCopy";
import WorkspaceImageForm from "./WorkspaceImageForm";
import PortfolioOrdering from "./PortfolioOrdering";
import CategoryCoverEditor from "./CategoryCoverEditor";
import PortfolioPhotoTextFields from "./PortfolioPhotoTextFields";
import PhotoPreview from "./PhotoPreview";
import PortfolioPhotoUploadForm from "./PortfolioPhotoUploadForm";
import { changeWorkspacePhoto, metadataForSave, movePhotoIds, uploadWorkspaceImage, reorderPortfolioPhotos, updatePortfolioPhoto } from "./portfolioPhotoApi";

function PhotoStatus({ published }) {
  return <small className="admin-photo-status">
    {!published && <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="m3 3 18 18M10 10a3 3 0 0 0 4 4M7 6a12 12 0 0 1 5-1c6 0 10 7 10 7a18 18 0 0 1-3 3M5 8a19 19 0 0 0-3 4s4 7 10 7a12 12 0 0 0 5-1" />
    </svg>}
    {published ? "Publicada" : "Oculta"}
  </small>;
}

function PhotoEditor({ photo, photos, disabled, onSave, onMove, onVisibility, onReplace, onReplaceVerified, onTrash }) {
  const [draft, setDraft] = useState({
    category: photo.category, title: photo.title ?? "", altText: photo.altText ?? "", published: photo.published,
  });
  const [preview, setPreview] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const metadataRequired = Boolean(photo.cloudinaryPublicId && photo.title?.trim() && photo.altText?.trim());
  const earlier = movePhotoIds(photos, photo, -1);
  const later = movePhotoIds(photos, photo, 1);
  const edited = draft.category !== photo.category || draft.title !== (photo.title ?? "")
    || draft.altText !== (photo.altText ?? "");
  const setField = (field, value) => setDraft(current => ({ ...current, [field]: value }));

  return <>
    <img src={photo.thumbnailUrl} alt={photo.altText || photo.originalFilename} />
    <h2>{photo.title || photo.originalFilename}</h2>
    <dl>
      <dt>Dimensões</dt><dd>{photo.width} × {photo.height} px</dd>
      <dt>Posição na categoria</dt><dd>{photo.displayOrder + 1}</dd>
      <dt>Visibilidade salva</dt><dd><PhotoStatus published={photo.published} /></dd>
    </dl>
    <form className="admin-photo-editor" onSubmit={event => { event.preventDefault(); onSave(draft); }}>
      <label>Categoria<select disabled={disabled} value={draft.category} onChange={event => setField("category", event.target.value)}>
        {portfolioTypes.map(category => <option key={category} value={category}>{categoryLabels[category]}</option>)}
      </select></label>
      <PortfolioPhotoTextFields required={metadataRequired} disabled={disabled} title={draft.title} altText={draft.altText}
        onChange={event => setField(event.target.name, event.target.value)} />
      <button className="admin-primary" type="submit" disabled={disabled || !edited}>Salvar detalhes da foto</button>
    </form>
    <div className="admin-actions">
      <button type="button" className={photo.published ? undefined : "admin-primary"}
        disabled={disabled || edited} onClick={() => onVisibility({ ...draft, published: !photo.published })}>
        {photo.published ? "Ocultar fotografia" : "Publicar fotografia"}
      </button>
      <button type="button" onClick={() => setPreview(true)}>Visualizar foto</button>
      <button type="button" disabled={disabled || edited || !earlier} onClick={() => onMove(earlier)}><span aria-hidden="true">←</span> Mover para antes</button>
      <button type="button" disabled={disabled || edited || !later} onClick={() => onMove(later)}>Mover para depois <span aria-hidden="true">→</span></button>
    </div>
    <div className="admin-actions admin-photo-management">
      <button type="button" disabled={disabled || edited} aria-expanded={replacing}
        onClick={() => setReplacing(open => !open)}>Substituir imagem</button>
      <button type="button" disabled={disabled || edited || replacing} onClick={onTrash}>Mover para a lixeira</button>
    </div>
    {replacing && <WorkspaceImageForm label="Confirmar substituição" path={`photos/${photo.id}/replacement`} disabled={disabled} onVerified={onReplaceVerified}
      onCancel={() => setReplacing(false)} onConfirm={onReplace}>
      <p className="admin-note">Depois de substituir a imagem, confira se o texto alternativo ainda descreve a fotografia.</p>
    </WorkspaceImageForm>}
    {edited && <p className="admin-note">Salve os detalhes da foto antes de mudar a ordem ou a visibilidade.</p>}
    {preview && <PhotoPreview photo={photo} onClose={() => setPreview(false)} />}
  </>;
}

export default function PortfolioPhotoManager({ library, record }) {
  const { photos: allPhotos, categoryOrders, revision, status, saving, uploading, feedback, reload, save, saveUpload, confirmUpload } = library;
  const photos = allPhotos.filter(item => !item.dedicatedCover && !item.trashedAt);
  const [workspace, setWorkspace] = useState("gallery");
  const [orderDirty, setOrderDirty] = useState(false);
  function changeWorkspace(next) {
    if (next === workspace) return;
    if (orderDirty && !window.confirm("Descartar as alterações de ordem ainda não salvas?")) return;
    setOrderDirty(false);
    setWorkspace(next);
  }
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const editorRef = useRef(null);
  const photo = photos.find(item => item.id === selected);
  const shown = photos.filter(item => (category === "all" || item.category === category)
    && `${item.title ?? ""} ${item.originalFilename} ${item.id}`.toLowerCase().includes(query.trim().toLowerCase()));

  async function saveDetails(draft) {
    const metadata = metadataForSave(photos, photo, draft);
    if (await save(signal => updatePortfolioPhoto(photo.id, metadata, signal), "Detalhes da foto salvos.")) {
      if (category !== "all" && category !== draft.category) setCategory(draft.category);
      record(`Detalhes salvos: ${photo.originalFilename}`);
    }
  }

  async function saveVisibility(draft) {
    const metadata = metadataForSave(photos, photo, draft);
    const message = draft.published ? "Fotografia publicada." : "Fotografia ocultada.";
    if (await save(signal => updatePortfolioPhoto(photo.id, metadata, signal), message)) {
      editorRef.current?.focus({ preventScroll: true });
      record(`${message} ${photo.originalFilename}`);
    }
  }

  function saveImage(path, success, file, details, reference, signal, onDispatch, onSaved) {
    return saveUpload(requestSignal => uploadWorkspaceImage(path, file, details, reference, requestSignal, onDispatch),
      signal, onSaved, success, "Imagem salva. Use “Atualizar fotos” para carregar a lista novamente.");
  }

  async function replace(file, ...attempt) {
    await saveImage(`photos/${photo.id}/replacement`, "Imagem substituída. Confira o texto alternativo da fotografia.", file, ...attempt);
    record(`Imagem substituída · ${photo.title || photo.originalFilename}`);
  }

  async function trash() {
    if (!window.confirm("Tem certeza de que deseja mover esta fotografia para a lixeira? Você poderá restaurá-la durante os próximos 30 dias.")) return;
    if (await save(signal => changeWorkspacePhoto(`photos/${photo.id}/trash`, signal), "Fotografia movida para a lixeira.")) {
      setSelected(null);
      record(`Foto movida para a lixeira · ${photo.title || photo.originalFilename}`);
    }
  }

  async function saveOrder(ids) {
    if (await save(signal => reorderPortfolioPhotos(photo.category, ids, signal), "Ordem das fotos salva.")) {
      record(`Ordem salva: ${categoryLabels[photo.category]}`);
    }
  }

  async function upload(file, details, ...attempt) {
    await saveImage("photos", "Foto enviada e salva como oculta.", file, details, ...attempt);
    setUploadOpen(false);
    if (category !== "all") setCategory(details.category);
    setQuery("");
    record(`Foto enviada como oculta: ${file.name}`);
  }

  const photoCard = item => <button type="button" key={item.id} disabled={saving} aria-pressed={selected === item.id}
    className={`admin-photo ${selected === item.id ? "is-selected" : ""} ${item.published ? "" : "is-hidden-photo"}`}
    onClick={event => {
      setSelected(item.id);
      const stacked = window.matchMedia("(max-width: 960px)").matches;
      if (stacked || event.detail === 0) editorRef.current?.focus({ preventScroll: !stacked });
    }}>
    <img src={item.thumbnailUrl} alt={item.altText || ""} loading="lazy" width={item.width} height={item.height} />
    <span>{item.title || item.originalFilename}</span>
    <PhotoStatus published={item.published} />
  </button>;
  const published = shown.filter(item => item.published);
  const hidden = shown.filter(item => !item.published);

  return <>
    <div className="admin-section-heading">
      <div><p className="prototype-eyebrow">Estúdio</p><h1>Portfólio comercial</h1></div>
      <div className="admin-actions">
        <button type="button" disabled={status === "loading" || saving} onClick={() => {
          if (!orderDirty || window.confirm("Descartar as alterações de ordem ainda não salvas?")) {
            setOrderDirty(false);
            reload();
          }
        }}>Atualizar fotos</button>
      </div>
    </div>
    <nav className="admin-portfolio-nav" aria-label="Editar portfólio">
      {[["gallery", "Galeria e ordem"], ["covers", "Capas das categorias"], ["categories", "Ordem das categorias"], ["library", "Biblioteca de fotos"]]
        .map(([id, label]) => <button key={id} type="button" aria-pressed={id === workspace} disabled={saving}
          onClick={() => changeWorkspace(id)}>{label}</button>)}
    </nav>
    <div className="admin-feedback">
      {saving && !uploading && <p role="status">Salvando alterações…</p>}
      {status === "loading" && <p role="status">Carregando fotos…</p>}
      {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
    </div>
    {status === "ready" && (workspace === "gallery" || workspace === "categories") &&
      <PortfolioOrdering key={workspace} photos={allPhotos} categoryOrders={categoryOrders} saving={saving} save={save}
        categoriesOnly={workspace === "categories"} setWorkspaceDirty={setOrderDirty} />}
    {status === "ready" && workspace === "covers" && <CategoryCoverEditor photos={allPhotos} disabled={saving} save={save} saveImage={saveImage} confirmUpload={confirmUpload} />}
    {workspace === "library" && <section aria-labelledby="admin-library-title">
    <div className="admin-section-heading">
      <h2 id="admin-library-title">Biblioteca de fotos</h2>
      <button type="button" className="admin-primary" disabled={status !== "ready" || saving}
        aria-expanded={uploadOpen} onClick={() => setUploadOpen(open => !open)}>Enviar foto</button>
    </div>
      {uploadOpen && <PortfolioPhotoUploadForm initialCategory={category === "all" ? portfolioTypes[0] : category}
        disabled={saving || status !== "ready"} onConfirm={upload} onVerified={() => {
          setUploadOpen(false);
          confirmUpload("Foto enviada e salva como oculta.");
        }} onCancel={() => setUploadOpen(false)} />}
      <div className="admin-toolbar">
        <label>Buscar fotos<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>Filtrar por categoria<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="all">Todas as categorias</option>
          {portfolioTypes.map(item => <option key={item} value={item}>{categoryLabels[item]}</option>)}
        </select></label>
        {status === "ready" && <span>{shown.length} {shown.length === 1 ? "foto" : "fotos"}</span>}
      </div>
      {photos.length > 0 && <div className="admin-library">
        <div className="admin-photo-sections">
          <section aria-label="Fotografias publicadas">
            <div className="admin-photo-grid">{published.map(photoCard)}</div>
            {shown.length > 0 && !published.length && <p>Nenhuma fotografia publicada nesta seleção.</p>}
          </section>
          {hidden.length > 0 && <section className="admin-hidden-photos" aria-labelledby="admin-hidden-title">
            <h2 id="admin-hidden-title">Fotografias ocultas</h2>
            <div className="admin-photo-grid">{hidden.map(photoCard)}</div>
        </section>}
        {!shown.length && <p className="admin-empty-state">Nenhuma foto encontrada. Experimente outra busca ou categoria.</p>}
      </div>
      <aside ref={editorRef} className="admin-metadata" tabIndex={0} aria-label="Detalhes da foto">
        {photo
          ? <PhotoEditor key={`${photo.id}:${revision}`} photo={photo} photos={photos} disabled={saving || status !== "ready"} onSave={saveDetails} onMove={saveOrder} onVisibility={saveVisibility} onReplace={replace} onReplaceVerified={() => confirmUpload("Imagem substituída. Confira o texto alternativo da fotografia.")} onTrash={trash} />
          : <p>Selecione uma foto para ver ou editar os detalhes.</p>}
      </aside>
    </div>}
    {status === "ready" && !photos.length && <p className="admin-empty-state">A biblioteca está vazia. Use “Enviar foto” para adicionar uma fotografia.</p>}
    </section>}
  </>;
}

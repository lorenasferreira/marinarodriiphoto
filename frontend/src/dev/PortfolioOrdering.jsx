import { useCallback, useEffect, useState } from "react";
import { portfolioTypes } from "../pages/Category/portfolioData";
import { categoryCover } from "../pages/Portfolio/categoryCovers";
import { categoryLabels } from "./adminCopy";
import { categoryPhotos, reorderPortfolioPhotos, saveCategoryOrder } from "./portfolioPhotoApi";
import OrderGrid from "./OrderGrid";

function OrderEditor({ items, label, disabled, onSave, gallery, onDirtyChange }) {
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState("");
  const itemsById = new Map(items.map(item => [item.id, item]));
  const ids = items.map(item => item.id);
  const current = draft?.ids.length === ids.length && draft.ids.every(id => itemsById.has(id)) ? draft.ids : ids;
  const dirty = current.some((id, index) => id !== ids[index]);
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function canMove(from, to) {
    const category = itemsById.get(current[from]).category;
    return !gallery || (category === itemsById.get(current[to]).category && (!dirty || draft.category === category));
  }

  function move(from, to) {
    if (from === to) return;
    const category = itemsById.get(current[from]).category;
    if (gallery && category !== itemsById.get(current[to]).category) {
      setMessage("Escolha uma posição dentro da mesma categoria.");
      return;
    }
    if (gallery && dirty && draft.category !== category) {
      setMessage("Salve ou cancele a ordem desta categoria antes de organizar outra.");
      return;
    }
    const reordered = [...current];
    const [id] = reordered.splice(from, 1);
    reordered.splice(to, 0, id);
    setDraft({ ids: reordered, category });
    setMessage(`${itemsById.get(id).title} na posição ${to + 1}.`);
  }

  return <>
    <div className="admin-order-toolbar">
      <p role="status">{dirty ? "Alterações não salvas. " : "Ordem salva. "}{message}</p>
      <div className="admin-actions">
        <button className="admin-primary" type="button" disabled={disabled || !dirty}
          onClick={async () => {
            if (await onSave(current, draft.category)) { setDraft(null); setMessage(""); }
          }}>Salvar ordem</button>
        <button type="button" disabled={disabled || !dirty} onClick={() => {
          setDraft(null);
          setMessage("Alterações canceladas.");
        }}>Cancelar alterações</button>
      </div>
    </div>
    {items.length
      ? <OrderGrid items={current.map(id => itemsById.get(id))} label={label} disabled={disabled} onMove={move} canMove={canMove} gallery={gallery} />
      : <p className="admin-empty-state">Ainda não há fotos publicadas nesta categoria.</p>}
  </>;
}

export default function PortfolioOrdering({ photos, categoryOrder, save, saving, setWorkspaceDirty, categoriesOnly = false }) {
  const [category, setCategory] = useState("all");
  const [dirty, setDirty] = useState(false);
  const categories = categoryOrder.length ? categoryOrder : portfolioTypes;
  function changeCategory(value) {
    if (!dirty || window.confirm("Descartar as alterações de ordem ainda não salvas?")) {
      setDirty(false);
      setWorkspaceDirty(false);
      setCategory(value);
    }
  }

  const updateDirty = useCallback(value => {
    setDirty(value);
    setWorkspaceDirty(value);
  }, [setWorkspaceDirty]);
  const categoryItems = categories.map(id => {
    const dedicated = photos.find(photo => photo.category === id && photo.dedicatedCover && photo.published);
    const cover = dedicated ?? categoryCover(categoryPhotos(photos, id).filter(photo => photo.published), id);
    return { id, title: categoryLabels[id], image: cover?.thumbnailUrl };
  });
  const photoItems = (category === "all" ? categories : [category]).flatMap(type =>
    categoryPhotos(photos, type).filter(photo => photo.published).map(photo => ({
      id: photo.id, category: type, title: photo.title || photo.originalFilename,
      image: photo.thumbnailUrl, altText: photo.altText,
    })));
  function savePhotos(ids, type) {
    const original = categoryPhotos(photos, type);
    const idsInCategory = new Set(original.map(photo => photo.id));
    const published = ids.filter(id => idsInCategory.has(id))[Symbol.iterator]();
    const order = original.map(photo => photo.published ? published.next().value : photo.id);
    return save(signal => reorderPortfolioPhotos(type, order, signal, original.map(photo => photo.id)), "Ordem das fotos salva.");
  }
  return <section aria-labelledby="portfolio-order-title">
    <h2 id="portfolio-order-title">{categoriesOnly ? "Ordem das categorias" : "Organizar portfólio"}</h2>
    <p className="admin-workspace-note">{categoriesOnly
      ? "Arraste as capas para definir a ordem das categorias na página inicial e no portfólio."
      : "Veja a sequência da galeria. Arraste uma foto dentro da categoria ou digite sua nova posição."}</p>
    {!categoriesOnly && <div className="admin-gallery-filters" role="group" aria-label="Categorias da galeria">
      {["all", ...categories].map(type => <button type="button" key={type} aria-pressed={category === type} disabled={saving}
        onClick={() => { if (type !== category) changeCategory(type); }}>{type === "all" ? "Todas" : categoryLabels[type]}</button>)}
    </div>}
    {categoriesOnly
      ? <OrderEditor items={categoryItems} onDirtyChange={updateDirty} label="Ordem das categorias" disabled={saving}
          onSave={ids => save(signal => saveCategoryOrder(ids, signal), "Ordem das categorias salva.")} />
      : <OrderEditor key={category} items={photoItems} onDirtyChange={updateDirty} label="Prévia da galeria pública"
          disabled={saving} gallery onSave={savePhotos} />}
  </section>;
}

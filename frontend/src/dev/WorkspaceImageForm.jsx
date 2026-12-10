import { useEffect, useId, useRef, useState } from "react";
import { loadPortfolioPhotos, loadUploadLimits } from "./portfolioPhotoApi";
import { imageAccept, uploadError } from "./uploadValidation";

import { preparePortfolioImage } from "./imagePreparation";
import { preparationTarget } from "./imagePreparationCore";

const messages = {
  loadingLimits: "Carregando limites do envio…",
  uploading: "Enviando e salvando a imagem…",
  finishing: "Imagem salva. Atualizando a lista…",
  checking: "Verificando se a imagem foi salva…",
  preparing: "Preparando fotografia…",
  preparation: "Não foi possível preparar esta fotografia. Tente outra imagem ou abra o painel em outro dispositivo.",
  sourceLimit: "Esta fotografia é grande demais para preparar no navegador. Escolha outra ou exporte uma cópia menor.",
  unsupported: "Este navegador não consegue preparar esta fotografia. Tente em um navegador atualizado ou em outro dispositivo.",
  preparationStopped: "A preparação da fotografia foi interrompida.",
  preparationTimeout: "A preparação demorou demais. Tente outra imagem ou use outro dispositivo.",
  format: "Escolha uma imagem JPEG, PNG ou WebP. Se necessário, exporte o original em um desses formatos.",
  invalid: "Não foi possível abrir a imagem. Exporte-a novamente como foto sem animação ou escolha outro arquivo.",
  fields: "Confira o nome do arquivo e os campos preenchidos e tente novamente.",
  network: "A conexão foi interrompida. Verifique sua conexão antes de tentar novamente.",
  timeout: "O painel demorou demais para responder.",
  cancelled: "Você parou de esperar.",
  session: "Sua sessão terminou. Entre novamente e volte a esta aba para continuar.",
  forbidden: "Não foi possível autorizar o envio. Tente novamente. Se continuar, entre no painel de novo.",
  missing: "A foto não foi encontrada. Confira a biblioteca de fotos.",
  busy: "Há outro envio em andamento. Aguarde um momento e tente novamente.",
  media: "O serviço de imagens não confirmou o envio.",
  server: "O painel não conseguiu concluir a solicitação. Se o problema continuar, fale com o suporte.",
  pending: "A imagem ainda pode ser salva. Verifique o resultado antes de reenviar. Se precisar de ajuda, informe esta referência:",
  unconfirmed: "A imagem ainda não aparece na biblioteca. Aguarde e verifique de novo, ou peça ao suporte para confirmar o resultado.",
  size: "O arquivo ultrapassa o limite de envio. Prepare uma versão menor ou escolha outra fotografia.",
};
const number = new Intl.NumberFormat("pt-BR");
const fileSize = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

function formatSize(bytes) {
  if (bytes < 1024) return `${number.format(bytes)} B`;
  if (bytes < 1024 ** 2) return `${fileSize.format(bytes / 1024)} KiB`;
  return `${fileSize.format(bytes / 1024 ** 2)} MiB`;
}

function formatDimensions(width, height) {
  return `${number.format(width)} × ${number.format(height)} px`;
}

const checkTimeout = 15000;
const preparationTimeout = 45000;
const uploadTimeout = 135000;
const rejected = new Set([400, 401, 403, 413, 415, 429]);

export default function WorkspaceImageForm({ label, path, disabled, onConfirm, onCancel, onVerified, children }) {
  const help = useId();
  const storageKey = `portfolio-upload:${path}`;
  const [reference, setReference] = useState(() => localStorage.getItem(storageKey));
  const [selection, setSelection] = useState(null);
  const [limits, setLimits] = useState(null);
  const [selectionError, setSelectionError] = useState(null);
  const [message, setMessage] = useState(null);
  const [phase, setPhase] = useState(null);
  const [loadCount, setLoadCount] = useState(0);
  const active = useRef(null);
  const preview = selection?.preview;
  const dimensions = limits && `Até ${number.format(limits.maxSide)} pixels por lado e ${number.format(limits.maxPixels / 1000000)} megapixels.`;
  const messageText = key => key === "dimensions" ? `A imagem excede as dimensões permitidas. Escolha outra. ${dimensions}` : messages[key];

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => {
    active.current?.abort();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(checkTimeout)]);
    loadUploadLimits(signal).then(setLimits).catch(error => {
      if (!controller.signal.aborted) setMessage(uploadError(error));
    });
    return () => controller.abort();
  }, [loadCount]);

  function clearReference(expected) {
    const current = localStorage.getItem(storageKey);
    if (current === expected) localStorage.removeItem(storageKey);
    setReference(current === expected ? null : current);
  }

  async function prepare(file, target) {
    if (active.current || !limits) return;
    setSelectionError(null);
    setMessage(null);
    if (target === undefined) setSelection(null);
    if (!file) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(preparationTimeout)]);
    active.current = controller;
    setPhase("preparing");
    try {
      const preparation = await preparePortfolioImage(file, limits, signal, target);
      const blob = preparation?.blob;
      signal.throwIfAborted();
      const name = file.name.replace(/\.(jpe?g|png|webp)$/i, "");
      const prepared = blob ? new File([blob], `${name}.${blob.type === "image/png" ? "png" : "jpg"}`,
        { type: blob.type }) : file;
      setSelection({ file: prepared, original: file, preparation, preview: URL.createObjectURL(prepared) });
    } catch (error) {
      setSelectionError(error.name === "TimeoutError" ? "preparationTimeout"
        : error.name === "AbortError" ? "preparationStopped" : Object.hasOwn(messages, error.code) ? error.code : "preparation");
      if (target !== undefined) setSelection(previous => previous && { ...previous, retryTarget: target });
    } finally {
      active.current = null;
      setPhase(null);
    }
  }

  function chooseFile(event) {
    const file = event.target.files[0];
    event.target.value = "";
    void prepare(file);
  }

  async function submit(event) {
    event.preventDefault();
    if (active.current || disabled || !selection || selectionError || reference) return;
    const previous = localStorage.getItem(storageKey);
    if (previous) {
      setReference(previous);
      return;
    }
    const details = Object.fromEntries(new FormData(event.currentTarget));
    for (const key of Object.keys(details)) details[key] = details[key].trim();
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(uploadTimeout)]);
    active.current = controller;
    setPhase("uploading");
    setMessage(null);
    let id;
    let dispatched = false;
    try {
      id = crypto.randomUUID();
      await onConfirm(selection.file, details, id, signal, () => {
        const other = localStorage.getItem(storageKey);
        if (other) {
          setReference(other);
          throw Object.assign(new Error("Another upload is pending"), { status: 429 });
        }
        localStorage.setItem(storageKey, id);
        dispatched = true;
      }, () => {
        dispatched = false;
        clearReference(id);
        setPhase("finishing");
      });
    } catch (error) {
      if (dispatched && !rejected.has(error.status)) setReference(id);
      else if (dispatched) clearReference(id);
      const problem = uploadError(error);
      if (dispatched && rejected.has(error.status) && ["size", "format", "invalid", "dimensions"].includes(problem)) {
        setSelectionError(problem);
        if (problem === "size") {
          setSelection(previous => ({ ...previous,
            retryTarget: Math.min(4 * 1024 * 1024, preparationTarget(limits), Math.floor(previous.file.size / 2)),
          }));
        }
      } else {
        setMessage(problem);
      }
    } finally {
      active.current = null;
      setPhase(null);
    }
  }

  async function verify() {
    if (active.current || disabled || !reference) return;
    const controller = new AbortController();
    active.current = controller;
    setPhase("checking");
    setMessage(null);
    try {
      const photos = await loadPortfolioPhotos(AbortSignal.any([controller.signal, AbortSignal.timeout(checkTimeout)]));
      if (!photos.some(photo => photo.cloudinaryPublicId === `marinarodriiphoto/portfolio/${reference}`)) {
        setMessage("unconfirmed");
        return;
      }
      clearReference(reference);
      onVerified();
    } catch (error) {
      setMessage(uploadError(error));
    } finally {
      active.current = null;
      setPhase(null);
    }
  }

  const locked = disabled || Boolean(phase);
  const preparation = selection?.preparation;
  const resized = preparation && (preparation.originalWidth !== preparation.width || preparation.originalHeight !== preparation.height);
  return <form className="admin-photo-editor admin-upload-form" aria-label={label} onSubmit={submit}>
    <label className="admin-file-picker">
      <input type="file" accept={imageAccept} disabled={locked || !limits || Boolean(reference)}
        aria-describedby={help} aria-invalid={selectionError ? true : undefined} onChange={chooseFile} />
      <span>Selecionar imagem</span>
      <small>{selection?.file.name ?? "Nenhum arquivo selecionado"}</small>
    </label>
    <p className="admin-note" id={help}>Use JPG, PNG ou WebP sem animação. O painel ajusta fotos grandes quando necessário.</p>
    {preview && <img src={preview} alt={preparation ? "Prévia da fotografia preparada para envio" : "Prévia da imagem selecionada"} />}
    {preparation && <p className="admin-note" role="status">
      Esta é a prévia da fotografia preparada para envio. O arquivo original permanece intacto.
      <br />Tamanho original {formatSize(selection.original.size)} · Tamanho preparado {formatSize(selection.file.size)}
      {resized && <><br />Dimensões originais {formatDimensions(preparation.originalWidth, preparation.originalHeight)}
        {" · "}Dimensões preparadas {formatDimensions(preparation.width, preparation.height)}</>}
    </p>}
    <fieldset disabled={locked} className="admin-upload-fields">{children}</fieldset>
    <div className="admin-upload-feedback">
      {(phase || (!limits && !message)) && <p role="status"><span className="admin-upload-spinner" aria-hidden="true" />
        {messages[phase || "loadingLimits"]}</p>}
      {selectionError && <p role="alert">{messageText(selectionError)}</p>}
      {message && <p role="alert">{messageText(message)} {message === "session" &&
        <a href="/admin" target="_blank" rel="noopener">Entrar em outra aba</a>}</p>}
      {reference && <p role="status">{messages.pending} <span className="admin-upload-reference">{reference}</span></p>}
    </div>
    <div className="admin-actions">
      {!limits && message && <button type="button" onClick={() => {
        setMessage(null);
        setLoadCount(value => value + 1);
      }}>Tentar novamente</button>}
      {reference && <>
        <button type="button" disabled={locked} onClick={verify}>Verificar envio</button>
        <button type="button" disabled={locked} onClick={() => {
          if (window.confirm("O suporte confirmou que a tentativa anterior terminou e que você pode enviar de novo?")) {
            clearReference(reference);
            setMessage(null);
          }
        }}>Suporte confirmou que posso reenviar</button>
      </>}
      {selection?.retryTarget >= 32 * 1024 && selectionError && <button type="button" disabled={locked}
        onClick={() => prepare(selection.original, selection.retryTarget)}>Preparar uma versão menor</button>}
      <button type="submit" className="admin-primary" disabled={locked || !selection || Boolean(selectionError) || Boolean(reference)}>
        {label}
      </button>
      <button type="button" disabled={phase === "finishing" || (disabled && !phase)} onClick={() => {
        if (active.current) active.current.abort();
        else onCancel();
      }}>{phase === "preparing" ? "Interromper preparação" : phase ? "Parar de esperar" : "Cancelar"}</button>
    </div>
  </form>;
}

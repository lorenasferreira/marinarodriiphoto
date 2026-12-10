import { useCallback, useEffect, useRef, useState } from "react";
import { photoErrorMessage } from "./adminCopy.js";
import { fetchPortfolioCategories } from "../pages/Portfolio/portfolioSource.js";
import { loadPortfolioPhotos } from "./portfolioPhotoApi.js";

export default function usePortfolioPhotos(onSessionExpired) {
  const [photos, setPhotos] = useState([]);
  const [categoryOrders, setCategoryOrders] = useState(null);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState("loading");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const pending = useRef(null);

  const refresh = useCallback(async (signal, failureMessage, notifyExpired = true) => {
    try {
      const [rows, categories] = await Promise.all([loadPortfolioPhotos(signal), fetchPortfolioCategories(signal)]);
      if (signal.aborted) return false;
      setPhotos(rows);
      setCategoryOrders({ home: categories.homeOrder, portfolio: categories.portfolioOrder });
      setRevision(value => value + 1);
      setStatus("ready");
      return true;
    } catch (error) {
      if (error.status === 401 && notifyExpired) onSessionExpired();
      else {
        setStatus("error");
        setFeedback({ error: true, text: failureMessage });
      }
      return false;
    }
  }, [onSessionExpired]);

  const reload = useCallback(async (confirmation = null) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setStatus("loading");
    setFeedback(null);
    try {
      const refreshed = await refresh(AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        "Não foi possível carregar as fotos. Confira se o servidor está funcionando e tente novamente.");
      if (refreshed && confirmation) setFeedback(confirmation);
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [refresh]);

  useEffect(() => {
    // Run after mount so the initial state can render before starting a request.
    const timer = window.setTimeout(reload, 0);
    return () => {
      window.clearTimeout(timer);
      pending.current?.abort();
      pending.current = null;
    };
  }, [reload]);

  async function save(write, successMessage) {
    if (pending.current || status !== "ready") return false;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    setSaving(true);
    setFeedback(null);
    try {
      await write(signal);
      if (signal.aborted) return false;
      const refreshed = await refresh(signal, "A alteração foi salva. Não foi possível atualizar a lista. Atualize as fotos antes de editar novamente.");
      if (refreshed) setFeedback({ text: successMessage });
      return true;
    } catch (error) {
      if (signal.aborted) return false;
      if (error.status === 401) {
        onSessionExpired();
      } else if (error.status === 409) {
        const refreshed = await refresh(signal, "A ordem não foi salva e não foi possível carregar a versão atual. Atualize a lista de fotos.");
        if (refreshed) setFeedback({ error: true, text: "A lista de fotos mudou. Confira a ordem atualizada e tente novamente." });
      } else if ([400, 403, 404, 410, 413, 415, 429].includes(error.status)) {
        setFeedback({ error: true, text: photoErrorMessage(error) });
      } else {
        setStatus("error");
        setFeedback({ error: true, text: photoErrorMessage(error) });
      }
      return false;
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!signal.aborted) setSaving(false);
    }
  }

  async function saveUpload(write, signal, onSaved, successMessage, refreshMessage) {
    if (pending.current || status !== "ready") throw Object.assign(new Error("Busy"), { status: 429 });
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setUploading(true);
    setFeedback(null);
    try {
      await write(AbortSignal.any([controller.signal, signal]));
      onSaved();
      const refreshed = await refresh(
        AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]), refreshMessage, false,
      );
      if (refreshed) setFeedback({ text: successMessage });
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setSaving(false);
        setUploading(false);
      }
    }
  }

  function confirmUpload(successMessage) {
    // The verification already fetched the matching photo. Reload separately.
    void reload({ text: successMessage });
  }

  return { photos, categoryOrders, revision, status, saving, uploading, feedback, reload, save, saveUpload, confirmUpload };
}

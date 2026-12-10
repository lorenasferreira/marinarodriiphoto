import { useEffect, useState } from "react";
import { bundledPhotos, fetchPublicPortfolio, fetchPortfolioCategories, homeCategoryOrder } from "./portfolioSource.js";

const useApi = import.meta.env.VITE_PUBLIC_PORTFOLIO_API === "true";

export default function usePublicPortfolio(onPhotos) {
  const [result, setResult] = useState(() => useApi
    ? { photos: [], order: [], homeOrder: homeCategoryOrder, covers: [], status: "loading" }
    : { photos: bundledPhotos, order: [], homeOrder: homeCategoryOrder, covers: [], status: "ready" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!useApi) return;
    let request;
    async function load() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const [photos, { homeOrder, portfolioOrder, covers }] = await Promise.all([
          fetchPublicPortfolio(controller.signal), fetchPortfolioCategories(controller.signal),
        ]);
        const ordered = portfolioOrder.flatMap(category => photos.filter(photo => photo.category === category));
        if (controller.signal.aborted) return;
        onPhotos?.(ordered);
        setResult({ photos: ordered, order: portfolioOrder, homeOrder, covers, status: "ready" });
      } catch {
        if (controller.signal.aborted) return;
        onPhotos?.([]);
        setResult({ photos: [], order: [], homeOrder: homeCategoryOrder, covers: [], status: "error" });
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => {
      request?.abort();
      window.removeEventListener("focus", load);
    };
  }, [attempt, onPhotos]);

  return { ...result, retry: () => {
    setResult({ photos: [], order: [], homeOrder: homeCategoryOrder, covers: [], status: "loading" });
    setAttempt(value => value + 1);
  } };
}

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import "./BackToTop.css";

export default function BackToTop({ focusTarget = ".header-brand", label }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > Math.max(600, window.innerHeight));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  if (!visible) return null;
  return <button className="back-to-top" type="button" aria-label={label ?? t("ui.backToTop")} onClick={() => {
    document.querySelector(focusTarget)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }}><span aria-hidden="true">↑</span></button>;
}

export function ScrollArrow({ down = false }) {
  const { t } = useTranslation();
  const [scrolling, setScrolling] = useState(false);

  useEffect(() => {
    let timer;
    function onScroll() {
      window.clearTimeout(timer);
      const canJump = down
        ? Math.ceil(window.scrollY + window.innerHeight) < document.documentElement.scrollHeight
        : window.scrollY > Math.max(600, window.innerHeight);
      setScrolling(canJump);
      if (canJump) timer = window.setTimeout(() => setScrolling(false), 900);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [down]);

  function jump() {
    document.querySelector(down ? ".footer-credit" : ".header-brand")?.focus({ preventScroll: true });
    window.scrollTo({
      top: down ? document.documentElement.scrollHeight : 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return <button className={`back-to-top${down ? " portfolio-jump" : ""}`} type="button"
    data-scrolling={scrolling} aria-label={t(down ? "ui.jumpToBottom" : "ui.backToTop")} onClick={jump}>
    <span aria-hidden="true">{down ? "↓" : "↑"}</span>
  </button>;
}

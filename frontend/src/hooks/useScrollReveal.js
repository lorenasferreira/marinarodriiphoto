import { useEffect } from "react";
import "../styles/motion.css";

export default function useScrollReveal(ref, resetKey) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const elements = [...root.querySelectorAll("[data-reveal]")];
    let observer;
    try {
      observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            target.classList.add("is-revealed");
            observer.unobserve(target);
          }
        }
      });
      for (const element of elements) {
        if (element.getBoundingClientRect().top >= window.innerHeight && !element.classList.contains("is-revealed")) {
          observer.observe(element);
        }
      }
    } catch {
      observer?.disconnect();
    }

    return () => observer?.disconnect();
  }, [ref, resetKey]);
}

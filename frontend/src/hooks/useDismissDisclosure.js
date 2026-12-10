import { useEffect } from "react";

export default function useDismissDisclosure(triggerRef, onDismiss, dismissOnFocusOutside = false) {
  useEffect(() => {
    const trigger = triggerRef?.current;
    if (!trigger) return;
    const panel = document.getElementById(trigger.getAttribute("aria-controls"));

    function dismissOutside(event) {
      if (!trigger.contains(event.target) && !panel?.contains(event.target)) onDismiss();
    }

    function dismissOnEscape(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      trigger.focus({ preventScroll: true });
      onDismiss();
    }

    document.addEventListener("pointerdown", dismissOutside, true);
    if (dismissOnFocusOutside) document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      if (dismissOnFocusOutside) document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [triggerRef, onDismiss, dismissOnFocusOutside]);
}

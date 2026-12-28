import { useEffect, type KeyboardEvent, type RefObject } from "react";

export function finishFilter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter" && !event.nativeEvent.isComposing && matchMedia("(pointer:coarse)").matches) {
    event.currentTarget.blur();
  }
}

export function useDialogViewport(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = ref.current;
    if (!dialog || !viewport) return;
    let frame = 0;
    function position() {
      if (!dialog || !viewport) return;
      if (viewport.scale !== 1) {
        dialog.style.removeProperty("--visible-top");
        dialog.style.removeProperty("--visible-height");
        return;
      }
      dialog.style.setProperty("--visible-top", Math.max(0, viewport.offsetTop) + "px");
      dialog.style.setProperty("--visible-height", viewport.height + "px");
    }
    function reveal() {
      position();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = dialog?.querySelector(".compose-content");
        const field = document.activeElement;
        if (!box || !field || !box.contains(field) || !field.matches("input,textarea,select") || viewport?.scale !== 1)
          return;
        const { top, bottom } = box.getBoundingClientRect();
        const rect = field.getBoundingClientRect();
        const margin = field.matches("[type=search]") ? bottom - top - rect.height - 12 : 16;
        if (rect.bottom > bottom - margin || rect.top < top + 12) {
          box.scrollTop += rect.top - top - Math.max(12, Math.min(40, bottom - top - rect.height - margin));
        }
      });
    }
    reveal();
    viewport.addEventListener("resize", reveal);
    viewport.addEventListener("scroll", position);
    dialog.addEventListener("focusin", reveal);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", reveal);
      viewport.removeEventListener("scroll", position);
      dialog.removeEventListener("focusin", reveal);
    };
  }, [ref]);
}

export function useVisibleResults(ref: RefObject<HTMLDivElement | null>, shown: boolean) {
  useEffect(() => {
    const list = ref.current;
    const anchor = list?.parentElement;
    if (!shown || !anchor || !list) return;
    const viewport = window.visualViewport;
    let frame = 0;
    function fit() {
      if (!anchor || !list || (viewport && viewport.scale !== 1)) return;
      const parent = anchor.closest(".compose-content");
      const top = viewport?.offsetTop ?? 0;
      const bottom = Math.min(
        top + (viewport?.height ?? window.innerHeight),
        parent?.getBoundingClientRect().bottom ?? Infinity,
      );
      const toolbar =
        viewport && viewport.height < window.innerHeight * 0.8 && CSS.supports("-webkit-touch-callout", "none")
          ? 94
          : 0;
      const room = bottom - anchor.getBoundingClientRect().bottom - 14 - toolbar;
      list.style.maxHeight = Math.max(48, Math.min(400, room)) + "px";
    }
    function reveal() {
      if (!anchor) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (viewport && viewport.scale !== 1) return;
        const top = viewport?.offsetTop ?? 0;
        const rect = anchor.getBoundingClientRect();
        if (
          !anchor.closest("dialog") &&
          (rect.top < top || rect.bottom + 145 > top + (viewport?.height ?? window.innerHeight))
        ) {
          anchor.scrollIntoView({ block: "start", inline: "nearest" });
        }
        fit();
      });
    }
    reveal();
    window.addEventListener("scroll", fit, true);
    window.addEventListener("resize", reveal);
    viewport?.addEventListener("resize", reveal);
    viewport?.addEventListener("scroll", fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", fit, true);
      window.removeEventListener("resize", reveal);
      viewport?.removeEventListener("resize", reveal);
      viewport?.removeEventListener("scroll", fit);
    };
  }, [ref, shown]);
}

"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { SPRING, prefersReducedMotion, rubber } from "@/lib/motion";
import { cn } from "@/lib/utils";

const EXIT_MS = 220; // keep in step with .stage[data-closing] in globals.css
const DISMISS_PX = 110;

export interface ModalHandle {
  /** Plays the exit, then calls `onClose`. */
  close: () => void;
}

// A centred window on large screens and a bottom sheet on phones, with the
// page behind it blurred out. Mounted means open. The native dialog element
// keeps focus inside, makes the page inert, and hands focus back on close.
// On phones the sheet can be pulled down to dismiss; pulled up, it stretches.
export const Modal = forwardRef<
  ModalHandle,
  {
    onClose: () => void;
    /** Id of the heading that names the window. */
    labelledBy: string;
    children: React.ReactNode;
    className?: string;
  }
>(function Modal({ onClose, labelledBy, children, className }, ref) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const drag = useRef<{ y: number; by: number } | null>(null);

  function close() {
    if (closing.current) return;
    closing.current = true;
    dialog.current?.setAttribute("data-closing", "");
    window.setTimeout(onClose, prefersReducedMotion() ? 0 : EXIT_MS);
  }
  useImperativeHandle(ref, () => ({ close }));

  // A layout effect, because its cleanup runs while the dialog is still in the
  // document, which is what lets close() return focus to the opener.
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      el.close();
    };
  }, []);

  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current || !panel.current) return;
    const by = e.clientY - drag.current.y;
    drag.current.by = by;
    panel.current.style.translate = `0 ${by > 0 ? by : rubber(by, 32)}px`;
  }
  function onPointerEnd() {
    const by = drag.current?.by ?? 0;
    drag.current = null;
    if (!panel.current) return;
    if (by > DISMISS_PX) {
      close();
      return;
    }
    panel.current.style.transition = `translate 0.45s ${SPRING}`;
    panel.current.style.translate = "";
  }

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // Closes this window only, not a panel underneath that also listens.
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      className="stage fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-end justify-center overflow-hidden bg-transparent p-0 text-foreground open:flex sm:items-center sm:p-6"
    >
      <div className="stage-backdrop absolute inset-0" onClick={close} aria-hidden />
      <div
        ref={panel}
        className={cn(
          // The padding below the fold covers the gap when the sheet stretches up.
          "stage-panel relative -mb-8 max-h-[calc(94dvh+2rem)] w-full overflow-y-auto overscroll-contain rounded-t-3xl border border-border bg-card pb-8 shadow-2xl sm:mb-0 sm:max-h-full sm:max-w-md sm:rounded-3xl sm:pb-0",
          className,
        )}
      >
        <div
          className="flex touch-none justify-center pb-1 pt-3 sm:hidden"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { y: e.clientY, by: 0 };
            if (panel.current) panel.current.style.transition = "none";
          }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          aria-hidden
        >
          <span className="h-1.5 w-11 rounded-full bg-muted-foreground/30" />
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
});

import {
  useEffect,
  useRef,
  type MouseEvent,
  type PropsWithChildren,
} from "react";
import { createPortal } from "react-dom";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

let backgroundLockCount = 0;
let originalBodyOverflow = "";
let originalBodyPaddingRight = "";
let originalRootInert = false;
const dialogStack: HTMLElement[] = [];

function lockBackground() {
  if (backgroundLockCount === 0) {
    const scrollbarGap = window.innerWidth - document.documentElement.clientWidth;
    const root = document.getElementById("root");

    originalBodyOverflow = document.body.style.overflow;
    originalBodyPaddingRight = document.body.style.paddingRight;
    originalRootInert = root?.inert ?? false;

    document.body.style.overflow = "hidden";
    if (scrollbarGap > 0) {
      const currentPadding = Number.parseFloat(getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPadding + scrollbarGap}px`;
    }
    if (root) root.inert = true;
  }
  backgroundLockCount += 1;
}

function unlockBackground() {
  backgroundLockCount = Math.max(0, backgroundLockCount - 1);
  if (backgroundLockCount > 0) return;

  const root = document.getElementById("root");
  document.body.style.overflow = originalBodyOverflow;
  document.body.style.paddingRight = originalBodyPaddingRight;
  if (root) root.inert = originalRootInert;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      element.getClientRects().length > 0 &&
      element.getAttribute("aria-hidden") !== "true" &&
      !element.closest("[inert]"),
  );
}

type Props = PropsWithChildren<{
  ariaLabel?: string;
  ariaLabelledby?: string;
  ariaDescribedby?: string;
  isClosing?: boolean;
  onClose: () => void;
  overlayClassName?: string;
  panelClassName?: string;
}>;

/**
 * Shared modal primitive with focus containment/restoration and page scroll locking.
 * Rendered in a portal so the application root can safely become inert while open.
 */
export function AccessibleDialog({
  ariaLabel,
  ariaLabelledby,
  ariaDescribedby,
  children,
  isClosing = false,
  onClose,
  overlayClassName = "",
  panelClassName = "",
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const isClosingRef = useRef(isClosing);

  useEffect(() => {
    onCloseRef.current = onClose;
    isClosingRef.current = isClosing;
  }, [isClosing, onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let lastFocusedInside: HTMLElement = dialog;

    // Move focus before making the application root inert. This also announces the
    // dialog without forcing a text input (and the mobile keyboard) to open.
    dialogStack.push(dialog);
    dialog.focus({ preventScroll: true });
    lockBackground();

    function handleKeyDown(event: KeyboardEvent) {
      if (dialogStack[dialogStack.length - 1] !== dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (!isClosingRef.current) onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;
      const focusableElements = getFocusableElements(dialog);
      if (focusableElements.length === 0) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey && (activeElement === first || activeElement === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeElement === last || !dialog.contains(activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (dialogStack[dialogStack.length - 1] !== dialog) return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || !dialog) return;
      if (dialog.contains(target)) {
        lastFocusedInside = target;
      } else {
        lastFocusedInside.focus({ preventScroll: true });
      }
    }

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("focusin", handleFocusIn, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      const stackIndex = dialogStack.lastIndexOf(dialog);
      if (stackIndex >= 0) dialogStack.splice(stackIndex, 1);
      unlockBackground();
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  function handleBackdropMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !isClosing) onClose();
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`accessible-dialog-overlay fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/40 backdrop-blur-sm ${
        isClosing ? "animate-overlay-out" : "animate-overlay"
      } ${overlayClassName}`}
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        aria-describedby={ariaDescribedby}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-modal="true"
        className={`accessible-dialog-panel relative min-h-0 overflow-y-auto overscroll-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 ${
          isClosing ? "animate-modal-out" : "animate-modal"
        } ${panelClassName}`}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

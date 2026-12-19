"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface MobileMenuLink {
  href: string;
  label: string;
  /** Small count shown beside the label (e.g. unread messages). Hidden when 0 or missing. */
  badge?: number;
}

// Full class names so Tailwind can see them
const HIDE_FROM = { md: "md:hidden", lg: "lg:hidden" } as const;

interface MobileMenuProps {
  /** Viewport width at which the desktop nav takes over and this menu hides. */
  breakpoint?: "md" | "lg";
  /** Same array the desktop nav renders, so both always match. */
  links: MobileMenuLink[];
  /** Accessible name for the menu button and dialog. */
  label: string;
  /** Heading shown at the top of the open menu. */
  title: string;
  /** Match nested routes (e.g. /admin/items/new highlights Items). */
  matchPrefix?: boolean;
  /** Extra content under the links. Receives close() so actions can dismiss the menu. */
  footer?: (close: () => void) => ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MobileMenu({ links, label, title, matchPrefix = false, footer, breakpoint = "md" }: MobileMenuProps) {
  const hideFrom = HIDE_FROM[breakpoint];
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    // Lock page scroll behind the menu
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      // Keep keyboard focus inside the open menu
      const items = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    const button = buttonRef.current;
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      // Return focus to the menu button however the menu was closed
      button?.focus();
    };
  }, [open, close]);

  const isActive = (href: string) =>
    matchPrefix ? pathname === href || pathname.startsWith(`${href}/`) : pathname === href;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`${hideFrom} inline-flex items-center justify-center w-11 h-11 -mr-2 rounded text-text hover:text-leather-light transition-colors`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Portal: a sticky header with backdrop-blur would otherwise trap fixed children */}
      {open &&
        createPortal(
          <div className={`${hideFrom} fixed inset-0 z-[70]`}>
            <div
              className="absolute inset-0 bg-bg/80 backdrop-blur-sm motion-safe:animate-[menu-fade_150ms_ease-out]"
              onClick={close}
              aria-hidden="true"
            />
            <div
              ref={panelRef}
              id={panelId}
              role="dialog"
              aria-modal="true"
              aria-label={label}
              className="absolute inset-x-0 top-0 max-h-dvh overflow-y-auto overscroll-contain bg-surface border-b border-border shadow-2xl motion-safe:animate-[menu-drop_180ms_ease-out]"
            >
              <div className="flex items-center justify-between px-4 h-16 border-b border-border">
                <span className="font-display text-base font-semibold text-text">{title}</span>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  aria-label="Close menu"
                  className="inline-flex items-center justify-center w-11 h-11 -mr-2 rounded text-text-muted hover:text-text transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <nav aria-label={label} className="flex flex-col px-2 py-2">
                {links.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center min-h-11 px-3 rounded-lg text-base font-body transition-colors ${
                        active
                          ? "bg-leather/15 text-leather-light"
                          : "text-text-muted hover:text-text hover:bg-surface-raised"
                      }`}
                    >
                      {link.label}
                      {link.badge ? (
                        <span
                          className="ml-2 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-leather text-bg text-xs font-semibold"
                          aria-label={`${link.badge} unread`}
                        >
                          {link.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>

              {footer && <div className="flex flex-col gap-2 px-2 py-3 border-t border-border">{footer(close)}</div>}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileMenu } from "@/components/ui/MobileMenu";
import { Button } from "@/components/ui/Button";
import { useOrderModal } from "@/store/useOrderModal";

const navLinks = [
  { href: "/gallery", label: "Gallery" },
  { href: "/shop", label: "Shop" },
  { href: "/order", label: "Custom Order" },
  { href: "/contact", label: "Contact" },
];

export function Nav() {
  const pathname = usePathname();
  const open = useOrderModal((s) => s.open);
  const phone = process.env.NEXT_PUBLIC_PHONE;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <header
      className={`
        sticky top-0 z-40 w-full transition-all duration-300
        ${scrolled ? "bg-bg/90 backdrop-blur-md border-b border-border" : "bg-transparent"}
      `}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link
          href="/"
          className="font-display text-lg font-semibold text-text whitespace-nowrap shrink-0 hover:text-leather-light transition-colors"
        >
          Barlow Custom Engravings
        </Link>

        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-body transition-colors ${
                pathname === link.href
                  ? "text-leather-light"
                  : "text-text-muted hover:text-text"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop right */}
        <div className="hidden lg:flex items-center gap-4">
          <a
            href={`tel:${process.env.NEXT_PUBLIC_PHONE}`}
            className="text-sm font-body text-text-muted hover:text-text transition-colors"
          >
            {process.env.NEXT_PUBLIC_PHONE}
          </a>
          <Button
            size="sm"
            onClick={() => open()}
            className="shrink-0"
          >
            Custom Order
          </Button>
        </div>

        {/* Mobile menu */}
        <MobileMenu
          breakpoint="lg"
          links={navLinks}
          label="Site menu"
          title="Barlow Custom Engravings"
          footer={(close) => (
            <>
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="flex items-center min-h-11 px-3 rounded-lg text-base font-body text-text-muted hover:text-text hover:bg-surface-raised transition-colors"
                >
                  {phone}
                </a>
              )}
              <Button
                size="lg"
                className="w-full min-h-11"
                onClick={() => {
                  close();
                  open();
                }}
              >
                Custom Order
              </Button>
            </>
          )}
        />
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { MobileMenu } from "@/components/ui/MobileMenu";

// One list drives both the desktop sidebar and the mobile menu. Add new admin pages here.
export const adminNavItems = [
  { href: "/admin/dashboard", label: "Orders", icon: "inbox" },
  { href: "/admin/items", label: "Items", icon: "grid" },
  { href: "/admin/offerings", label: "Offerings", icon: "tag" },
  { href: "/admin/tags", label: "Tags", icon: "hash" },
  { href: "/admin/messages", label: "Messages", icon: "mail" },
];

function Icon({ name }: { name: string }) {
  const icons: Record<string, React.ReactNode> = {
    inbox: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />,
    grid: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />,
    tag: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />,
    mail: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />,
    hash: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />,
  };
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      {icons[name]}
    </svg>
  );
}

/** `badges` maps an admin href to a count, e.g. { "/admin/messages": 3 }. */
export function AdminSidebar({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const mobileLinks = adminNavItems.map((item) => ({ href: item.href, label: item.label, badge: badges[item.href] }));

  return (
    <>
    {/* Mobile top bar (below md) */}
    <header className="md:hidden sticky top-0 z-40 flex items-center justify-between h-14 px-4 border-b border-border bg-surface">
      <Link href="/" className="font-display text-sm font-semibold text-text leading-tight">
        Barlow Custom <span className="text-text-faint font-body font-normal text-xs ml-1">Admin</span>
      </Link>
      <MobileMenu
        links={mobileLinks}
        label="Admin menu"
        title="Admin"
        matchPrefix
        footer={(close) => (
          <button
            type="button"
            onClick={() => {
              close();
              signOut({ callbackUrl: "/admin/login" });
            }}
            className="flex items-center min-h-11 px-3 rounded-lg text-base font-body text-text-muted hover:text-text hover:bg-surface-raised transition-colors w-full text-left"
          >
            Sign out
          </button>
        )}
      />
    </header>

    <aside className="hidden md:flex flex-col w-52 shrink-0 border-r border-border bg-surface min-h-screen sticky top-0">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-border">
        <Link href="/" className="font-display text-sm font-semibold text-text leading-tight">
          Barlow Custom
        </Link>
        <p className="text-xs text-text-faint font-body mt-0.5">Admin</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 flex flex-col gap-0.5 px-2">
        {adminNavItems.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-body transition-colors ${
                active
                  ? "bg-leather/15 text-leather-light"
                  : "text-text-muted hover:text-text hover:bg-surface-raised"
              }`}
            >
              <Icon name={item.icon} />
              {item.label}
              {badges[item.href] ? (
                <span
                  className="ml-auto inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-leather text-bg text-xs font-semibold"
                  aria-label={`${badges[item.href]} unread`}
                >
                  {badges[item.href]}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Sign out */}
      <div className="px-2 py-4 border-t border-border">
        <button
          onClick={() => signOut({ callbackUrl: "/admin/login" })}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-body text-text-muted hover:text-text hover:bg-surface-raised transition-colors w-full"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Sign out
        </button>
      </div>
    </aside>
    </>
  );
}

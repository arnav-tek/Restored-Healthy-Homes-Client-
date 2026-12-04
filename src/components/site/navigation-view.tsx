"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Menu, X } from "lucide-react";
const links = [
  { href: "/directory", label: "Find Specialists" },
  { href: "/questions", label: "Ask a Specialist" },
  { href: "/consultations", label: "Consultations" },
  { href: "/education", label: "Certifications" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About Us" },
];
const subscribe = () => () => {};
// Keep this in sync with the compact-header media query in globals.css.
const desktopNavigation = "(min-width: 1120px)";

export function NavigationView({ account }: { account: React.ReactNode }) {
  const route = usePathname();
  // Rewrites have a different server pathname; expose active state after hydration.
  const pathname =
    useSyncExternalStore(
      subscribe,
      () => route,
      () => "",
    ) ?? "";
  const navigation = useRef<HTMLDivElement>(null);
  const disclosure = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);
  const linksPanel = useRef<HTMLElement>(null);
  const close = () => disclosure.current?.removeAttribute("open");

  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !navigation.current?.contains(event.target)
      ) {
        disclosure.current?.removeAttribute("open");
      }
    }
    const desktop = window.matchMedia(desktopNavigation);
    function resetForLayout(event: MediaQueryListEvent) {
      disclosure.current?.removeAttribute("open");
      if (
        !event.matches &&
        linksPanel.current?.contains(document.activeElement)
      ) {
        toggle.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    desktop.addEventListener("change", resetForLayout);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      desktop.removeEventListener("change", resetForLayout);
    };
  }, []);

  return (
    <div
      className="navigation"
      ref={navigation}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && disclosure.current?.open) {
          event.preventDefault();
          close();
          toggle.current?.focus();
        }
      }}
    >
      {/* The browser owns the open attribute, including before hydration. */}
      <details
        ref={disclosure}
        className="mobile-navigation-toggle"
        suppressHydrationWarning
      >
        <summary
          ref={toggle}
          className="menu-toggle"
          aria-label="Navigation menu"
          aria-controls="primary-navigation"
        >
          <Menu className="menu-toggle-open" aria-hidden="true" />
          <X className="menu-toggle-close" aria-hidden="true" />
          <span aria-hidden="true">Menu</span>
        </summary>
      </details>
      <nav
        ref={linksPanel}
        onClick={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("a, button")
          ) {
            close();
          }
        }}
        id="primary-navigation"
        aria-label="Main navigation"
        className="nav-links"
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={
              pathname === link.href ||
              (link.href === "/questions" && pathname.startsWith("/questions/"))
                ? "page"
                : undefined
            }
          >
            {link.label}
          </Link>
        ))}
        <div className="nav-account">
          {account}
          <Link className="nav-cta" href="/list-your-business">
            List Your Business
          </Link>
        </div>
      </nav>
    </div>
  );
}

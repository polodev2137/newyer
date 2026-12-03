"use client";

import { BarChart3Icon, CalendarCheckIcon, LayoutGridIcon, SettingsIcon, UtensilsCrossedIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Rezerwacje", icon: CalendarCheckIcon },
  { href: "/map", label: "Mapa sali", icon: LayoutGridIcon },
  { href: "/summary", label: "Podsumowanie", icon: BarChart3Icon },
  { href: "/sets", label: "Zestawy", icon: UtensilsCrossedIcon },
  { href: "/settings", label: "Ustawienia", icon: SettingsIcon },
];

const active = (path: string, href: string) => (href === "/" ? path === "/" || path.startsWith("/reservations") : path.startsWith(href));

export function TopNav() {
  const path = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex">
      {links.map((l) => (
        <Link key={l.href} href={l.href}
          className={cn("rounded-md px-3 py-1.5 text-sm transition-colors hover:text-foreground", active(path, l.href) ? "bg-muted font-medium text-foreground" : "text-muted-foreground")}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 print:hidden border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href}
          className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", active(path, href) ? "font-medium text-foreground" : "text-muted-foreground")}>
          <Icon className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

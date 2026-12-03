import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import { logout } from "@/lib/actions";
import { EVENT_NAME } from "@/lib/config";

const links = [
  { href: "/", label: "Rezerwacje" },
  { href: "/map", label: "Mapa sali" },
  { href: "/summary", label: "Podsumowanie" },
  { href: "/sets", label: "Zestawy" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
          <span className="font-semibold">🥂 {EVENT_NAME}</span>
          <nav className="flex flex-1 flex-wrap gap-1 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-md px-3 py-1.5 hover:bg-stone-100">
                {l.label}
              </Link>
            ))}
          </nav>
          <form action={logout}>
            <button className="text-sm text-stone-500 hover:text-stone-900">Wyloguj</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <AutoRefresh />
    </div>
  );
}

import { LogOutIcon } from "lucide-react";
import AutoRefresh from "@/components/AutoRefresh";
import { BottomNav, TopNav } from "@/components/Nav";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/actions";
import { EVENT_NAME } from "@/lib/config";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen pb-20 md:pb-0 print:pb-0">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <span className="flex items-center gap-2 text-sm font-semibold tracking-tight"><span className="size-2.5 rounded-full bg-primary" />{EVENT_NAME}</span>
          <TopNav />
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <form action={logout}>
              <Button variant="ghost" size="icon" aria-label="Wyloguj"><LogOutIcon className="size-4" /></Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 print:max-w-none print:p-0">{children}</main>
      <BottomNav />
      <AutoRefresh />
    </div>
  );
}

import { ThemeToggle } from "@/components/ui/theme";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/shell/logo";
import { site } from "@/lib/site";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="arena-backdrop flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-ink-700/70 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/"><Logo /></Link>
          <nav aria-label="Site" className="flex items-center gap-1 sm:gap-2">
            <Link href="/rules" className="rounded-lg px-3 py-2 text-sm font-medium text-mist-300 hover:bg-ink-800 hover:text-mist-50">Rules</Link>
            <ThemeToggle />
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-mist-300 hover:bg-ink-800 hover:text-mist-50">Sign in</Link>
            <ButtonLink href="/register" size="sm">Sign up</ButtonLink>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-ink-700/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-mist-500 sm:px-6">
          <p className="max-w-3xl">{site.disclaimer}</p>
          <p>{site.name}</p>
        </div>
      </footer>
    </div>
  );
}

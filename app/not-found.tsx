import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/shell/logo";

export default function NotFound() {
  return (
    <main className="arena-backdrop flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="mt-10 font-display text-6xl font-bold text-brand-300">404</p>
      <h1 className="mt-3 text-2xl font-bold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-mist-400">The page you are looking for does not exist or has moved.</p>
      <ButtonLink href="/" className="mt-8">Back to home</ButtonLink>
    </main>
  );
}

/** Small pieces shared by the sign-in pages and their client-side forms (no server-only code here). */
export const authLink = "font-semibold text-brand-300 hover:text-brand-200";
export const FormSkeleton = ({ rows = 3 }: { rows?: number }) => <div className="space-y-5">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-ink-700/70" />)}</div>;

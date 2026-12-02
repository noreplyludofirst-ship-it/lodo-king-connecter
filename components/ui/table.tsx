import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Scrolls sideways on small screens instead of breaking the page layout. */
export function Table({ className, children, minWidth = "40rem", ...props }: HTMLAttributes<HTMLTableElement> & { minWidth?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-left text-sm", className)} style={{ minWidth }} {...props}>{children}</table>
    </div>
  );
}
export const THead = ({ children }: { children: ReactNode }) => <thead className="border-b border-ink-700 bg-ink-800/60 text-xs uppercase tracking-wide text-mist-400">{children}</thead>;
export const TBody = ({ children }: { children: ReactNode }) => <tbody className="divide-y divide-ink-700/70">{children}</tbody>;
export const Tr = ({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) => <tr className={cn("transition-colors hover:bg-ink-800/50", className)} {...props} />;
export const Th = ({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) => <th scope="col" className={cn("px-5 py-3 font-semibold", className)} {...props} />;
export const Td = ({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) => <td className={cn("px-5 py-3.5 text-mist-200", className)} {...props} />;

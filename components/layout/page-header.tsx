import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PageHeaderProps {
  /** Small line above the title (detail pages: e.g. the ticket number). */
  eyebrow?: ReactNode;
  title: ReactNode;
  /** One line under the title (detail pages: e.g. the department or the dates). */
  description?: ReactNode;
  /** Controls on the right. */
  actions?: ReactNode;
  className?: string;
}

/**
 * List pages pass only a title (and actions): one compact line, the page name on the left and the buttons on the
 * right. Detail pages pass an eyebrow or a description, which sit around the title.
 */
export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
  if (!eyebrow && !description) {
    return (
      <div className={cn("flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2", className)}>
        <h1 className="min-w-0 text-lg font-extrabold tracking-[-0.01em] md:text-xl">{title}</h1>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-3 md:flex-row md:items-center md:justify-between", className)}>
      <div className="flex min-w-0 flex-col gap-0.5">
        {eyebrow ? <span className="text-[11px] font-bold tracking-[0.12em] text-text-muted uppercase">{eyebrow}</span> : null}
        <h1 className="text-lg font-extrabold tracking-[-0.01em] md:text-xl">{title}</h1>
        {description ? <p className="text-[13px] text-text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 md:shrink-0">{actions}</div> : null}
    </div>
  );
}

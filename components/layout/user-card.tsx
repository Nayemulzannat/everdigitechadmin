import { Avatar } from "@/components/ui";
import { cn } from "@/lib/cn";

export interface CurrentUser {
  name: string;
  email: string;
  /** Role name, e.g. "Super Admin". */
  role: string;
}

/**
 * Signed-in staff member (avatar, name, role). Built from spans so it can sit inside a button.
 * `collapsed` shows only the avatar in the icon rail.
 */
export function UserCard({ user, collapsed = false, className }: { user: CurrentUser; collapsed?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "flex min-w-0 shrink-0 items-center gap-2.5 rounded-control border border-user-card-border bg-primary-hover-soft p-3 text-left",
        collapsed && "justify-center p-1",
        className,
      )}
    >
      <Avatar name={user.name} size={36} />
      <span className={cn("flex min-w-0 flex-col", collapsed && "sr-only")}>
        <span className="truncate text-[13px] font-bold text-text">{user.name}</span>
        <span className="truncate text-xs text-text-muted">{user.role}</span>
      </span>
    </span>
  );
}


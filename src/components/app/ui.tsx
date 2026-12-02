// Small building blocks shared by every page, composed from Untitled UI components and tokens.
import type { FC, ReactNode } from "react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Badge } from "@/components/base/badges/badges";
import { type Person, type Project, personById, projectById } from "@/data/mock";
import { cx } from "@/utils/cx";

export const Card = ({ title, action, children, className, padded = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) => (
    <section className={cx("rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset", padded && "p-5", className)}>
        {(title || action) && (
            <header className={cx("mb-4 flex items-center gap-3", !padded && "px-5 pt-5")}>
                {typeof title === "string" ? <h2 className="text-md font-semibold text-primary">{title}</h2> : title}
                <div className="ml-auto flex items-center gap-2">{action}</div>
            </header>
        )}
        {children}
    </section>
);

export const PageHeader = ({ title, subtitle, actions, badge }: { title: string; subtitle?: ReactNode; actions?: ReactNode; badge?: ReactNode }) => (
    <div className="mb-8 flex flex-wrap items-end gap-4">
        <div className="min-w-0">
            <div className="flex items-center gap-2">
                <h1 className="text-display-xs font-semibold text-primary">{title}</h1>
                {badge}
            </div>
            {subtitle && <p className="mt-1 text-md text-tertiary">{subtitle}</p>}
        </div>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
);

export const StatCard = ({ label, value, hint, tone = "default", icon: Icon, onClick }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "error" | "success" | "brand"; icon?: FC<{ className?: string }>; onClick?: () => void }) => (
    <button
        type="button"
        onClick={onClick}
        className={cx("flex flex-col gap-2 rounded-xl bg-primary p-5 text-left shadow-xs ring-1 ring-secondary ring-inset", onClick && "cursor-pointer hover:bg-primary_hover")}
    >
        <div className="flex items-center gap-2 text-sm font-medium text-tertiary">
            {Icon && <Icon className="size-4 text-fg-quaternary" />}
            {label}
        </div>
        <div className={cx("text-display-sm font-semibold", tone === "error" ? "text-error-primary" : tone === "success" ? "text-success-primary" : tone === "brand" ? "text-brand-secondary" : "text-primary")}>{value}</div>
        {hint && <div className="text-sm text-tertiary">{hint}</div>}
    </button>
);

export const ProjectDot = ({ project, size = 10 }: { project?: Project; size?: number }) => (
    <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: project?.color ?? "#98A2B3" }} />
);

export const ProjectTag = ({ id, label }: { id: string; label?: string }) => {
    const p = projectById(id);
    if (!p) return null;
    return (
        <span className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium" style={{ background: p.tint, color: p.ink }}>
            <ProjectDot project={p} size={6} />
            {label ?? p.name}
        </span>
    );
};

export const PersonAvatar = ({ id, person, size = "sm" }: { id?: string; person?: Person; size?: "xs" | "sm" | "md" | "lg" }) => {
    const p = person ?? personById(id);
    return <Avatar size={size} initials={p?.initials ?? "?"} alt={p?.name} />;
};

export const PersonLine = ({ id, sub }: { id: string; sub?: ReactNode }) => {
    const p = personById(id);
    return (
        <div className="flex min-w-0 items-center gap-3">
            <PersonAvatar id={id} />
            <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-primary">{p?.name}</p>
                {sub !== undefined ? <p className="truncate text-sm text-tertiary">{sub}</p> : <p className="truncate text-sm text-tertiary">{p?.jobTitle}</p>}
            </div>
        </div>
    );
};

export const AvatarStack = ({ ids, max = 4 }: { ids: string[]; max?: number }) => (
    <div className="flex -space-x-1.5">
        {ids.slice(0, max).map((id) => (
            <div key={id} className="rounded-full ring-2 ring-bg-primary">
                <PersonAvatar id={id} size="xs" />
            </div>
        ))}
        {ids.length > max && <span className="ml-2 self-center text-xs text-tertiary">+{ids.length - max}</span>}
    </div>
);

export const StatusBadge = ({ status }: { status: string }) => {
    const color =
        status === "Done" || status === "Approved" || status === "Paid" || status === "Confirmed" || status === "Finished" || status === "On track" || status === "Active"
            ? "success"
            : status === "Late" || status === "Off track" || status === "Declined"
              ? "error"
              : status === "In review" || status === "Waiting" || status === "Sent" || status === "To confirm" || status === "Responsible sign-off"
                ? "warning"
                : status === "In progress" || status === "Locked"
                  ? "brand"
                  : "gray";
    return (
        <Badge type="pill-color" size="sm" color={color}>
            {status}
        </Badge>
    );
};

export const Segmented = <T extends string>({ value, options, onChange, size = "md" }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; size?: "sm" | "md" }) => (
    <div className="inline-flex rounded-lg bg-secondary_alt p-1 ring-1 ring-secondary ring-inset">
        {options.map((o) => (
            <button
                key={o.id}
                type="button"
                onClick={() => onChange(o.id)}
                className={cx(
                    "rounded-md font-semibold whitespace-nowrap transition",
                    size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
                    value === o.id ? "bg-primary text-secondary shadow-xs ring-1 ring-secondary" : "text-quaternary hover:text-secondary",
                )}
            >
                {o.label}
            </button>
        ))}
    </div>
);

export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-lg bg-secondary px-4 py-6 text-center text-sm text-tertiary">{children}</p>;

export const AdminMark = () => (
    <Badge type="pill-color" size="sm" color="brand">
        Admin
    </Badge>
);

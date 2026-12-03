// First-run layout (Untitled UI "progress steps" pattern): a plain white page,
// logo top left, the steps as a horizontal tracker at the top, one question centred below.
import type { ReactNode } from "react";
import { Check } from "@untitledui/icons";
import { UntitledLogoMinimal } from "@/components/foundations/logo/untitledui-logo-minimal";
import { cx } from "@/utils/cx";

export const Logo = ({ light }: { light?: boolean }) => (
    <div className="flex items-center gap-2.5">
        <UntitledLogoMinimal className="size-8" />
        <span className={cx("text-lg font-semibold", light ? "text-white" : "text-primary")}>SmartAvatar</span>
    </div>
);

/** A selectable card with an obvious on/off state: brand border, tinted fill and a filled check when chosen. */
export const ChoiceCard = ({ selected, onClick, title, sub, radio }: { selected: boolean; onClick: () => void; title: string; sub?: string; radio?: boolean }) => (
    <button
        type="button"
        role={radio ? "radio" : "checkbox"}
        aria-checked={selected}
        onClick={onClick}
        className={cx(
            "flex w-full items-start gap-3 rounded-xl px-4 py-3 text-left ring-inset transition",
            selected ? "bg-brand-primary ring-2 ring-brand-solid" : "bg-primary ring-1 ring-primary hover:bg-primary_hover",
        )}
    >
        <span className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center ring-1 ring-inset", radio ? "rounded-full" : "rounded-md", selected ? "bg-brand-solid ring-transparent" : "bg-primary ring-primary")}>
            {selected && (radio ? <span className="size-2 rounded-full bg-white" /> : <Check className="size-3.5 text-white" strokeWidth={3} />)}
        </span>
        <span className="min-w-0">
            <span className={cx("block text-sm font-semibold", selected ? "text-brand-secondary" : "text-secondary")}>{title}</span>
            {sub && <span className={cx("block text-sm", selected ? "text-brand-tertiary" : "text-tertiary")}>{sub}</span>}
        </span>
    </button>
);

export const AuthLayout = ({ children, steps, current }: { children: ReactNode; steps?: { title: string; sub: string }[]; current?: number; aside?: ReactNode }) => (
    <div className="flex min-h-dvh flex-col bg-primary">
        <header className="flex items-center justify-between border-b border-secondary px-8 py-4">
            <Logo />
            <p className="text-sm text-tertiary">Need help? Info@SmartAvatar.nl</p>
        </header>

        {steps && (
            <nav aria-label="Setup steps" className="border-b border-secondary bg-secondary_subtle px-8 py-5">
                <ol className="mx-auto flex max-w-4xl items-start">
                    {steps.map((s, i) => {
                        const done = i < (current ?? 0);
                        const active = i === current;
                        return (
                            <li key={s.title} className="flex flex-1 flex-col items-center text-center">
                                <div className="flex w-full items-center">
                                    <span className={cx("h-0.5 flex-1", i === 0 ? "bg-transparent" : done || active ? "bg-brand-solid" : "bg-border-secondary")} />
                                    <span
                                        aria-current={active ? "step" : undefined}
                                        className={cx(
                                            "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                                            done ? "bg-brand-solid text-white" : active ? "bg-primary text-brand-secondary ring-2 ring-brand-solid ring-offset-2" : "bg-primary text-quaternary ring-1 ring-primary",
                                        )}
                                    >
                                        {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                                    </span>
                                    <span className={cx("h-0.5 flex-1", i === steps.length - 1 ? "bg-transparent" : done ? "bg-brand-solid" : "bg-border-secondary")} />
                                </div>
                                <p className={cx("mt-2 text-sm font-semibold", active ? "text-brand-secondary" : done ? "text-secondary" : "text-quaternary")}>{s.title}</p>
                                <p className="hidden text-xs text-tertiary md:block">{s.sub}</p>
                            </li>
                        );
                    })}
                </ol>
            </nav>
        )}

        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-6 py-12">{children}</main>
    </div>
);

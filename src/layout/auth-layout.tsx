// Split layout for sign-in and first-run screens (Untitled UI auth pattern):
// a calm brand panel on the left with the steps, the one question on the right.
import type { ReactNode } from "react";
import { Check } from "@untitledui/icons";
import { cx } from "@/utils/cx";

export const Logo = ({ light }: { light?: boolean }) => (
    <div className="flex items-center gap-2.5">
        <div className={cx("flex size-9 items-center justify-center rounded-lg text-sm font-bold", light ? "bg-white text-brand-secondary" : "bg-brand-solid text-white")}>SA</div>
        <span className={cx("text-lg font-semibold", light ? "text-white" : "text-primary")}>SmartAvatar</span>
    </div>
);

export const AuthLayout = ({ children, steps, current, aside }: { children: ReactNode; steps?: { title: string; sub: string }[]; current?: number; aside?: ReactNode }) => (
    <div className="flex min-h-dvh bg-primary">
        <aside className="relative hidden w-[440px] shrink-0 flex-col justify-between overflow-hidden bg-brand-section p-10 lg:flex">
            <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-white/5" />
            <div className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-white/5" />
            <Logo light />
            {steps ? (
                <ol className="relative flex flex-col gap-0">
                    {steps.map((s, i) => {
                        const done = i < (current ?? 0);
                        const active = i === current;
                        return (
                            <li key={s.title} className="flex gap-4">
                                <div className="flex flex-col items-center">
                                    <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold", done ? "bg-white text-brand-secondary" : active ? "bg-white/20 text-white ring-2 ring-white" : "bg-white/10 text-white/60")}>
                                        {done ? <Check className="size-4" /> : i + 1}
                                    </span>
                                    {i < steps.length - 1 && <span className={cx("my-1 w-0.5 flex-1 rounded-full", done ? "bg-white/70" : "bg-white/15")} style={{ minHeight: 28 }} />}
                                </div>
                                <div className="pb-6">
                                    <p className={cx("text-md font-semibold", active || done ? "text-white" : "text-white/60")}>{s.title}</p>
                                    <p className={cx("text-sm", active ? "text-white/80" : "text-white/50")}>{s.sub}</p>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            ) : (
                aside
            )}
            <p className="relative text-sm text-white/60">© SmartAvatar · Info@SmartAvatar.nl</p>
        </aside>
        <main className="flex flex-1 flex-col">
            <div className="flex items-center px-8 py-6 lg:hidden">
                <Logo />
            </div>
            <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-6 py-12">{children}</div>
        </main>
    </div>
);

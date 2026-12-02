// Sign-in, following the Untitled UI "Log in" split screen: form on the left, a framed preview of the
// product on the right. PRD ACC-1 / SRS FR-001: company Microsoft account only, so there is no email,
// password, Google button or sign-up link.
import { useState } from "react";
import { BarChart10, Calendar, CheckSquare, ClockStopwatch, Folder, HelpCircle, Home02, Inbox01, SearchLg, Settings01, Umbrella03 } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { type Role } from "@/data/mock";
import { useStore } from "@/store/app-store";

const MicrosoftLogo = () => (
    <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true">
        <rect x="1" y="1" width="9" height="9" fill="#F25022" />
        <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
        <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
        <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
);

const Mark = ({ size = 32 }: { size?: number }) => (
    <span className="flex items-center justify-center rounded-lg bg-primary shadow-xs ring-1 ring-secondary ring-inset" style={{ width: size, height: size }}>
        <span className="rounded-full bg-gradient-to-b from-[#53B1FD] to-[#155EEF]" style={{ width: size * 0.45, height: size * 0.45 }} />
    </span>
);

/** Static, non-interactive picture of the Workspace for the right-hand panel. */
const AppPreview = () => (
    <div className="pointer-events-none flex h-[640px] w-[860px] overflow-hidden rounded-l-2xl bg-primary shadow-2xl ring-4 ring-[#E9EAEB] select-none" aria-hidden>
        <div className="flex w-60 shrink-0 flex-col border-r border-secondary p-4">
            <div className="flex items-center gap-2"><Mark size={26} /><span className="text-md font-semibold text-primary">SmartAvatar</span></div>
            <div className="mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-placeholder ring-1 ring-primary ring-inset"><SearchLg className="size-4" />Search<span className="ml-auto text-xs">⌘K</span></div>
            <div className="mt-4 flex flex-col gap-0.5 text-sm font-semibold text-secondary">
                {[[Home02, "Today", true], [Inbox01, "Inbox"], [CheckSquare, "Tasks", false, "8"], [Calendar, "Calendar"], [ClockStopwatch, "Time"], [Umbrella03, "Leave and expenses"], [Folder, "Projects"], [BarChart10, "Dashboard"]].map(([Icon, l, on, b]) => {
                    const I = Icon as typeof Home02;
                    return (
                        <div key={l as string} className={`flex items-center gap-2.5 rounded-md px-3 py-2 ${on ? "bg-secondary text-primary" : ""}`}>
                            <I className="size-4 text-fg-quaternary" />{l as string}
                            {b && <span className="ml-auto rounded-full px-1.5 text-xs ring-1 ring-secondary">{b as string}</span>}
                        </div>
                    );
                })}
            </div>
            <div className="mt-auto flex flex-col gap-0.5 text-sm font-semibold text-secondary">
                <div className="flex items-center gap-2.5 px-3 py-2"><Settings01 className="size-4 text-fg-quaternary" />Settings</div>
                <div className="flex items-center gap-2.5 px-3 py-2"><HelpCircle className="size-4 text-fg-quaternary" />Support</div>
                <div className="mt-2 flex items-center gap-2.5 rounded-xl p-2.5 ring-1 ring-secondary">
                    <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold">JO</span>
                    <div className="text-xs"><p className="font-semibold text-primary">Jose</p><p className="font-normal text-tertiary">Head of projects</p></div>
                </div>
            </div>
        </div>
        <div className="flex-1 p-6">
            <p className="text-xl font-semibold text-primary">Welcome, Jose</p>
            <div className="mt-5 grid grid-cols-2 gap-4">
                {[["Late", "0", "Nothing late"], ["Decisions", "3", "Leave, hours, expenses"]].map(([l, v, h]) => (
                    <div key={l} className="rounded-xl p-4 ring-1 ring-secondary">
                        <p className="text-sm text-tertiary">{l}</p><p className="mt-1 text-display-xs font-semibold text-primary">{v}</p><p className="text-xs text-tertiary">{h}</p>
                    </div>
                ))}
            </div>
            <div className="mt-5 rounded-xl bg-brand-section p-4 text-white">
                <p className="text-xs font-semibold text-white/70 uppercase">Now</p>
                <p className="mt-1 text-lg font-semibold">D2.1 Market analysis report</p>
                <p className="text-xs text-white/75">VITEIA · due 07-12-2026</p>
            </div>
            <p className="mt-6 text-sm font-semibold text-primary">This week</p>
            <div className="mt-3 flex items-end gap-5 px-2">
                {[80, 95, 60, 100, 40].map((h, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                        <div className="flex h-24 w-full items-end"><div className="w-full rounded-md bg-brand-solid/85" style={{ height: `${h}%` }} /></div>
                        <span className="text-xs text-tertiary">{["Mon", "Tue", "Wed", "Thu", "Fri"][i]}</span>
                    </div>
                ))}
            </div>
            <p className="mt-6 text-sm font-semibold text-primary">Next</p>
            {[["Homepage design sign-off", "Website relaunch", "#F79009"], ["Kick-off meeting minutes", "IDEAL", "#12B76A"], ["Recruit two pilot schools", "VITEIA pilot Netherlands", "#53B1FD"]].map(([t, p, c]) => (
                <div key={t} className="mt-2 flex items-center gap-3 border-b border-secondary pb-2">
                    <span className="h-6 w-1 rounded-full" style={{ background: c }} />
                    <div className="text-xs"><p className="font-semibold text-primary">{t}</p><p className="text-tertiary">{p}</p></div>
                </div>
            ))}
        </div>
    </div>
);

export const LoginPage = () => {
    const { signIn } = useStore();
    const nav = useNavigate();
    const [loading, setLoading] = useState<Role | null>(null);
    const go = (role: Role) => {
        setLoading(role);
        setTimeout(() => {
            signIn(role);
            nav("/");
        }, 600);
    };

    return (
        <div className="grid min-h-dvh bg-primary lg:grid-cols-2">
            <div className="relative flex flex-col px-6 py-10 sm:px-12">
                <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center">
                    <div className="flex items-center gap-3">
                        <Mark size={36} />
                        <span className="text-xl font-semibold text-primary">SmartAvatar</span>
                    </div>

                    <h1 className="mt-20 text-display-md font-semibold text-primary">Log in</h1>
                    <p className="mt-3 text-md text-tertiary">Welcome back! Use your SmartAvatar Microsoft account.</p>

                    <Button size="lg" color="primary" className="mt-8 w-full" iconLeading={<MicrosoftLogo />} isLoading={loading === "member"} showTextWhileLoading onClick={() => go("member")}>
                        Sign in with Microsoft
                    </Button>
                    <p className="mt-4 text-sm text-tertiary">Two-step sign-in is handled by Microsoft Authenticator.</p>

                    <p className="mt-8 text-center text-sm text-tertiary">
                        No access yet? <a className="font-semibold text-brand-secondary hover:underline" href="mailto:Info@SmartAvatar.nl">Contact Info@SmartAvatar.nl</a>
                    </p>

                    <div className="mt-12 rounded-xl bg-secondary p-4">
                        <p className="text-xs font-semibold text-quaternary uppercase">Prototype only</p>
                        <p className="mt-1 text-sm text-tertiary">Try the app as:</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" color="secondary" isLoading={loading === "admin"} onClick={() => go("admin")}>Admin</Button>
                            <Button size="sm" color="secondary" isLoading={loading === "pm"} onClick={() => go("pm")}>Project manager</Button>
                            <Button size="sm" color="secondary" onClick={() => go("member")}>Employee</Button>
                        </div>
                    </div>
                </div>
                <p className="text-sm text-tertiary">© SmartAvatar 2026</p>
            </div>

            <div className="relative hidden items-center justify-start overflow-hidden bg-secondary pl-20 lg:flex">
                {/* soft diagonal dashes, like the reference */}
                <div
                    className="absolute inset-0 opacity-60"
                    style={{
                        backgroundImage: "repeating-linear-gradient(115deg, transparent 0 22px, var(--color-border-secondary) 22px 23px, transparent 23px 46px)",
                        maskImage: "radial-gradient(ellipse at 80% 50%, black 30%, transparent 75%)",
                        WebkitMaskImage: "radial-gradient(ellipse at 80% 50%, black 30%, transparent 75%)",
                    }}
                />
                <div className="relative shrink-0">
                    <AppPreview />
                </div>
            </div>
        </div>
    );
};

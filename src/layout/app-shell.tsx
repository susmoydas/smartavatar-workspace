// App frame, following SRS 5.1:
//   Me: Today, Inbox, Tasks, Calendar, Time, Leave and expenses
//   Projects: each visible project, New project (admin cue), Files
//   Company: Dashboard (admin cue, leads only), Activity, People and roles, Settings
// Top bar: Search (Ctrl K), Ask, Inbox, Log hours (always visible), + New. Shortcuts per SRS 5.3.
import { type FC, type ReactNode, useEffect, useState } from "react";
import {
    Activity,
    BarChart10,
    Calendar,
    CheckSquare,
    ClockStopwatch,
    Folder,
    HelpCircle,
    Home02,
    Inbox01,
    Plus,
    RefreshCw01,
    SearchLg,
    Settings01,
    Shield01,
    Stars02,
    Umbrella03,
    Users01,
} from "@/icons";
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { PersonAvatar, ProjectDot } from "@/components/app/ui";
import { AddTimeModal } from "@/components/app/time-widgets";
import { CURRENT_USER_ID, FILES, INTERNAL_ID, PEOPLE, ROLE_LABEL } from "@/data/mock";
import { UntitledLogoMinimal } from "@/components/foundations/logo/untitledui-logo-minimal";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

const LEADS = "Admins, project managers and project owners";

const Item = ({ to, icon: Icon, label, end, admin, color, alert, count, sub }: { to: string; icon?: FC<{ className?: string }>; label: string; end?: boolean; admin?: string; color?: string; alert?: boolean; count?: number; sub?: string }) => (
    <NavLink
        to={to}
        end={end}
        title={admin ? `Restricted: ${admin} can open this` : undefined}
        className={({ isActive }) =>
            cx(
                "group flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold transition",
                admin ? (isActive ? "bg-brand-primary text-brand-secondary" : "bg-brand-primary/40 text-brand-secondary hover:bg-brand-primary") : isActive ? "bg-secondary text-primary" : "text-secondary hover:bg-primary_hover",
            )
        }
    >
        {Icon ? <Icon className={cx("size-5", admin ? "text-fg-brand-secondary" : "text-fg-quaternary")} /> : <span className="flex size-5 items-center justify-center"><span className="size-2.5 rounded-full" style={{ background: color }} /></span>}
        <span className="min-w-0 flex-1 truncate">
            {label}
            {sub && <span className="block truncate text-xs font-medium text-error-primary">{sub}</span>}
        </span>
        {admin && <Shield01 className="size-4 text-fg-brand-secondary" />}
        {alert && <span className="flex size-5 items-center justify-center rounded-full bg-error-solid text-xs font-bold text-white">!</span>}
        {!!count && <Badge size="sm" type="pill-color" color="brand">{count}</Badge>}
    </NavLink>
);

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="mt-6">
        <p className="mb-1.5 px-3 text-xs font-semibold text-quaternary uppercase">{label}</p>
        <div className="flex flex-col gap-0.5">{children}</div>
    </div>
);

const SHORTCUTS: [string, string][] = [["H", "Today"], ["W", "Tasks"], ["D", "Dashboard (leads)"], ["B or I", "Inbox"], ["T", "Time"], ["C", "Calendar"], ["N", "Assign a new task"], ["L", "Log hours"], ["Ctrl K", "Search"], ["?", "This list"]];

export const AppShell = () => {
    const { inbox, isManager, me, role, setRole, toast, reset, setupDone, isAdmin, memberOnboarded, signedIn, signOut, tasks, todayKey, allProjects, canUndo, undo } = useStore();
    const nav = useNavigate();
    const loc = useLocation();
    const [search, setSearch] = useState(false);
    const [newOpen, setNewOpen] = useState(false);
    const [logOpen, setLogOpen] = useState(false);
    const [keys, setKeys] = useState(false);
    const [ask, setAsk] = useState(false);
    const decide = inbox.filter((i) => i.kind === "decide" && !i.done && !i.archived).length;
    const unread = inbox.filter((i) => i.kind === "info" && !i.read && !i.archived).length;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement;
            if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.closest("[role=dialog]"))) return;
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setSearch(true);
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const map: Record<string, string> = { h: "/", w: "/tasks", b: "/inbox", i: "/inbox", t: "/time", c: "/calendar", d: isManager ? "/dashboard" : "/", n: "/tasks?new=1" };
            if (map[e.key]) nav(map[e.key]);
            if (e.key === "l") setLogOpen(true);
            if (e.key === "?") setKeys(true);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [nav, isManager]);

    if (!signedIn) return <Navigate to="/login" replace />;
    if (isAdmin && !setupDone) return <Navigate to="/setup" replace />;
    if (!isManager && !memberOnboarded) return <Navigate to="/welcome" replace />;

    const visible = allProjects.filter((p) => p.id !== INTERNAL_ID && (isAdmin || p.members.includes(CURRENT_USER_ID)));
    const newItems: [string, () => void][] = [
        ["New task", () => nav("/tasks?new=1")],
        ["Log hours", () => setLogOpen(true)],
        ["Leave request", () => nav("/leave?tab=leave&request=1")],
        ["Expense", () => nav("/leave?tab=expenses&new=1")],
        ...(isManager ? ([["New project", () => nav("/projects/new")]] as [string, () => void][]) : []),
        ...(isAdmin ? ([["Add person", () => nav("/people?add=1")]] as [string, () => void][]) : []),
    ];

    return (
        <div className="flex min-h-dvh bg-secondary_alt">
            <aside className="sticky top-0 hidden h-dvh w-70 shrink-0 flex-col overflow-y-auto border-r border-secondary bg-primary px-4 pt-5 pb-4 lg:flex">
                <div className="flex items-center gap-2.5 px-2">
                    <UntitledLogoMinimal className="size-8" />
                    <div className="min-w-0">
                        <p className="text-md font-semibold text-primary">SmartAvatar</p>
                        <p className="text-xs text-tertiary">Workspace</p>
                    </div>
                </div>

                <Group label="Me">
                    <Item to="/" end icon={Home02} label="Today" />
                    <Item to="/inbox" icon={Inbox01} label="Inbox" alert={decide > 0} count={unread} />
                    <Item to="/tasks" icon={CheckSquare} label="Tasks" />
                    <Item to="/calendar" icon={Calendar} label="Calendar" />
                    <Item to="/time" icon={ClockStopwatch} label="Time" />
                    <Item to="/leave" icon={Umbrella03} label="Leave and expenses" />
                </Group>
                <Group label="Projects">
                    {visible.filter((p) => !p.parentId || !visible.some((x) => x.id === p.parentId)).flatMap((top) => [top, ...visible.filter((c) => c.parentId === top.id)]).map((p) => {
                        const late = tasks.filter((t) => t.projectId === p.id && t.status !== "Done" && t.due < todayKey && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID)).length;
                        return <div key={p.id} className={p.parentId ? "pl-6" : undefined}><Item to={`/projects/${p.id}`} label={p.name} color={p.color} sub={late ? `${late} of yours late` : undefined} /></div>;
                    })}
                    {isManager && <Item to="/projects/new" icon={Plus} label="New project" admin={LEADS} />}
                    <Item to="/projects" end icon={Folder} label="All projects" />
                    <Item to="/files" icon={Folder} label="Files" />
                </Group>
                <Group label="Company">
                    {isManager && <Item to="/dashboard" icon={BarChart10} label="Dashboard" admin={LEADS} />}
                    <Item to="/activity" icon={Activity} label="Activity" />
                    <Item to="/people" icon={Users01} label="People and roles" />
                    <Item to="/settings" icon={Settings01} label="Settings" />
                    <Item to="/support" icon={HelpCircle} label="Support" />
                </Group>

                <div className="mt-auto pt-6">
                    <div className="flex items-center gap-3 rounded-xl p-3 ring-1 ring-secondary ring-inset">
                        <PersonAvatar person={me} size="md" />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-primary">{me.name}</p>
                            <label className="mt-0.5 flex items-center gap-1 text-xs text-tertiary" title="Prototype only: see the app as another role">
                                View as
                                <select aria-label="View the app as" value={role} onChange={(e) => { setRole(e.target.value as typeof role); nav("/"); }} className="min-w-0 flex-1 cursor-pointer rounded bg-transparent font-semibold text-brand-secondary outline-none">
                                    {(["admin", "owner", "pm", "member"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                                </select>
                            </label>
                        </div>
                        <button type="button" onClick={() => { signOut(); nav("/login"); }} className="rounded-md px-2 py-1 text-xs font-semibold text-tertiary hover:bg-primary_hover">Sign out</button>
                    </div>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-secondary bg-primary/90 px-8 py-3 backdrop-blur">
                    <button type="button" onClick={() => setSearch(true)} className="flex w-80 items-center gap-2 rounded-lg px-3 py-2 text-sm text-placeholder shadow-xs ring-1 ring-primary ring-inset hover:bg-primary_hover">
                        <SearchLg className="size-4 text-fg-quaternary" /> Search
                        <kbd className="ml-auto rounded border border-secondary px-1.5 text-xs text-quaternary">Ctrl K</kbd>
                    </button>
                    <Button size="sm" color="secondary" iconLeading={Stars02} onClick={() => setAsk(true)}>Ask</Button>
                    <div className="ml-auto flex items-center gap-3">
                        <button type="button" onClick={() => nav("/inbox")} className="relative rounded-md p-2 text-fg-quaternary hover:bg-primary_hover" aria-label="Inbox">
                            <Inbox01 className="size-5" />
                            {decide > 0 && <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-error-solid text-[10px] font-bold text-white">!</span>}
                        </button>
                        <Button size="sm" color="secondary" iconLeading={ClockStopwatch} onClick={() => setLogOpen(true)}>Log hours</Button>
                        <div className="relative">
                            <Button size="sm" iconLeading={Plus} onClick={() => setNewOpen((v) => !v)}>New</Button>
                            {newOpen && (
                                <div className="absolute top-11 right-0 z-30 w-52 rounded-lg bg-primary p-1 shadow-lg ring-1 ring-secondary" onMouseLeave={() => setNewOpen(false)}>
                                    {newItems.map(([l, fn]) => (
                                        <button key={l} type="button" className="flex w-full items-center rounded-md px-3 py-2 text-left text-sm font-medium text-secondary hover:bg-primary_hover" onClick={() => { fn(); setNewOpen(false); }}>
                                            {l}
                                            {(l === "New project" || l === "Add person") && <Shield01 className="ml-auto size-4 text-fg-brand-secondary" />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button type="button" onClick={reset} title="Reset demo data" className="rounded-md p-2 text-fg-quaternary hover:bg-primary_hover" aria-label="Reset demo data">
                            <RefreshCw01 className="size-4" />
                        </button>
                    </div>
                </header>
                <main key={loc.pathname} className="mx-auto w-full max-w-[1200px] flex-1 px-8 py-10">
                    <Outlet />
                </main>
            </div>

            <AddTimeModal isOpen={logOpen} onClose={() => setLogOpen(false)} date={todayKey} />
            <SearchDialog isOpen={search} onClose={() => setSearch(false)} />
            <SimpleDialog isOpen={keys} onClose={() => setKeys(false)} title="Keyboard shortcuts">
                <dl className="grid grid-cols-[100px_1fr] gap-y-2 text-sm">
                    {SHORTCUTS.map(([k, v]) => (
                        <div key={k} className="contents"><dt><kbd className="rounded border border-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary">{k}</kbd></dt><dd className="text-secondary">{v}</dd></div>
                    ))}
                </dl>
            </SimpleDialog>
            <SimpleDialog isOpen={ask} onClose={() => setAsk(false)} title="Ask">
                <p className="text-sm text-tertiary">Ask questions about your work, like “What is my most pressing task?”. Answers only use what you can open, show their sources, and any action asks you to confirm first.</p>
                <p className="mt-3 rounded-lg bg-secondary p-3 text-sm text-tertiary">Ask (Gemini) needs the backend. Not available in this prototype.</p>
            </SimpleDialog>
            {toast && (
                <div className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 rounded-lg bg-primary-solid px-4 py-3 text-sm font-medium text-white shadow-lg">
                    {toast}
                    {canUndo && <button type="button" onClick={undo} className="font-semibold text-fg-brand-secondary_alt hover:underline">Undo</button>}
                </div>
            )}
        </div>
    );
};

const SimpleDialog = ({ isOpen, onClose, title, children }: { isOpen: boolean; onClose: () => void; title: string; children: ReactNode }) => (
    <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
        <Modal className="max-w-md">
            <Dialog aria-label={title}>
                <div className="p-6">
                    <h2 className="mb-4 text-lg font-semibold text-primary">{title}</h2>
                    {children}
                </div>
                <div className="flex justify-end border-t border-secondary px-6 py-4"><Button color="secondary" onClick={onClose}>Close</Button></div>
            </Dialog>
        </Modal>
    </ModalOverlay>
);

const SearchDialog = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
    const { tasks, isManager, allProjects } = useStore();
    const nav = useNavigate();
    const [q, setQ] = useState("");
    const m = (s: string) => q.length > 0 && s.toLowerCase().includes(q.toLowerCase());
    const go = (to: string) => {
        nav(to);
        onClose();
        setQ("");
    };
    const results = [
        ...tasks.filter((t) => m(t.title)).map((t) => ({ k: t.id, label: t.title, sub: "Task", to: `/tasks?open=${t.id}` })),
        ...PEOPLE.filter((p) => m(p.name)).map((p) => ({ k: p.id, label: p.name, sub: "Person", to: `/people?open=${p.id}` })),
        ...FILES.filter((f) => m(f.name)).map((f) => ({ k: f.id, label: f.name, sub: "File", to: "/files" })),
        ...allProjects.filter((p) => m(p.name)).map((p) => ({ k: p.id, label: p.name, sub: "Project", to: `/projects/${p.id}` })),
    ].slice(0, 10);
    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable className="sm:items-start sm:pt-24">
            <Modal className="max-w-xl">
                <Dialog aria-label="Search">
                    <div className="flex items-center gap-2 border-b border-secondary px-4 py-3">
                        <SearchLg className="size-5 text-fg-quaternary" />
                        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks, people, files, projects" className="w-full bg-transparent text-md text-primary outline-none placeholder:text-placeholder" />
                    </div>
                    <div className="max-h-96 overflow-y-auto p-2">
                        {q && results.length === 0 && <p className="p-4 text-sm text-tertiary">Nothing found for “{q}”.</p>}
                        {!q && <p className="p-4 text-sm text-tertiary">Type to search. Results only include what you can open{isManager ? "" : " (no risks)"}.</p>}
                        {results.map((r) => (
                            <button key={r.k + r.sub} type="button" onClick={() => go(r.to)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-primary_hover">
                                {r.sub === "Project" && <ProjectDot project={allProjects.find((p) => p.id === r.k)} />}
                                <span className="text-sm font-semibold text-primary">{r.label}</span>
                                <span className="ml-auto text-xs text-tertiary">{r.sub}</span>
                            </button>
                        ))}
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

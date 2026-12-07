// App frame, following SRS 5.1:
//   My work: Today, Inbox, Tasks, Calendar, Time, Leave and expenses
//   Projects: each visible project, New project (admin cue), Files
//   Company: Dashboard (admin cue, leads only), Activity, People and roles, Settings
// Top bar: Search (Ctrl K), Ask, Inbox, Log hours (always visible), + New. Shortcuts per SRS 5.3.
import { type FC, type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import {
    Activity,
    AlertCircle,
    BarChart10,
    Calendar,
    CheckSquare,
    ChevronDown,
    ClockStopwatch,
    Folder,
    HelpCircle,
    Home02,
    Inbox01,
    Menu02,
    Plus,
    RefreshCw01,
    SearchLg,
    Settings01,
    Shield01,
    Stars02,
    Umbrella03,
    Users01,
    XClose,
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

const prefetchTasks = () => { void import("@/pages/tasks"); };

const Item = ({ to, icon: Icon, label, end, admin, color, alert, count, sub, onClick, onMouseEnter, onFocus }: { to: string; icon?: FC<{ className?: string }>; label: string; end?: boolean; admin?: string; color?: string; alert?: boolean; count?: number; sub?: string; onClick?: () => void; onMouseEnter?: () => void; onFocus?: () => void }) => (
    <NavLink
        to={to}
        end={end}
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onFocus={onFocus}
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
        {alert && <span aria-label="Decisions waiting" className="flex size-5 items-center justify-center rounded-full bg-error-solid text-white"><AlertCircle className="size-3.5" /></span>}
        {!!count && <Badge size="sm" type="pill-color" color="brand">{count}</Badge>}
    </NavLink>
);

const Group = ({ label, children, expanded, onToggle }: { label: string; children: ReactNode; expanded: boolean; onToggle: () => void }) => (
    <div className="mt-6">
        <button type="button" aria-expanded={expanded} onClick={onToggle} className="mb-1.5 flex w-full items-center justify-between px-3 text-xs font-semibold text-quaternary uppercase">
            {label}
            <ChevronDown className={cx("size-4 transition-transform", !expanded && "-rotate-90")} />
        </button>
        {expanded && <div className="flex flex-col gap-0.5">{children}</div>}
    </div>
);

const SHORTCUTS: [string, string][] = [["H", "Today"], ["W", "Tasks"], ["D", "Dashboard (leads)"], ["B or I", "Inbox"], ["T", "Time"], ["C", "Calendar"], ["N", "Assign a new task"], ["L", "Log hours"], ["Ctrl K", "Search"], ["S", "Start task (task panel)"], ["E", "Edit title (task panel)"], ["D", "Due date (task panel)"], ["P", "Priority (task panel)"], ["A", "Responsible (task panel)"], ["Ctrl L", "Copy task link (task panel)"], ["J / K", "Next / previous task (task panel)"], ["Esc", "Close the top layer"], ["?", "This list"]];

export const AppShell = () => {
    const { inbox, isManager, me, role, setRole, toast, reset, setupDone, isAdmin, memberOnboarded, signedIn, signOut, tasks, todayKey, allProjects, canUndo, undo } = useStore();
    const nav = useNavigate();
    const loc = useLocation();
    const [search, setSearch] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState(() => ({
        work: localStorage.getItem(`smartavatar-nav:${CURRENT_USER_ID}:work`) !== "false",
        projects: localStorage.getItem(`smartavatar-nav:${CURRENT_USER_ID}:projects`) !== "false",
        company: localStorage.getItem(`smartavatar-nav:${CURRENT_USER_ID}:company`) !== "false",
    }));
    const [newOpen, setNewOpen] = useState(false);
    const [logOpen, setLogOpen] = useState(false);
    const [keys, setKeys] = useState(false);
    const [ask, setAsk] = useState(false);
    const decide = inbox.filter((i) => i.kind === "decide" && !i.done && !i.archived).length;
    const unread = inbox.filter((i) => i.kind === "info" && !i.read && !i.archived).length;

    useEffect(() => {
        for (const [group, expanded] of Object.entries(expandedGroups)) {
            localStorage.setItem(`smartavatar-nav:${CURRENT_USER_ID}:${group}`, String(expanded));
        }
    }, [expandedGroups]);

    useLayoutEffect(() => {
        const key = `smartavatar-scroll:${CURRENT_USER_ID}:${loc.pathname}`;
        const saved = sessionStorage.getItem(key);
        window.scrollTo(0, saved ? Number(saved) : 0);
        let frame = 0;
        const saveScroll = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => sessionStorage.setItem(key, String(window.scrollY)));
        };
        window.addEventListener("scroll", saveScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", saveScroll);
            cancelAnimationFrame(frame);
            sessionStorage.setItem(key, String(window.scrollY));
        };
    }, [loc.pathname]);

    useEffect(() => {
        const taskId = new URLSearchParams(loc.search).get("open");
        const task = tasks.find((item) => item.id === taskId);
        const projectId = loc.pathname.match(/^\/projects\/([^/]+)$/)?.[1];
        const project = allProjects.find((item) => item.id === projectId);
        const recent = task
            ? { type: "task", id: task.id, label: task.title, to: `/tasks?open=${task.id}` }
            : project
              ? { type: "project", id: project.id, label: project.name, to: `/projects/${project.id}` }
              : null;
        if (!recent) return;
        try {
            const previous = JSON.parse(localStorage.getItem(`smartavatar-recent:${CURRENT_USER_ID}`) ?? "[]") as typeof recent[];
            const next = [recent, ...previous.filter((item) => item.id !== recent.id || item.type !== recent.type)].slice(0, 5);
            localStorage.setItem(`smartavatar-recent:${CURRENT_USER_ID}`, JSON.stringify(next));
        } catch {
            localStorage.setItem(`smartavatar-recent:${CURRENT_USER_ID}`, JSON.stringify([recent]));
        }
    }, [loc.pathname, loc.search, tasks, allProjects]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement;
            if (e.key === "Escape" && mobileNavOpen) {
                setMobileNavOpen(false);
                return;
            }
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
    }, [nav, isManager, mobileNavOpen]);

    if (!signedIn) return <Navigate to="/login" replace />;
    if (isAdmin && !setupDone) return <Navigate to="/setup" replace />;
    if (!isManager && !memberOnboarded) return <Navigate to="/welcome" replace />;

    const visible = allProjects.filter((p) => p.id !== INTERNAL_ID && (isAdmin || p.members.includes(CURRENT_USER_ID)));
    const newItems: [string, () => void][] = [
        ["New task", () => nav("/tasks?new=1")],
        ["Log hours", () => setLogOpen(true)],
        ["Leave request", () => nav("/leave?tab=leave&request=1")],
        ["Add expense", () => nav("/leave?tab=expenses&new=1")],
        ...(isManager ? ([["New project", () => nav("/projects/new")]] as [string, () => void][]) : []),
        ...(isAdmin ? ([["Add person", () => nav("/people?add=1")]] as [string, () => void][]) : []),
    ];

    const closeMobileNav = () => setMobileNavOpen(false);
    const toggleGroup = (group: keyof typeof expandedGroups) => setExpandedGroups((current) => ({ ...current, [group]: !current[group] }));
    const sidebarContent = (
        <>
            <div className="flex items-center gap-2.5 px-2">
                <UntitledLogoMinimal className="size-8" />
                <div className="min-w-0 flex-1">
                    <p className="text-md font-semibold text-primary">SmartAvatar</p>
                    <p className="text-xs text-tertiary">Workspace</p>
                </div>
                <button type="button" onClick={closeMobileNav} className="rounded-md p-2 text-fg-quaternary hover:bg-primary_hover lg:hidden" aria-label="Close navigation">
                    <XClose className="size-5" />
                </button>
            </div>

            <Group label="My work" expanded={expandedGroups.work} onToggle={() => toggleGroup("work")}>
                <Item to="/" end icon={Home02} label="Today" onClick={closeMobileNav} />
                <Item to="/inbox" icon={Inbox01} label="Inbox" alert={decide > 0} count={unread} onClick={closeMobileNav} />
                <Item to="/tasks" icon={CheckSquare} label="Tasks" onClick={closeMobileNav} onMouseEnter={prefetchTasks} onFocus={prefetchTasks} />
                <Item to="/calendar" icon={Calendar} label="Calendar" onClick={closeMobileNav} />
                <Item to="/time" icon={ClockStopwatch} label="Time" onClick={closeMobileNav} />
                <Item to="/leave" icon={Umbrella03} label="Leave and expenses" onClick={closeMobileNav} />
            </Group>
            <Group label="Projects" expanded={expandedGroups.projects} onToggle={() => toggleGroup("projects")}>
                {visible.filter((p) => !p.parentId || !visible.some((x) => x.id === p.parentId)).flatMap((top) => [top, ...visible.filter((c) => c.parentId === top.id)]).map((p) => {
                    const late = tasks.filter((t) => t.projectId === p.id && t.status !== "Done" && t.due < todayKey && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID)).length;
                    return <div key={p.id} className={p.parentId ? "pl-6" : undefined}><Item to={`/projects/${p.id}`} label={p.name} color={p.color} sub={late ? `${late} of yours late` : undefined} onClick={closeMobileNav} /></div>;
                })}
                {isManager && <Item to="/projects/new" icon={Plus} label="New project" admin={LEADS} onClick={closeMobileNav} />}
                <Item to="/projects" end icon={Folder} label="All projects" onClick={closeMobileNav} />
                <Item to="/files" icon={Folder} label="Files" onClick={closeMobileNav} />
            </Group>
            <Group label="Company" expanded={expandedGroups.company} onToggle={() => toggleGroup("company")}>
                {isManager && <Item to="/dashboard" icon={BarChart10} label="Dashboard" admin={LEADS} onClick={closeMobileNav} />}
                <Item to="/activity" icon={Activity} label="Activity" onClick={closeMobileNav} />
                <Item to="/people" icon={Users01} label="People and roles" onClick={closeMobileNav} />
                <Item to="/settings" icon={Settings01} label="Settings" onClick={closeMobileNav} />
                <Item to="/support" icon={HelpCircle} label="Support" onClick={closeMobileNav} />
            </Group>

            <div className="mt-auto pt-6">
                <div className="flex items-center gap-3 rounded-xl p-3 ring-1 ring-secondary ring-inset">
                    <PersonAvatar person={me} size="md" />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-primary">{me.name}</p>
                        <label className="mt-0.5 flex items-center gap-1 text-xs text-tertiary" title="Prototype only: see the app as another role">
                            View as
                            <select aria-label="View the app as" value={role} onChange={(e) => { setRole(e.target.value as typeof role); nav("/"); closeMobileNav(); }} className="min-w-0 flex-1 cursor-pointer rounded bg-transparent font-semibold text-brand-secondary outline-none">
                                {(["admin", "owner", "pm", "member"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                            </select>
                        </label>
                    </div>
                    <button type="button" onClick={() => { signOut(); nav("/login"); closeMobileNav(); }} className="rounded-md px-2 py-1 text-xs font-semibold text-tertiary hover:bg-primary_hover">Sign out</button>
                </div>
            </div>
        </>
    );

    return (
        <div className="flex min-h-dvh bg-secondary_alt">
            <aside className="sticky top-0 hidden h-dvh w-70 shrink-0 flex-col overflow-y-auto border-r border-secondary bg-primary px-4 pt-5 pb-4 lg:flex">
                {sidebarContent}
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-secondary bg-primary/90 px-4 py-3 backdrop-blur sm:gap-3 sm:px-6 lg:px-8">
                    <button type="button" onClick={() => setMobileNavOpen(true)} className="flex size-10 shrink-0 items-center justify-center rounded-lg text-fg-quaternary hover:bg-primary_hover lg:hidden" aria-label="Open navigation">
                        <Menu02 className="size-5" />
                    </button>
                    <button type="button" onClick={() => setSearch(true)} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm text-placeholder shadow-xs ring-1 ring-primary ring-inset hover:bg-primary_hover sm:w-80 sm:flex-none">
                            <SearchLg className="size-4 shrink-0 text-fg-quaternary" /> <span className="truncate">Open search</span>
                        <kbd className="ml-auto hidden rounded border border-secondary px-1.5 text-xs text-quaternary sm:inline">Ctrl K</kbd>
                    </button>
                    <Button size="sm" color="secondary" iconLeading={Stars02} aria-label="Ask assistant" onClick={() => setAsk(true)}><span className="hidden sm:inline">Ask assistant</span></Button>
                    <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
                        <button type="button" onClick={() => nav("/inbox")} className="relative rounded-md p-2 text-fg-quaternary hover:bg-primary_hover" aria-label="Open inbox">
                            <Inbox01 className="size-5" />
                            {decide > 0 && <span aria-label={`${decide} decisions waiting`} className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-error-solid text-white"><AlertCircle className="size-3" /></span>}
                        </button>
                        <Button size="sm" color="secondary" iconLeading={ClockStopwatch} aria-label="Log hours" onClick={() => setLogOpen(true)}><span className="hidden sm:inline">Log hours</span></Button>
                        <div className="relative">
                            <Button size="sm" iconLeading={Plus} aria-label="Create new item" onClick={() => setNewOpen((v) => !v)}><span className="hidden sm:inline">Create new</span></Button>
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
                        <button type="button" onClick={reset} title="Reset demo data" className="hidden rounded-md p-2 text-fg-quaternary hover:bg-primary_hover lg:inline-flex" aria-label="Reset demo data">
                            <RefreshCw01 className="size-4" />
                        </button>
                    </div>
                </header>
                <main key={loc.pathname} className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
                    <Outlet />
                </main>
            </div>

            {mobileNavOpen && (
                <ModalOverlay isOpen={mobileNavOpen} onOpenChange={setMobileNavOpen} isDismissable className="items-stretch justify-start px-0 pt-0 pb-0 backdrop-blur-none lg:hidden">
                    <Modal className="h-dvh w-72 max-h-none max-w-[85vw] rounded-none">
                        <Dialog aria-label="Main navigation" className="h-full">
                            <aside className="flex h-full flex-col overflow-y-auto border-r border-secondary bg-primary px-4 pt-5 pb-4">
                                {sidebarContent}
                            </aside>
                        </Dialog>
                    </Modal>
                </ModalOverlay>
            )}

            <AddTimeModal isOpen={logOpen} onClose={() => setLogOpen(false)} date={todayKey} />
            <SearchDialog isOpen={search} onClose={() => setSearch(false)} onLogHours={() => setLogOpen(true)} />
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
                <div className="flex justify-end border-t border-secondary px-6 py-4"><Button color="secondary" onClick={onClose}>Close dialog</Button></div>
            </Dialog>
        </Modal>
    </ModalOverlay>
);

type RecentItem = { type: "task" | "project"; id: string; label: string; to: string };
type SearchResult = { key: string; label: string; sub: string; to: string; projectId?: string };

const SearchDialog = ({ isOpen, onClose, onLogHours }: { isOpen: boolean; onClose: () => void; onLogHours: () => void }) => {
    const { tasks, inbox, isManager, allProjects } = useStore();
    const nav = useNavigate();
    const [q, setQ] = useState("");
    const [recent, setRecent] = useState<RecentItem[]>([]);
    useEffect(() => {
        if (!isOpen) {
            setQ("");
            return;
        }
        try {
            const value: unknown = JSON.parse(localStorage.getItem(`smartavatar-recent:${CURRENT_USER_ID}`) ?? "[]");
            setRecent(Array.isArray(value) ? value.filter((item): item is RecentItem => item && (item.type === "task" || item.type === "project") && typeof item.id === "string" && typeof item.label === "string" && typeof item.to === "string").slice(0, 5) : []);
        } catch (error) {
            console.warn("Could not read recent items.", error);
            setRecent([]);
        }
    }, [isOpen]);
    const m = (s: string) => q.trim().length > 0 && s.toLowerCase().includes(q.trim().toLowerCase());
    const go = (to: string) => {
        nav(to);
        onClose();
        setQ("");
    };
    const accessibleProjects = allProjects.filter((project) => isManager || project.id === INTERNAL_ID || project.members.includes(CURRENT_USER_ID));
    const accessibleProjectIds = new Set(accessibleProjects.map((project) => project.id));
    const accessibleTasks = tasks.filter((task) => isManager || accessibleProjectIds.has(task.projectId) || task.responsible.includes(CURRENT_USER_ID) || task.accountable === CURRENT_USER_ID || task.consulted.includes(CURRENT_USER_ID));
    const resultGroups: { label: string; items: SearchResult[] }[] = [
        { label: "Tasks", items: accessibleTasks.filter((task) => m(task.title)).slice(0, 5).map((task) => ({ key: task.id, label: task.title, sub: task.status, to: `/tasks?open=${task.id}`, projectId: task.projectId })) },
        { label: "People", items: PEOPLE.filter((person) => m(person.name)).slice(0, 5).map((person) => ({ key: person.id, label: person.name, sub: "Person", to: `/people?open=${person.id}` })) },
        { label: "Files", items: FILES.filter((file) => accessibleProjectIds.has(file.projectId) && m(file.name)).slice(0, 5).map((file) => ({ key: file.id, label: file.name, sub: "File", to: "/files", projectId: file.projectId })) },
        { label: "Projects", items: accessibleProjects.filter((project) => m(project.name)).slice(0, 5).map((project) => ({ key: project.id, label: project.name, sub: "Project", to: `/projects/${project.id}`, projectId: project.id })) },
        { label: "Decisions", items: inbox.filter((item) => item.kind === "decide" && !item.done && !item.archived && (m(item.title) || m(item.body)) && (!item.taskId || accessibleTasks.some((task) => task.id === item.taskId))).slice(0, 5).map((item) => ({ key: item.id, label: item.title, sub: "Decision", to: `/inbox?filter=decide&open=${item.id}` })) },
    ];
    const validRecent = recent.filter((item) => item.type === "task"
        ? accessibleTasks.some((task) => task.id === item.id)
        : accessibleProjects.some((project) => project.id === item.id));
    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable className="sm:items-start sm:pt-24">
            <Modal className="max-w-xl">
                <Dialog aria-label="Search">
                    <div className="flex items-center gap-2 border-b border-secondary px-4 py-3">
                        <SearchLg className="size-5 text-fg-quaternary" />
                        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks, people, files, projects" className="w-full bg-transparent text-md text-primary outline-none placeholder:text-placeholder" />
                    </div>
                    <div className="max-h-96 overflow-y-auto p-2">
                        {q.trim() ? (
                            resultGroups.every((group) => group.items.length === 0) ? <p className="p-4 text-sm text-tertiary">No results for “{q}”. Try another search.</p> : resultGroups.filter((group) => group.items.length > 0).map((group) => (
                                <section key={group.label} className="mb-2">
                                    <h3 className="px-3 py-2 text-xs font-semibold text-tertiary">{group.label}</h3>
                                    {group.items.map((result) => (
                                        <button key={`${result.key}-${result.sub}`} type="button" onClick={() => go(result.to)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-primary_hover">
                                            {result.projectId && <ProjectDot project={allProjects.find((project) => project.id === result.projectId)} />}
                                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{result.label}</span>
                                            <span className="text-xs text-tertiary">{result.sub}</span>
                                        </button>
                                    ))}
                                </section>
                            ))
                        ) : (
                            <>
                                <section className="mb-3">
                                    <h3 className="px-3 py-2 text-xs font-semibold text-tertiary">Recent</h3>
                                    {validRecent.length ? validRecent.map((item) => (
                                        <button key={`${item.type}-${item.id}`} type="button" onClick={() => go(item.to)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-primary_hover">
                                            {item.type === "project" && <ProjectDot project={allProjects.find((project) => project.id === item.id)} />}
                                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{item.label}</span>
                                            <span className="text-xs text-tertiary">{item.type === "task" ? "Task" : "Project"}</span>
                                        </button>
                                    )) : <p className="px-3 py-2 text-sm text-tertiary">Opened tasks and projects will appear here.</p>}
                                </section>
                                <section>
                                    <h3 className="px-3 py-2 text-xs font-semibold text-tertiary">Actions</h3>
                                    <button type="button" onClick={() => go("/tasks?new=1")} className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-secondary hover:bg-primary_hover">New task</button>
                                    <button type="button" onClick={() => { onClose(); onLogHours(); }} className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-secondary hover:bg-primary_hover">Log hours</button>
                                    <button type="button" onClick={() => go("/leave?tab=leave&request=1")} className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-secondary hover:bg-primary_hover">Request leave</button>
                                </section>
                            </>
                        )}
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

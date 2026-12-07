// Mock data that stands in for the backend. Everything is generated relative to "today"
// so the prototype always looks current. Names and projects come from the PRD.
import { addDays, isWeekend, startOfWeek, toKey } from "./dates";

export type Role = "admin" | "owner" | "pm" | "member";
export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", owner: "Project owner", pm: "Project manager", member: "Member" };

export interface Person {
    id: string;
    name: string;
    initials: string;
    jobTitle: string;
    country: "Netherlands" | "Bangladesh" | "Denmark";
    office: "Europe" | "Bangladesh";
    team: string;
    role: Role;
    weeklyHours: number;
    approverId?: string;
    about?: string;
    /** Untitled UI sample photo (falls back to initials). */
    avatarUrl?: string;
}

export const PEOPLE: Person[] = [
    { id: "neeli", name: "Neeli", initials: "NE", jobTitle: "Managing director", country: "Netherlands", office: "Europe", team: "Management", role: "admin", weeklyHours: 40, about: "Runs the company and the EU portfolio." },
    { id: "mahbubul", name: "Mahbubul", initials: "MA", jobTitle: "Operations director", country: "Bangladesh", office: "Bangladesh", team: "Management", role: "admin", weeklyHours: 40, about: "Leads the Bangladesh office and finance." },
    { id: "jose", name: "Jose", initials: "JO", jobTitle: "Head of projects", country: "Netherlands", office: "Europe", team: "Projects", role: "owner", weeklyHours: 40, approverId: "neeli", about: "Owns VITEIA, the website relaunch and the app launch." },
    { id: "susmoy", name: "Susmoy Das", initials: "SD", jobTitle: "Product designer", country: "Bangladesh", office: "Bangladesh", team: "Design", role: "member", weeklyHours: 40, approverId: "jose", about: "Designs the Workspace and our client products." },
    { id: "rafi", name: "Rafi Hasan", initials: "RH", jobTitle: "Backend developer", country: "Bangladesh", office: "Bangladesh", team: "Engineering", role: "pm", weeklyHours: 40, approverId: "mahbubul", about: "Builds the Workspace backend." },
    { id: "tania", name: "Tania Akter", initials: "TA", jobTitle: "Designer", country: "Bangladesh", office: "Bangladesh", team: "Design", role: "member", weeklyHours: 40, approverId: "jose" },
    { id: "lars", name: "Lars Jensen", initials: "LJ", jobTitle: "Developer", country: "Denmark", office: "Europe", team: "Engineering", role: "member", weeklyHours: 37, approverId: "jose" },
    { id: "emma", name: "Emma de Vries", initials: "EV", jobTitle: "EU project officer", country: "Netherlands", office: "Europe", team: "Projects", role: "member", weeklyHours: 32, approverId: "neeli" },
    { id: "sabbir", name: "Sabbir Rahman", initials: "SR", jobTitle: "Frontend developer", country: "Bangladesh", office: "Bangladesh", team: "Engineering", role: "member", weeklyHours: 40, approverId: "mahbubul" },
];

// No stock photos on real staff names: people add their own photo at first sign-in (PRD ACC-5).
// Until then Untitled's initials avatar is shown.

export const personById = (id?: string) => PEOPLE.find((p) => p.id === id);

export type ProjectType = "eu" | "internal";
export interface WorkPackage {
    code: string;
    title: string;
    shortName: string;
    lead: string;
    start: string;
    end: string;
    personMonths: number;
    frozen?: boolean;
}
export interface Project {
    id: string;
    name: string;
    code: string;
    type: ProjectType;
    color: string;
    tint: string;
    ink: string;
    ownerId: string;
    pmId: string;
    status: "Draft" | "Active" | "On hold" | "Completed" | "Archived";
    size: "Small" | "Medium" | "Large";
    start: string;
    end: string;
    chargeableFrom?: string;
    funder?: string;
    members: string[];
    workPackages: WorkPackage[];
    phases?: string[];
    description: string;
    /** SRS 7.9: a subproject points at its parent. One level only. */
    parentId?: string;
}

export const INTERNAL_ID = "internal";

export const PROJECTS: Project[] = [
    {
        id: "viteia", name: "VITEIA", code: "SA-2026-011", type: "eu", color: "#2970FF", tint: "#EFF4FF", ink: "#004EEB", ownerId: "jose", pmId: "rafi",
        status: "Active", size: "Large", start: "2027-01-01", end: "2029-12-31", chargeableFrom: "2027-01-01", funder: "Horizon Europe",
        members: ["neeli", "jose", "susmoy", "rafi", "emma", "lars"],
        description: "Horizon Europe project on trustworthy AI for vocational education. SmartAvatar leads WP2 and WP5.",
        workPackages: [
            { code: "WP1", title: "Project management and coordination", shortName: "Management", lead: "neeli", start: "2027-01-01", end: "2029-12-31", personMonths: 12 },
            { code: "WP2", title: "Market and user research for AI tutoring in VET", shortName: "User research", lead: "jose", start: "2027-01-01", end: "2027-12-31", personMonths: 18 },
            { code: "WP3", title: "Platform design and co-creation", shortName: "Platform design", lead: "susmoy", start: "2027-04-01", end: "2028-06-30", personMonths: 22 },
            { code: "WP5", title: "Dissemination, communication and exploitation", shortName: "Outreach", lead: "emma", start: "2027-01-01", end: "2029-12-31", personMonths: 10, frozen: false },
        ],
    },
    {
        id: "ideal", name: "IDEAL", code: "SA-2026-012", type: "eu", color: "#12B76A", tint: "#ECFDF3", ink: "#067647", ownerId: "neeli", pmId: "jose",
        status: "Active", size: "Large", start: "2027-01-01", end: "2028-12-31", chargeableFrom: "2027-01-01", funder: "Erasmus+",
        members: ["neeli", "mahbubul", "jose", "susmoy", "emma", "tania"],
        description: "Erasmus+ project building inclusive digital learning paths for adult education.",
        workPackages: [
            { code: "WP1", title: "Project management", shortName: "Management", lead: "neeli", start: "2027-01-01", end: "2028-12-31", personMonths: 8 },
            { code: "WP2", title: "Learning path framework", shortName: "Framework", lead: "jose", start: "2027-02-01", end: "2027-10-31", personMonths: 9 },
            { code: "WP4", title: "Pilots in four countries", shortName: "Pilots", lead: "emma", start: "2027-09-01", end: "2028-09-30", personMonths: 14 },
        ],
    },
    {
        id: "website", name: "Website relaunch", code: "SA-2026-014", type: "internal", color: "#F79009", tint: "#FFFAEB", ink: "#B54708", ownerId: "jose", pmId: "jose",
        status: "Active", size: "Medium", start: "2026-10-01", end: "2027-02-28", members: ["jose", "susmoy", "tania", "sabbir", "lars"],
        phases: ["Discovery", "Build", "Launch"], description: "New SmartAvatar website with case studies and a careers page.", workPackages: [],
    },
    {
        id: "app", name: "App launch", code: "SA-2026-015", type: "internal", color: "#7A5AF8", tint: "#F4F3FF", ink: "#5925DC", ownerId: "jose", pmId: "rafi",
        status: "Active", size: "Small", start: "2026-11-15", end: "2027-05-31", members: ["jose", "rafi", "sabbir", "susmoy"],
        phases: ["Discovery", "Build", "Launch"], description: "Mobile companion app for SmartAvatar clients.", workPackages: [],
    },
    {
        id: "viteia-pilot-nl", parentId: "viteia", name: "VITEIA pilot Netherlands", code: "SA-2026-011-A", type: "eu", color: "#53B1FD", tint: "#EFF8FF", ink: "#175CD3", ownerId: "emma", pmId: "rafi",
        status: "Active", size: "Small", start: "2027-03-01", end: "2027-11-30", chargeableFrom: "2027-01-01", funder: "Horizon Europe",
        members: ["neeli", "jose", "susmoy", "rafi", "emma", "lars"], workPackages: [], description: "Classroom pilot with two Dutch VET schools, part of WP2.",
    },
    {
        id: "website-careers", parentId: "website", name: "Careers page", code: "SA-2026-014-A", type: "internal", color: "#FDB022", tint: "#FFFAEB", ink: "#B54708", ownerId: "tania", pmId: "jose",
        status: "Active", size: "Small", start: "2026-11-15", end: "2027-01-15", members: ["jose", "susmoy", "tania", "sabbir", "lars"], phases: ["Content", "Build"], workPackages: [], description: "Careers section with open roles and team stories.",
    },
    {
        id: INTERNAL_ID, name: "SmartAvatar internal", code: "SA-INTERNAL", type: "internal", color: "#667085", tint: "#F2F4F7", ink: "#344054", ownerId: "neeli", pmId: "mahbubul",
        status: "Active", size: "Small", start: "2026-01-01", end: "2030-12-31", members: PEOPLE.map((p) => p.id), description: "Non-project time.", workPackages: [],
    },
];

export const projectById = (id?: string) => PROJECTS.find((p) => p.id === id);

/** PRD TIM-9: non-project categories under one built-in "SmartAvatar internal" line. */
export const INTERNAL_CATEGORIES = ["Administration", "Sales and proposals", "Training", "Internal meetings", "IT and tools", "Other"];

export type TaskStatus = "To do" | "In progress" | "Responsible sign-off" | "Locked" | "In review" | "Done";
export const STATUSES: TaskStatus[] = ["To do", "In progress", "Responsible sign-off", "Locked", "In review", "Done"];

export interface Task {
    id: string;
    title: string;
    projectId: string;
    wp?: string;
    status: TaskStatus;
    priority: "High" | "Medium" | "Low";
    due: string;
    estimate: number;
    responsible: string[];
    accountable: string;
    consulted: string[];
    informed: string[];
    pinned?: boolean;
    description: string;
    subtasks: { id: string; title: string; done: boolean; ownerId?: string }[];
    comments: { id: string; by: string; at: string; text: string }[];
    history: { at: string; by: string; text: string }[];
    approvals?: string[];
    blockedBy?: string;
    kind?: "Setup" | "Clarify";
    /** FR-026: repeat. Finishing the task creates the next one with the same RACI. */
    recurrence?: "daily" | "weekly" | "monthly";
    /** What "done" means for this task, agreed before work starts. */
    acceptance?: string;
    /** Set by a Responsible person when they cannot move on; cleared when unblocked. */
    blocked?: { reason: string; by: string; at: string };
    /** Review rounds by the Accountable person: approved or changes requested. */
    reviews?: { at: string; by: string; kind: "approved" | "changes"; text: string }[];
}

/** End-of-day note from one person, read by the other office the next morning. */
export interface Handover {
    id: string;
    by: string;
    date: string;
    done: string;
    doing: string;
    blocked: string;
    question: string;
}

export const HANDOVERS: Handover[] = [
    { id: "h1", by: "rafi", date: toKey(addDays(new Date(), -1)), done: "Time entry API: save and edit endpoints merged.", doing: "Month confirm endpoint, about half done.", blocked: "", question: "Should withdrawn months notify the approver?" },
    { id: "h2", by: "tania", date: toKey(addDays(new Date(), -1)), done: "Homepage mobile layout finished and uploaded.", doing: "Careers page hero.", blocked: "Waiting for final hero copy from NL.", question: "" },
];

const today = new Date();
const d = (n: number) => toKey(addDays(today, n));

/** Days from today until Sunday (0 on Sunday). */
const TO_SUN = (7 - new Date().getDay()) % 7;

export const TASKS: Task[] = [
    { id: "t1", title: "D2.1 Market analysis report", projectId: "viteia", wp: "WP2", status: "In progress", priority: "High", due: d(5), estimate: 40, responsible: ["susmoy", "emma"], accountable: "jose", consulted: ["neeli"], informed: ["rafi"], pinned: true,
        description: "Desk research and interviews on AI tutoring in vocational education. Feeds D2.2 and the WP3 design brief.",
        subtasks: [{ id: "s1", title: "Competitor table", done: true, ownerId: "susmoy" }, { id: "s2", title: "Interview summaries", done: false, ownerId: "emma" }, { id: "s3", title: "Executive summary", done: false, ownerId: "susmoy" }],
        comments: [{ id: "c1", by: "jose", at: d(-1), text: "Please add the Danish market to the competitor table." }, { id: "c2", by: "susmoy", at: d(-1), text: "Added. @Emma can you check the interview quotes?" }],
        history: [{ at: d(-6), by: "jose", text: "Created the task" }, { at: d(-4), by: "susmoy", text: "Status To do → In progress" }], approvals: ["susmoy"] },
    { id: "t2", title: "Kick-off meeting minutes", projectId: "ideal", wp: "WP1", status: "To do", priority: "Medium", due: d(9), estimate: 6, responsible: ["susmoy"], accountable: "neeli", consulted: [], informed: ["emma", "tania"],
        description: "Minutes and action list from the consortium kick-off.", subtasks: [], comments: [], history: [{ at: d(-3), by: "neeli", text: "Created the task" }] },
    { id: "t3", title: "Homepage design sign-off", projectId: "website", status: "Responsible sign-off", priority: "High", due: d(3), estimate: 12, responsible: ["susmoy", "tania"], accountable: "jose", consulted: ["sabbir"], informed: [],
        description: "Final homepage design for desktop and mobile.", subtasks: [{ id: "s4", title: "Mobile layout", done: true }, { id: "s5", title: "Hero copy", done: true }], comments: [], history: [{ at: d(-2), by: "tania", text: "Status In progress → Responsible sign-off" }], approvals: ["tania"] },
    { id: "t4", title: "Design QA on staging", projectId: "website", status: "In progress", priority: "Medium", due: d(0), estimate: 10, responsible: ["susmoy"], accountable: "jose", consulted: [], informed: ["lars"],
        description: "Check every page on staging against the designs.", subtasks: [], comments: [], history: [] },
    { id: "t5", title: "Onboarding flow wireframes", projectId: "app", status: "To do", priority: "Low", due: d(16), estimate: 16, responsible: ["susmoy", "sabbir"], accountable: "rafi", consulted: [], informed: [],
        description: "Wireframes for first-run onboarding.", subtasks: [], comments: [], history: [] },
    { id: "t6", title: "Partner input for D2.1", projectId: "viteia", wp: "WP2", status: "In progress", priority: "High", due: d(-2), estimate: 4, responsible: ["emma"], accountable: "jose", consulted: [], informed: ["susmoy"],
        description: "Collect country input from the four partners.", subtasks: [], comments: [], history: [], blockedBy: "Waiting on partner TU Delft" },
    { id: "t7", title: "Consortium agreement signatures", projectId: "ideal", wp: "WP1", status: "In review", priority: "High", due: d(1), estimate: 3, responsible: ["neeli"], accountable: "neeli", consulted: ["mahbubul"], informed: ["jose"],
        description: "Collect signatures from all partners.", subtasks: [], comments: [], history: [] },
    { id: "t8", title: "Careers page copy", projectId: "website-careers", status: "Done", priority: "Low", due: d(-5), estimate: 4, responsible: ["tania"], accountable: "jose", consulted: [], informed: ["susmoy"],
        description: "Text for the new careers page.", subtasks: [], comments: [], history: [] },
    { id: "t9", title: "API contract for tasks", projectId: "app", status: "In progress", priority: "Medium", due: d(-1), estimate: 8, responsible: ["rafi"], accountable: "rafi", consulted: ["sabbir"], informed: [],
        description: "OpenAPI contract for task endpoints.", subtasks: [], comments: [], history: [] },
    { id: "t10", title: "Clarify: WP3 start date differs from Gantt", projectId: "viteia", wp: "WP3", status: "To do", priority: "Medium", due: d(0), estimate: 1, responsible: ["rafi"], accountable: "jose", consulted: [], informed: [], kind: "Clarify",
        description: "The proposal text says WP3 starts in month 3, the Gantt says month 4.", subtasks: [], comments: [], history: [] },
    { id: "t12", title: "Recruit two pilot schools", projectId: "viteia-pilot-nl", status: "In progress", priority: "High", due: d(10), estimate: 12, responsible: ["emma", "susmoy"], accountable: "emma", consulted: ["jose"], informed: [],
        description: "Sign agreements with two Dutch VET schools for the classroom pilot.", subtasks: [], comments: [], history: [] },
    { id: "t11", title: "Admin: monthly IT check", projectId: INTERNAL_ID, status: "To do", priority: "Low", due: d(7), estimate: 2, recurrence: "monthly", responsible: ["sabbir", "susmoy"], accountable: "mahbubul", consulted: [], informed: [],
        description: "Check laptops and licences.", subtasks: [], comments: [], history: [] },
    // Extra demo tasks so every "My tasks" tab (Late, Today, This week, Later) has realistic rows.
    { id: "t13", title: "Fix spacing on the Time week grid", projectId: "app", status: "In progress", priority: "High", due: d(-3), estimate: 4, responsible: ["susmoy"], accountable: "rafi", consulted: [], informed: [],
        description: "Week grid cells overlap at 1280px. Align with the Untitled table spacing.", acceptance: "No overlap at 1280px and 1024px.", subtasks: [{ id: "t13a", title: "Check 1280px", done: true, ownerId: "susmoy" }, { id: "t13b", title: "Check 1024px", done: false, ownerId: "susmoy" }], comments: [], history: [] },
    { id: "t14", title: "Export icons for the careers page", projectId: "website-careers", status: "To do", priority: "Medium", due: d(-1), estimate: 2, responsible: ["susmoy"], accountable: "jose", consulted: ["tania"], informed: [],
        description: "SVG icons for the four benefit blocks.", subtasks: [], comments: [], history: [] },
    { id: "t15", title: "Review handover notes template", projectId: INTERNAL_ID, status: "To do", priority: "Low", due: d(0), estimate: 1, responsible: ["susmoy"], accountable: "mahbubul", consulted: [], informed: ["rafi"],
        description: "Make the end-of-day handover quicker to fill in.", subtasks: [], comments: [], history: [] },
    { id: "t16", title: "Empty states for Inbox and Files", projectId: "app", status: "To do", priority: "Medium", due: d(TO_SUN > 0 ? 1 : 0), estimate: 5, responsible: ["susmoy"], accountable: "rafi", consulted: ["sabbir"], informed: [],
        description: "Friendly empty states using Untitled featured icons.", subtasks: [], comments: [], history: [] },
    { id: "t17", title: "Pilot school survey layout", projectId: "viteia-pilot-nl", status: "To do", priority: "Medium", due: d(TO_SUN), estimate: 6, responsible: ["susmoy", "emma"], accountable: "emma", consulted: [], informed: ["jose"],
        description: "Two-page survey for teachers in the pilot schools.", subtasks: [], comments: [], history: [] },
    { id: "t18", title: "Login screen polish", projectId: "app", status: "In review", priority: "Medium", due: d(TO_SUN > 1 ? 2 : TO_SUN), estimate: 3, responsible: ["susmoy"], accountable: "jose", consulted: [], informed: [],
        description: "Final spacing and states on the sign-in page.", subtasks: [], comments: [], history: [] },
    { id: "t19", title: "D5.1 Communication plan visuals", projectId: "viteia", wp: "WP5", status: "To do", priority: "Low", due: d(21), estimate: 10, responsible: ["susmoy"], accountable: "emma", consulted: ["jose"], informed: [],
        description: "Diagrams and cover for the communication plan.", subtasks: [], comments: [], history: [] },
    { id: "t20", title: "Dashboard chart colours check", projectId: "app", status: "To do", priority: "Low", due: d(12), estimate: 2, responsible: ["sabbir"], accountable: "susmoy", consulted: [], informed: [],
        description: "Sabbir checks contrast; you approve.", subtasks: [], comments: [], history: [] },

];

export interface Meeting {
    id: string;
    title: string;
    date: string;
    start: string; // HH:MM
    minutes: number;
    projectId: string;
    attendees: string[];
    where: "SmartAvatar" | "Outlook" | "Teams";
}

export const MEETINGS: Meeting[] = [];
{
    const mon = startOfWeek(today);
    for (let w = -4; w <= 2; w++) {
        for (let i = 0; i < 5; i++) {
            const day = addDays(mon, w * 7 + i);
            const k = toKey(day);
            if (i === 0) MEETINGS.push({ id: `m-sync-${k}`, title: "Weekly sync", date: k, start: "10:00", minutes: 30, projectId: INTERNAL_ID, attendees: PEOPLE.map((p) => p.id), where: "Teams" });
            if (i === 1) MEETINGS.push({ id: `m-ideal-${k}`, title: "IDEAL partner call", date: k, start: "14:00", minutes: 60, projectId: "ideal", attendees: ["neeli", "jose", "susmoy", "emma"], where: "Teams" });
            if (i === 3) MEETINGS.push({ id: `m-web-${k}`, title: "Website stand-up", date: k, start: "09:30", minutes: 30, projectId: "website", attendees: ["jose", "susmoy", "tania", "sabbir"], where: "Teams" });
        }
    }
    MEETINGS.push({ id: "m-today-review", title: "D2.1 review with Jose", date: toKey(today), start: "15:30", minutes: 30, projectId: "viteia", attendees: ["jose", "susmoy", "emma"], where: "Teams" });
}

export type EntrySource = "timer" | "calendar" | "manual" | "copied";
export interface TimeEntry {
    id: string;
    personId: string;
    date: string;
    projectId: string;
    taskId?: string;
    category?: string;
    minutes: number;
    start?: string;
    note?: string;
    source: EntrySource;
}

/** Seed hours for everyone for past workdays of the last ~5 weeks (today is left to the timer). */
export const seedEntries = (): TimeEntry[] => {
    const out: TimeEntry[] = [];
    const patterns: Record<string, [string, string | undefined, number][]> = {
        susmoy: [["viteia", "t1", 180], ["website", "t4", 120], ["ideal", "t2", 60], ["app", "t5", 60]],
        jose: [["viteia", "t1", 150], ["website", "t3", 120], ["ideal", undefined, 120], [INTERNAL_ID, undefined, 60]],
        rafi: [["app", "t9", 240], ["viteia", "t10", 120], [INTERNAL_ID, undefined, 60]],
        tania: [["website", "t3", 240], ["ideal", undefined, 120]],
        lars: [["website", "t4", 300], ["viteia", undefined, 120]],
        emma: [["viteia", "t6", 240], ["ideal", undefined, 120]],
        sabbir: [["app", "t5", 240], ["website", "t4", 180]],
        neeli: [["ideal", "t7", 180], ["viteia", undefined, 120], [INTERNAL_ID, undefined, 150]],
        mahbubul: [[INTERNAL_ID, undefined, 240], ["ideal", undefined, 180]],
    };
    let n = 0;
    for (let back = 35; back >= 1; back--) {
        const day = addDays(today, -back);
        if (isWeekend(day)) continue;
        const k = toKey(day);
        for (const [pid, pat] of Object.entries(patterns)) {
            // a couple of gaps so "missing hours" has something to show
            if (pid === "tania" && back <= 4 && back >= 2) continue;
            if (pid === "lars" && back === 3) continue;
            const meetingMin = MEETINGS.filter((m) => m.date === k && m.attendees.includes(pid)).reduce((s, m) => s + m.minutes, 0);
            let total = 0;
            pat.forEach(([projectId, taskId, min], i) => {
                const wobble = ((back + i) % 3) * 30 - 30;
                const m = Math.max(30, min + wobble);
                total += m;
                out.push({ id: `e${n++}`, personId: pid, date: k, projectId, taskId, minutes: m, source: i === 0 ? "timer" : "manual", category: projectId === INTERNAL_ID ? "Administration" : undefined });
            });
            if (meetingMin) out.push({ id: `e${n++}`, personId: pid, date: k, projectId: INTERNAL_ID, category: "Internal meetings", minutes: meetingMin, source: "calendar" });
            void total;
        }
    }
    // Today, before the timer started: a morning block and the weekly sync for the signed-in person.
    const tk = toKey(today);
    if (!isWeekend(today)) {
        out.push({ id: `e${n++}`, personId: "susmoy", date: tk, projectId: "website", taskId: "t4", minutes: 90, start: "09:00", source: "timer" });
    }
    return out;
};

export interface Leave {
    id: string;
    personId: string;
    type: "Holiday" | "Sick day" | "Special leave" | "Unpaid leave";
    from: string;
    to: string;
    status: "Waiting" | "Approved" | "Declined";
    reason?: string;
}

export const LEAVES: Leave[] = [
    { id: "l1", personId: "susmoy", type: "Holiday", from: d(3), to: d(3), status: "Approved", reason: "Family visit" },
    { id: "l2", personId: "tania", type: "Sick day", from: d(-3), to: d(-2), status: "Approved" },
    { id: "l3", personId: "lars", type: "Holiday", from: d(8), to: d(12), status: "Waiting", reason: "Christmas trip" },
    { id: "l4", personId: "emma", type: "Holiday", from: d(1), to: d(2), status: "Approved" },
    { id: "l5", personId: "susmoy", type: "Holiday", from: d(-40), to: d(-38), status: "Approved" },
];

export const HOLIDAYS: { date: string; name: string; country: Person["country"] }[] = [
    { date: "2026-12-16", name: "Victory Day", country: "Bangladesh" },
    { date: "2026-12-25", name: "Christmas Day", country: "Netherlands" },
    { date: "2026-12-25", name: "Christmas Day", country: "Denmark" },
    { date: "2026-12-25", name: "Christmas Day", country: "Bangladesh" },
    { date: "2026-12-26", name: "Second Christmas Day", country: "Netherlands" },
    { date: "2027-01-01", name: "New Year's Day", country: "Netherlands" },
    { date: "2027-02-21", name: "Language Martyrs' Day", country: "Bangladesh" },
];

export const LEAVE_BALANCE = { allowance: 25, taken: 9, planned: 1 };

export interface Expense {
    id: string;
    personId: string;
    date: string;
    amount: number;
    currency: "EUR" | "BDT" | "DKK";
    rate: number;
    category: string;
    projectId: string;
    description: string;
    receipt: string;
    status: "Draft" | "Sent" | "Approved" | "Paid";
}

export const EXPENSE_CATEGORIES = ["Travel", "Accommodation", "Meals", "Software", "Office supplies", "Training"];

export const EXPENSES: Expense[] = [
    { id: "x1", personId: "susmoy", date: d(-6), amount: 2400, currency: "BDT", rate: 0.0077, category: "Travel", projectId: "website", description: "Taxi to client workshop", receipt: "R-2026-0412.pdf", status: "Draft" },
    { id: "x2", personId: "susmoy", date: d(-4), amount: 18.5, currency: "EUR", rate: 1, category: "Software", projectId: "app", description: "Icon set licence", receipt: "R-2026-0413.pdf", status: "Draft" },
    { id: "x3", personId: "susmoy", date: d(-32), amount: 240, currency: "EUR", rate: 1, category: "Training", projectId: INTERNAL_ID, description: "UX conference ticket", receipt: "R-2026-0377.pdf", status: "Paid" },
    { id: "x4", personId: "lars", date: d(-10), amount: 1350, currency: "DKK", rate: 0.134, category: "Travel", projectId: "viteia", description: "Train to Amsterdam", receipt: "R-2026-0401.pdf", status: "Sent" },
    { id: "x5", personId: "emma", date: d(-9), amount: 96.4, currency: "EUR", rate: 1, category: "Meals", projectId: "ideal", description: "Partner dinner Utrecht", receipt: "R-2026-0402.pdf", status: "Sent" },
    { id: "x6", personId: "tania", date: d(-12), amount: 5200, currency: "BDT", rate: 0.0077, category: "Office supplies", projectId: INTERNAL_ID, description: "Drawing tablet", receipt: "R-2026-0398.pdf", status: "Approved" },
];

export interface InboxItem {
    id: string;
    kind: "decide" | "info";
    type: "Approval" | "Handover" | "Review" | "Mention" | "Decision" | "System" | "Assigned";
    title: string;
    body: string;
    from: string;
    at: string;
    taskId?: string;
    done?: boolean;
    archived?: boolean;
    read?: boolean;
    actions?: ("Accept" | "Decline" | "Approve")[];
}

export const INBOX: InboxItem[] = [
    { id: "i1", kind: "decide", type: "Review", title: "Approve the final version of Homepage design", body: "Tania approved the final version. Your approval is the last one before the version locks.", from: "tania", at: d(0), taskId: "t3", actions: ["Approve", "Decline"] },
    { id: "i2", kind: "decide", type: "Handover", title: "Lars wants to hand over “Design QA on staging”", body: "Lars asks you to take over the remaining QA checks. Accepting makes you Responsible.", from: "lars", at: d(-1), taskId: "t4", actions: ["Accept", "Decline"] },
    { id: "i3", kind: "info", type: "Mention", title: "Jose mentioned you in D2.1 Market analysis report", body: "“@Susmoy please add the Danish market to the competitor table.”", from: "jose", at: d(-1), taskId: "t1" },
    { id: "i4", kind: "info", type: "Assigned", title: "You are Responsible on “Kick-off meeting minutes”", body: "Neeli assigned you as Responsible. Accountable: Neeli. Due in 9 days.", from: "neeli", at: d(-3), taskId: "t2" },
    { id: "i5", kind: "info", type: "System", title: "Your leave on " + d(3).split("-").reverse().join("-") + " was approved", body: "Approved by Jose. It is already in your Time and in the team calendar.", from: "jose", at: d(-2), read: true },
    { id: "i6", kind: "decide", type: "Decision", title: "Partner input for D2.1 is late", body: "Due date passed 2 days ago. Choose: extend the due date, reassign or escalate to the coordinator.", from: "system", at: d(0), taskId: "t6", actions: ["Accept", "Decline"] },
];

export const ACTIVITY = [
    { at: d(0), by: "jose", text: "moved Homepage design sign-off to Responsible sign-off", projectId: "website" },
    { at: d(0), by: "emma", text: "uploaded Interview_notes_DK.docx to D2.1", projectId: "viteia" },
    { at: d(-1), by: "neeli", text: "approved the November month for Mahbubul", projectId: INTERNAL_ID },
    { at: d(-1), by: "rafi", text: "imported the RACI Excel plan (42 tasks, 3 conflicts resolved)", projectId: "viteia" },
    { at: d(-2), by: "tania", text: "finished Careers page copy", projectId: "website" },
    { at: d(-3), by: "neeli", text: "created the IDEAL kick-off task list", projectId: "ideal" },
];

export const FILES = [
    { id: "f1", name: "VITEIA_Proposal_PartB.pdf", projectId: "viteia", folder: "01 Proposal", size: "4.2 MB", by: "neeli", at: d(-40), version: 1 },
    { id: "f2", name: "D2.1_Market_analysis_draft.docx", projectId: "viteia", folder: "03 Deliverables", size: "1.1 MB", by: "susmoy", at: d(-1), version: 6 },
    { id: "f3", name: "Interview_notes_DK.docx", projectId: "viteia", folder: "04 Working files", size: "220 KB", by: "emma", at: d(0), version: 1 },
    { id: "f4", name: "IDEAL_Grant_Agreement.pdf", projectId: "ideal", folder: "02 Contract", size: "2.8 MB", by: "neeli", at: d(-30), version: 1 },
    { id: "f5", name: "Homepage_v4.fig", projectId: "website", folder: "Design", size: "18 MB", by: "tania", at: d(-2), version: 4 },
    { id: "f6", name: "Sitemap.xlsx", projectId: "website", folder: "Discovery", size: "64 KB", by: "jose", at: d(-20), version: 2 },
    { id: "f7", name: "App_brief.pdf", projectId: "app", folder: "Discovery", size: "540 KB", by: "rafi", at: d(-12), version: 1 },
];

export const RISKS = [
    { id: "r1", projectId: "viteia", title: "Partner data arrives late for D2.1", likelihood: 3, impact: 3, owner: "jose", status: "Open", mitigation: "Weekly reminder and a fallback desk-research section." },
    { id: "r2", projectId: "viteia", title: "Key designer leaves during WP3", likelihood: 1, impact: 3, owner: "neeli", status: "Open", mitigation: "Document design decisions in the Book." },
    { id: "r3", projectId: "ideal", title: "Pilot schools withdraw", likelihood: 2, impact: 2, owner: "emma", status: "Watching", mitigation: "Recruit one reserve school per country." },
];

export const DELIVERABLES = [
    { code: "D2.1", title: "Market analysis report", projectId: "viteia", wp: "WP2", due: d(5), type: "Report", level: "Public", stage: "Drafting", accountable: "jose" },
    { code: "D1.1", title: "Project handbook", projectId: "ideal", wp: "WP1", due: d(14), type: "Report", level: "Sensitive", stage: "Drafting", accountable: "neeli" },
    { code: "D5.1", title: "Communication plan", projectId: "viteia", wp: "WP5", due: d(24), type: "Report", level: "Public", stage: "Not started", accountable: "emma" },
    { code: "M1", title: "Consortium agreement signed", projectId: "ideal", wp: "WP1", due: d(20), type: "Milestone", level: "-", stage: "In review", accountable: "neeli" },
];

export const CURRENT_USER_ID = "susmoy";

// People added on the People page (Add person). Kept in localStorage and merged into PEOPLE and
// project members at start, so a new hire shows up in every picker, on Today and in Time.
const ADDED_KEY = "smartavatar-added-people-v1";
type Added = { person: Person; projectIds: string[] };
const readAdded = (): Added[] => {
    try { return JSON.parse(localStorage.getItem(ADDED_KEY) ?? "[]") as Added[]; } catch { return []; }
};
const applyAdded = ({ person, projectIds }: Added) => {
    if (!PEOPLE.some((p) => p.id === person.id)) PEOPLE.push(person);
    for (const pr of PROJECTS) if ((projectIds.includes(pr.id) || pr.id === "internal") && !pr.members.includes(person.id)) pr.members.push(person.id);
};
if (typeof localStorage !== "undefined") readAdded().forEach(applyAdded);

export const addPerson = (person: Person, projectIds: string[]) => {
    applyAdded({ person, projectIds });
    localStorage.setItem(ADDED_KEY, JSON.stringify([...readAdded(), { person, projectIds }]));
};

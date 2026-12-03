// Time, Week (SRS 6.5, FR-039 to FR-043): one row per project line, days across, 30-minute steps,
// a note per line of up to 140 characters, Copy last week into empty days, leave and holidays grey.
// A confirmed or approved month is locked (FR-040).
import { useState } from "react";
import { ChevronLeft, ChevronRight, Copy01, Lock01, Plus, Trash01 } from "@untitledui/icons";
import { useSearchParams } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { addDays, dayName, fmtDate, fmtMin, isWeekend, startOfWeek, toKey, weekNumber, fromKey } from "@/data/dates";
import { CURRENT_USER_ID, INTERNAL_CATEGORIES, INTERNAL_ID, PROJECTS, type TimeEntry, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { holidayOn, leaveOn } from "./time-utils";

interface Line {
    key: string;
    projectId: string;
    taskId?: string;
    category?: string;
}
const lineKey = (e: { projectId: string; taskId?: string; category?: string }) => `${e.projectId}|${e.taskId ?? ""}|${e.category ?? ""}`;

export const TimeWeek = () => {
    const s = useStore();
    const { entries, leaves, me, todayKey, tasks, addEntry, removeEntry, updateEntry, monthRecord, setToast, toastUndo, isBlocked } = s;
    const [params] = useSearchParams();
    const start = params.get("day") ? startOfWeek(fromKey(params.get("day")!)) : startOfWeek(new Date(s.now));
    const [offset, setOffset] = useState(0);
    const [extra, setExtra] = useState<Line[]>([]);
    const [adding, setAdding] = useState(false);
    const monday = addDays(start, offset * 7);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const keys = days.map(toKey);
    const mine = entries.filter((e) => e.personId === CURRENT_USER_ID && keys.includes(e.date));
    const lines: Line[] = [];
    for (const e of mine) if (!lines.some((l) => l.key === lineKey(e))) lines.push({ key: lineKey(e), projectId: e.projectId, taskId: e.taskId, category: e.category });
    for (const l of extra) if (!lines.some((x) => x.key === l.key)) lines.push(l);
    const maxDay = toKey(addDays(new Date(s.now), 31));
    const locked = (k: string) => monthRecord(CURRENT_USER_ID, k.slice(0, 7)).status !== "Open";

    const cellMin = (l: Line, k: string) => mine.filter((e) => lineKey(e) === l.key && e.date === k).reduce((a, e) => a + e.minutes, 0);
    const setCell = (l: Line, k: string, raw: string) => {
        if (locked(k)) return setToast("This month is confirmed. Withdraw it in Month to change hours.");
        if (k > maxDay) return setToast("Hours can be logged up to one month ahead.");
        if (isBlocked(l.taskId, "hours")) return setToast("This work package is frozen for hours (FR-071). Ask the project manager.");
        const hours = raw.trim() === "" ? 0 : Number(raw.replace(",", "."));
        if (Number.isNaN(hours) || hours < 0) return;
        if (Math.round(hours * 2) !== hours * 2) return setToast("Use 30-minute steps, for example 1.5 (not 1.25).");
        const existing = mine.filter((e) => lineKey(e) === l.key && e.date === k);
        const minutes = Math.round(hours * 60);
        if (minutes === existing.reduce((a, e) => a + e.minutes, 0)) return;
        toastUndo(`${hours}h saved for ${dayName(fromKey(k))}`);
        existing.forEach((e, i) => (i === 0 && minutes > 0 ? updateEntry(e.id, { minutes }) : removeEntry(e.id)));
        if (!existing.length && minutes > 0) addEntry({ date: k, projectId: l.projectId, taskId: l.taskId, category: l.category, minutes, note: noteOf(l), source: "manual" });
    };
    const noteOf = (l: Line) => mine.find((e) => lineKey(e) === l.key && e.note && !e.note.startsWith("meeting:"))?.note;
    const setNote = (l: Line, note: string) => mine.filter((e) => lineKey(e) === l.key).forEach((e) => updateEntry(e.id, { note: note || undefined }));
    const removeLine = (l: Line) => {
        toastUndo("Line removed");
        mine.filter((e) => lineKey(e) === l.key && !locked(e.date)).forEach((e) => removeEntry(e.id));
        setExtra((x) => x.filter((y) => y.key !== l.key));
    };
    const copyLastWeek = () => {
        const prev = entries.filter((e) => e.personId === CURRENT_USER_ID && keys.map((k) => toKey(addDays(fromKey(k), -7))).includes(e.date));
        let n = 0;
        toastUndo("Copied last week into empty days");
        keys.forEach((k, i) => {
            const d = days[i];
            if (isWeekend(d) || locked(k) || mine.some((e) => e.date === k) || leaveOn(leaves, CURRENT_USER_ID, k) || holidayOn(me, k)) return;
            prev.filter((e) => e.date === toKey(addDays(d, -7))).forEach((e: TimeEntry) => {
                addEntry({ date: k, projectId: e.projectId, taskId: e.taskId, category: e.category, minutes: e.minutes, note: e.note?.startsWith("meeting:") ? undefined : e.note, source: "copied" });
                n++;
            });
        });
        if (!n) setToast("No empty days to fill this week");
    };
    const label = (l: Line) => {
        const t = tasks.find((x) => x.id === l.taskId);
        return { title: t?.title ?? l.category ?? projectById(l.projectId)?.name ?? "", sub: `${projectById(l.projectId)?.name}${t?.wp ? ` · ${t.wp}` : ""}`, color: projectById(l.projectId)?.color };
    };
    const lineOptions = [
        ...tasks.filter((t) => t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID)).map((t) => ({ id: `task:${t.id}`, label: t.title, supportingText: projectById(t.projectId)?.name })),
        ...PROJECTS.filter((p) => p.id !== INTERNAL_ID).map((p) => ({ id: `proj:${p.id}`, label: p.name, supportingText: "Whole project" })),
        ...INTERNAL_CATEGORIES.map((c) => ({ id: `cat:${c}`, label: c, supportingText: "SmartAvatar internal" })),
    ];
    const dayTotal = (k: string) => mine.filter((e) => e.date === k).reduce((a, e) => a + e.minutes, 0);
    const weekTotal = mine.reduce((a, e) => a + e.minutes, 0);

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                    <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous week" onClick={() => setOffset(offset - 1)} />
                    <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next week" onClick={() => setOffset(offset + 1)} />
                </div>
                <h2 className="text-lg font-semibold text-primary">{offset === 0 ? "This week" : offset === -1 ? "Last week" : offset === 1 ? "Next week" : `Week ${weekNumber(monday)}`} · {fmtDate(monday).slice(0, 5)} to {fmtDate(days[6]).slice(0, 5)}</h2>
                <div className="ml-auto flex items-center gap-3">
                    <span className="text-sm text-tertiary">Total <b className="ml-1 text-lg text-primary">{fmtMin(weekTotal)}</b></span>
                    <Button size="sm" color="secondary" iconLeading={Copy01} onClick={copyLastWeek}>Copy last week</Button>
                </div>
            </div>

            <div className="overflow-x-auto rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset">
                <table className="w-full min-w-[960px] text-sm">
                    <thead>
                        <tr className="border-b border-secondary bg-secondary text-xs font-semibold text-tertiary">
                            <th className="w-72 px-4 py-3 text-left">Project line</th>
                            {days.map((d, i) => {
                                const k = keys[i];
                                return (
                                    <th key={k} className={cx("px-1 py-3 text-center", k === todayKey && "text-brand-secondary", isWeekend(d) && "text-quaternary")}>
                                        {dayName(d)} <span className="font-normal">{fmtDate(d).slice(0, 5)}</span>
                                        {locked(k) && <Lock01 className="ml-1 inline size-3" />}
                                    </th>
                                );
                            })}
                            <th className="px-3 py-3 text-right">Total</th>
                            <th className="w-10" />
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map((l) => {
                            const lb = label(l);
                            const total = keys.reduce((a, k) => a + cellMin(l, k), 0);
                            return (
                                <tr key={l.key} className="group border-b border-secondary">
                                    <td className="px-4 py-2">
                                        <div className="flex items-start gap-2.5">
                                            <span className="mt-1 h-8 w-1 shrink-0 rounded-full" style={{ background: lb.color }} />
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-semibold text-primary">{lb.title}</p>
                                                <input defaultValue={noteOf(l) ?? ""} maxLength={140} onBlur={(e) => setNote(l, e.target.value)} placeholder="Add a note (140)" className="w-full bg-transparent text-xs text-tertiary outline-none placeholder:text-quaternary focus:text-secondary" />
                                            </div>
                                        </div>
                                    </td>
                                    {keys.map((k, i) => {
                                        const lv = leaveOn(leaves, CURRENT_USER_ID, k);
                                        const hol = holidayOn(me, k);
                                        const v = cellMin(l, k);
                                        if (lv || hol) return <td key={k} className="bg-secondary px-1 text-center text-xs text-quaternary">{lv ? (lv.type === "Sick day" ? "Sick day" : "Leave") : hol!.name.split(" ")[0]}</td>;
                                        return (
                                            <td key={k} className={cx("px-1 py-2 text-center", isWeekend(days[i]) && "bg-secondary_alt")}>
                                                <input
                                                    key={`${k}-${v}`}
                                                    defaultValue={v ? String(v / 60) : ""}
                                                    disabled={locked(k)}
                                                    inputMode="decimal"
                                                    aria-label={`${lb.title} ${dayName(days[i])}`}
                                                    onBlur={(e) => setCell(l, k, e.target.value)}
                                                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                                                    placeholder="–"
                                                    className={cx("h-9 w-16 rounded-lg text-center text-sm font-semibold outline-none placeholder:text-quaternary focus:ring-2 focus:ring-brand", v ? "bg-brand-primary text-primary" : "bg-secondary_alt text-secondary", locked(k) && "opacity-60")}
                                                />
                                            </td>
                                        );
                                    })}
                                    <td className="px-3 text-right font-semibold text-primary">{fmtMin(total)}</td>
                                    <td>
                                        <button type="button" aria-label="Remove line" onClick={() => removeLine(l)} className="rounded-md p-1.5 text-fg-quaternary opacity-0 group-hover:opacity-100 hover:text-fg-error-primary">
                                            <Trash01 className="size-4" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        <tr className="border-b border-secondary">
                            <td className="px-4 py-3" colSpan={10}>
                                {adding ? (
                                    <div className="w-96">
                                        <Select
                                            size="sm"
                                            aria-label="Add a project line"
                                            placeholder="Pick a task, project or internal category"
                                            items={lineOptions}
                                            onSelectionChange={(k) => {
                                                const v = String(k);
                                                const t = v.startsWith("task:") ? tasks.find((x) => x.id === v.slice(5)) : undefined;
                                                const line = t ? { projectId: t.projectId, taskId: t.id } : v.startsWith("proj:") ? { projectId: v.slice(5) } : { projectId: INTERNAL_ID, category: v.slice(4) };
                                                setExtra((x) => [...x, { ...line, key: lineKey(line) }]);
                                                setAdding(false);
                                            }}
                                        >
                                            {(i) => <Select.Item id={i.id} label={i.label} supportingText={i.supportingText} />}
                                        </Select>
                                    </div>
                                ) : (
                                    <Button size="sm" color="link-color" iconLeading={Plus} onClick={() => setAdding(true)}>Add a line</Button>
                                )}
                            </td>
                        </tr>
                    </tbody>
                    <tfoot>
                        <tr className="bg-secondary text-xs font-semibold text-tertiary">
                            <td className="px-4 py-3">Day total</td>
                            {keys.map((k) => <td key={k} className="text-center text-sm text-primary">{dayTotal(k) ? fmtMin(dayTotal(k)) : "–"}</td>)}
                            <td className="px-3 text-right text-sm text-brand-secondary">{fmtMin(weekTotal)}</td>
                            <td />
                        </tr>
                    </tfoot>
                </table>
            </div>
            <p className="text-sm text-tertiary">Type hours in 30-minute steps (1.5 = 1h 30m) and press Enter. Leave, sick days and public holidays are filled in for you.</p>
        </div>
    );
};

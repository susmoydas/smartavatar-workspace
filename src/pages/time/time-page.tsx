// Time (SRS 6.5): tabs Week, Month, Workload, Report. Log hours is always visible.
// Workload and Report carry the admin cue for people who see everyone.
import { useState } from "react";
import { Shield01 } from "@untitledui/icons";
import { useSearchParams } from "react-router";
import { Card, PageHeader, Segmented } from "@/components/app/ui";
import { fmtMin } from "@/data/dates";
import { CURRENT_USER_ID, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { TimeMonth } from "./time-month";
import { TimeBreakdown, TimeTeam, TimeWorkload } from "./time-team";
import { PROJECT_SHARES } from "./time-utils";
import { BarsChart, DonutChart } from "@/components/app/charts";
import { addDays, startOfWeek, toKey, weekNumber } from "@/data/dates";
import { TimeWeek } from "./time-week";
import { TimeToday } from "./time-today";

type Tab = "day" | "week" | "month" | "workload" | "report";

const Cue = ({ label }: { label: string }) => (
    <span className="inline-flex items-center gap-1.5 text-brand-secondary" title="Restricted: admins, project managers, project owners and people who may see others' hours">
        {label} <Shield01 className="size-3.5" />
    </span>
);

const MyReport = () => {
    const { entries, todayKey, now } = useStore();
    const mine = entries.filter((e) => e.personId === CURRENT_USER_ID);
    const month = mine.filter((e) => e.date.startsWith(todayKey.slice(0, 7)));
    const total = month.reduce((a, e) => a + e.minutes, 0);
    const monday = startOfWeek(new Date(now));
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(monday, (i - 7) * 7)).map((w) => ({ week: `W${weekNumber(w)}`, hours: Math.round(mine.filter((e) => e.date >= toKey(w) && e.date < toKey(addDays(w, 7))).reduce((a, e) => a + e.minutes, 0) / 6) / 10 }));
    return (
        <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Where your time went this month" action={<span className="font-semibold text-primary">{fmtMin(total)}</span>}>
                <DonutChart data={PROJECT_SHARES(month).map(([pid, min]) => ({ name: projectById(pid)?.name ?? pid, value: Math.round(min / 6) / 10, color: projectById(pid)?.color ?? "#98A2B3" }))} centerLabel="This month" centerValue={fmtMin(total)} unit="h" />
            </Card>
            <Card title="Your hours per week">
                <BarsChart data={weeks} x="week" y="hours" />
            </Card>
        </div>
    );
};

export const TimePage = () => {
    const { isManager } = useStore();
    const [params, setParams] = useSearchParams();
    const [sub, setSub] = useState<"team" | "byproject">("team");
    const tab = (params.get("tab") as Tab) || "day";
    const current: Tab = ["day", "week", "month", "workload", "report"].includes(tab) ? tab : "day";
    return (
        <>
            <PageHeader title="Time" subtitle="Pick the day, tap the time next to what you worked on. Done." />
            <div className="mb-8 overflow-x-auto">
                <Segmented
                    value={current}
                    onChange={(v) => setParams({ tab: v })}
                    options={[
                        { id: "day", label: "Day" },
                        { id: "week", label: "Week" },
                        { id: "month", label: "Month" },
                        { id: "workload", label: isManager ? <Cue label="Workload" /> : "Workload" },
                        { id: "report", label: isManager ? <Cue label="Report" /> : "Report" },
                    ]}
                />
            </div>
            {current === "day" && <TimeToday />}
            {current === "week" && <TimeWeek />}
            {current === "month" && <TimeMonth />}
            {current === "workload" && <TimeWorkload />}
            {current === "report" &&
                (isManager ? (
                    <div className="flex flex-col gap-6">
                        <Segmented size="sm" value={sub} onChange={setSub} options={[{ id: "team", label: "Team time" }, { id: "byproject", label: "Hours by project" }]} />
                        {sub === "team" ? <TimeTeam /> : <TimeBreakdown />}
                    </div>
                ) : (
                    <MyReport />
                ))}
        </>
    );
};

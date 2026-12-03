// Charts built on Untitled UI's charts-base (tooltip, legend, active dot) and Recharts.
// Colours come from Untitled tokens so the brand (green) and the utility palette stay consistent.
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartActiveDot, ChartTooltipContent } from "@/components/application/charts/charts-base";

/** SVG presentation attributes cannot read CSS variables, so resolve Untitled tokens to real colours. */
export const resolve = (c: string) => {
    const m = c.match(/^var\((--[^)]+)\)$/);
    if (!m || typeof window === "undefined") return c;
    return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || c;
};

/** Untitled legend styling, with the dot coloured from the series (Untitled's base legend expects a Tailwind class). */
const SeriesLegend = ({ payload }: { payload?: { value?: string; color?: string }[] }) => (
    <ul className="flex -translate-y-2 flex-row justify-end gap-3">
        {payload?.map((e, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-tertiary">
                <span className="block size-2 rounded-full ring-[0.5px] ring-black/10 ring-inset" style={{ background: e.color }} />
                {e.value}
            </li>
        ))}
    </ul>
);

const axis = { tickLine: false, axisLine: false, fontSize: 12, stroke: "#A4A7AE" } as const;

/** Simple vertical bars, one series. */
export const BarsChart = ({ data, x, y, height = 240, unit = "h", color = "var(--color-utility-brand-600)" }: { data: Record<string, string | number>[]; x: string; y: string; height?: number; unit?: string; color?: string }) => (
    <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -12, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke={resolve("var(--color-border-secondary)")} />
                <XAxis dataKey={x} {...axis} />
                <YAxis {...axis} width={44} />
                <Tooltip cursor={{ fill: "var(--color-bg-secondary)" }} content={<ChartTooltipContent formatter={(v) => `${v}${unit}`} />} />
                <Bar dataKey={y} fill={resolve(color)} radius={[6, 6, 0, 0]} maxBarSize={40} />
            </BarChart>
        </ResponsiveContainer>
    </div>
);

/** Stacked bars, one colour per series (for example hours per project per person). */
export const StackedBarsChart = ({ data, x, series, height = 280, unit = "h", horizontal }: { data: Record<string, string | number>[]; x: string; series: { key: string; label: string; color: string }[]; height?: number; unit?: string; horizontal?: boolean }) => (
    <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 8 : -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={!!horizontal} horizontal={!horizontal} stroke={resolve("var(--color-border-secondary)")} />
                {horizontal ? (
                    <>
                        <XAxis type="number" {...axis} />
                        <YAxis type="category" dataKey={x} {...axis} width={96} />
                    </>
                ) : (
                    <>
                        <XAxis dataKey={x} {...axis} />
                        <YAxis {...axis} width={44} />
                    </>
                )}
                <Tooltip cursor={{ fill: "var(--color-bg-secondary)" }} content={<ChartTooltipContent formatter={(v) => `${v}${unit}`} />} />
                <Legend verticalAlign="top" align="right" content={<SeriesLegend />} />
                {series.map((s, i) => (
                    <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={resolve(s.color)} radius={i === series.length - 1 ? (horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0} maxBarSize={36} />
                ))}
            </BarChart>
        </ResponsiveContainer>
    </div>
);

/** Line chart with Untitled's active dot. */
export const TrendChart = ({ data, x, series, height = 240, unit = "h" }: { data: Record<string, string | number>[]; x: string; series: { key: string; label: string; color: string; dashed?: boolean }[]; height?: number; unit?: string }) => (
    <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke={resolve("var(--color-border-secondary)")} />
                <XAxis dataKey={x} {...axis} />
                <YAxis {...axis} width={44} />
                <Tooltip content={<ChartTooltipContent formatter={(v) => `${v}${unit}`} />} />
                {series.length > 1 && <Legend verticalAlign="top" align="right" content={<SeriesLegend />} />}
                {series.map((s) => (
                    <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={resolve(s.color)} strokeWidth={2} strokeDasharray={s.dashed ? "4 4" : undefined} dot={false} activeDot={<ChartActiveDot />} />
                ))}
            </LineChart>
        </ResponsiveContainer>
    </div>
);

/** Donut with the total in the middle and a legend beside it. */
export const DonutChart = ({ data, centerLabel, centerValue, height = 200, unit = "" }: { data: { name: string; value: number; color: string }[]; centerLabel: string; centerValue: string; height?: number; unit?: string }) => (
    <div className="flex items-center gap-6">
        <div className="relative shrink-0" style={{ width: height, height }}>
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Tooltip content={<ChartTooltipContent isPieChart formatter={(v) => `${v}${unit}`} />} />
                    <Pie data={data} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none">
                        {data.map((d) => (
                            <Cell key={d.name} fill={resolve(d.color)} />
                        ))}
                    </Pie>
                </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xs text-tertiary">{centerLabel}</span>
                <span className="text-xl font-semibold text-primary">{centerValue}</span>
            </div>
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-2">
            {data.map((d) => (
                <li key={d.name} className="flex items-center gap-2 text-sm">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                    <span className="truncate text-secondary">{d.name}</span>
                    <span className="ml-auto font-semibold text-primary">{d.value}{unit}</span>
                </li>
            ))}
        </ul>
    </div>
);

/** Status colours from the Untitled utility palette. */
export const STATUS_COLORS: Record<string, string> = {
    "To do": "var(--color-utility-neutral-300)",
    "In progress": "var(--color-utility-brand-500)",
    "Responsible sign-off": "var(--color-utility-orange-400)",
    Locked: "var(--color-utility-blue-400)",
    "In review": "var(--color-utility-purple-400)",
    Done: "var(--color-utility-emerald-600)",
};

/** Tiny line for metric cards. */
export const Sparkline = ({ data, color = "var(--color-utility-brand-600)" }: { data: number[]; color?: string }) => (
    <div className="h-12 w-24">
        <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.map((v, i) => ({ i, v }))}>
                <Line type="monotone" dataKey="v" stroke={resolve(color)} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
        </ResponsiveContainer>
    </div>
);

/** Tiny donut for metric cards. */
export const MiniDonut = ({ data }: { data: { value: number; color: string }[] }) => (
    <div className="size-14">
        <ResponsiveContainer width="100%" height="100%">
            <PieChart>
                <Pie data={data.filter((d) => d.value)} dataKey="value" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                    {data.filter((d) => d.value).map((d, i) => <Cell key={i} fill={resolve(d.color)} />)}
                </Pie>
            </PieChart>
        </ResponsiveContainer>
    </div>
);

/** Untitled "metric item" card: label, big number, hint, optional small chart. Whole card is clickable. */
export const MetricCard = ({ label, value, hint, tone = "default", chart, onClick }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "error" | "warning"; chart?: React.ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick} className="flex items-end gap-3 rounded-xl bg-primary p-5 text-left shadow-xs ring-1 ring-secondary ring-inset transition hover:ring-primary">
        <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-tertiary">{label}</p>
            <p className={`mt-2 text-display-sm font-semibold ${tone === "error" ? "text-error-primary" : tone === "warning" ? "text-warning-primary" : "text-primary"}`}>{value}</p>
            {hint && <p className="mt-1 truncate text-sm text-tertiary">{hint}</p>}
        </div>
        {chart}
    </button>
);

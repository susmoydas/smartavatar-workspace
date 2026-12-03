// New project, one decision per step (PRD 12): type → how → details → team → review.
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, File04, Globe01, Plus, Users01 } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { PersonAvatar } from "@/components/app/ui";
import { fmtDate } from "@/data/dates";
import { PEOPLE, type ProjectType } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

const STEPS = ["Type", "Start from", "Details", "Team", "Review"];
const COLORS = ["#2970FF", "#12B76A", "#F79009", "#7A5AF8", "#EE46BC", "#06AED4"];
const TINTS: Record<string, [string, string]> = { "#2970FF": ["#EFF4FF", "#004EEB"], "#12B76A": ["#ECFDF3", "#067647"], "#F79009": ["#FFFAEB", "#B54708"], "#7A5AF8": ["#F4F3FF", "#5925DC"], "#EE46BC": ["#FDF2FA", "#C11574"], "#06AED4": ["#ECFDFF", "#0E7090"] };

const Choice = ({ on, onClick, icon, title, sub }: { on: boolean; onClick: () => void; icon: React.FC<{ className?: string }>; title: string; sub: string }) => (
    <button type="button" onClick={onClick} className={cx("flex items-start gap-4 rounded-xl p-5 text-left ring-1 ring-inset", on ? "bg-brand-primary ring-2 ring-brand-solid" : "bg-primary ring-secondary hover:bg-primary_hover")}>
        <FeaturedIcon icon={icon} color="brand" theme="light" size="md" />
        <span className="flex-1">
            <span className="block font-semibold text-primary">{title}</span>
            <span className="mt-1 block text-sm text-tertiary">{sub}</span>
        </span>
        {on && <Check className="size-5 text-fg-brand-primary" />}
    </button>
);

export const NewProjectPage = () => {
    const { addProject, setToast, allProjects, me } = useStore();
    const nav = useNavigate();
    const [step, setStep] = useState(0);
    const [type, setType] = useState<ProjectType | null>(null);
    const [from, setFrom] = useState<"blank" | "template" | "pdf" | "raci" | null>(null);
    const [name, setName] = useState("");
    const [owner, setOwner] = useState("jose");
    const [start, setStart] = useState("2027-01-01");
    const [end, setEnd] = useState("2027-12-31");
    const [color, setColor] = useState(COLORS[3]);
    const [members, setMembers] = useState<string[]>(["jose", me.id]);
    const canNext = [!!type, !!from, !!name && start <= end, members.length > 0, true][step];
    const code = `SA-2026-${String(16 + allProjects.length).padStart(3, "0")}`;

    const create = () => {
        const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        addProject({
            id, name, code, type: type!, color, tint: TINTS[color][0], ink: TINTS[color][1], ownerId: owner, pmId: owner, status: "Draft", size: "Small", start, end,
            members, workPackages: [], phases: type === "internal" ? ["Discovery", "Build", "Launch"] : undefined, description: "", funder: type === "eu" ? "Horizon Europe" : undefined,
        });
        setToast(`${name} created as a draft`);
        nav(`/projects/${id}`);
    };

    return (
        <div className="mx-auto max-w-2xl">
            <button type="button" onClick={() => nav("/projects")} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-tertiary hover:text-secondary">
                <ArrowLeft className="size-4" /> Projects
            </button>
            <ol className="mb-10 flex items-center gap-2">
                {STEPS.map((s, i) => (
                    <li key={s} className="flex flex-1 flex-col gap-2">
                        <span className={cx("h-1.5 rounded-full", i <= step ? "bg-brand-solid" : "bg-tertiary")} />
                        <span className={cx("text-xs font-semibold", i === step ? "text-brand-secondary" : "text-quaternary")}>{s}</span>
                    </li>
                ))}
            </ol>

            {step === 0 && (
                <>
                    <h1 className="text-display-xs font-semibold text-primary">What kind of project?</h1>
                    <div className="mt-6 flex flex-col gap-3">
                        <Choice on={type === "eu"} onClick={() => setType("eu")} icon={Globe01} title="EU funded" sub="Work packages, deliverables, gates and partners. Timesheets follow the Horizon Europe layout." />
                        <Choice on={type === "internal"} onClick={() => setType("internal")} icon={Users01} title="Internal or client" sub="A website, an app launch or a digital transformation. Phases and milestones, nothing more." />
                    </div>
                </>
            )}
            {step === 1 && (
                <>
                    <h1 className="text-display-xs font-semibold text-primary">How do you want to start?</h1>
                    <div className="mt-6 flex flex-col gap-3">
                        {type === "eu" && <Choice on={from === "pdf"} onClick={() => setFrom("pdf")} icon={File04} title="Import the proposal PDF" sub="We read work packages, deliverables and dates. You check everything before it is saved." />}
                        <Choice on={from === "raci"} onClick={() => setFrom("raci")} icon={Users01} title="Import a RACI Excel" sub="Tasks with Responsible and Accountable, in one go." />
                        {type === "internal" && <Choice on={from === "template"} onClick={() => setFrom("template")} icon={File04} title="Use a template" sub="App launch, Website or Digital transformation, with suggested phases and tasks." />}
                        <Choice on={from === "blank"} onClick={() => setFrom("blank")} icon={Plus} title="Start blank" sub="Add tasks yourself." />
                    </div>
                </>
            )}
            {step === 2 && (
                <>
                    <h1 className="text-display-xs font-semibold text-primary">The basics</h1>
                    <div className="mt-6 flex flex-col gap-5">
                        <Input label="Project name" value={name} onChange={setName} placeholder={type === "eu" ? "e.g. VITEIA" : "e.g. Client portal"} hint={`Code ${code} is made for you.`} />
                        <Select label="Project owner" selectedKey={owner} onSelectionChange={(k) => setOwner(String(k))} items={PEOPLE.filter((p) => p.role !== "member").map((p) => ({ id: p.id, label: p.name }))}>
                            {(i) => <Select.Item id={i.id} label={i.label} />}
                        </Select>
                        <div className="grid grid-cols-2 gap-4">
                            <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-secondary">Start</span><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="rounded-lg px-3 py-2.5 text-sm shadow-xs ring-1 ring-primary ring-inset" /></label>
                            <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-secondary">End</span><input type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} className="rounded-lg px-3 py-2.5 text-sm shadow-xs ring-1 ring-primary ring-inset" /></label>
                        </div>
                        <div>
                            <p className="mb-2 text-sm font-medium text-secondary">Colour</p>
                            <div className="flex gap-2">{COLORS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => setColor(c)} className={cx("size-8 rounded-full ring-offset-2", color === c && "ring-2 ring-brand-solid")} style={{ background: c }} />)}</div>
                        </div>
                    </div>
                </>
            )}
            {step === 3 && (
                <>
                    <h1 className="text-display-xs font-semibold text-primary">Who works on it?</h1>
                    <p className="mt-2 text-md text-tertiary">Members see the project's tasks, files and plan. Everyone else sees the Overview only.</p>
                    <div className="mt-6 grid grid-cols-2 gap-2">
                        {PEOPLE.map((p) => {
                            const on = members.includes(p.id);
                            return (
                                <button key={p.id} type="button" onClick={() => setMembers(on ? members.filter((m) => m !== p.id) : [...members, p.id])} className={cx("flex items-center gap-3 rounded-lg p-3 text-left ring-1 ring-inset", on ? "bg-brand-primary ring-2 ring-brand-solid" : "ring-secondary hover:bg-primary_hover")}>
                                    <PersonAvatar person={p} size="sm" />
                                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-primary">{p.name}</span><span className="block truncate text-xs text-tertiary">{p.jobTitle}</span></span>
                                    {on && <Check className="size-4 text-fg-brand-primary" />}
                                </button>
                            );
                        })}
                    </div>
                </>
            )}
            {step === 4 && (
                <>
                    <h1 className="text-display-xs font-semibold text-primary">Check and create</h1>
                    <dl className="mt-6 divide-y divide-secondary rounded-xl bg-primary ring-1 ring-secondary ring-inset">
                        {[
                            ["Name", <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: color }} />{name} · {code}</span>],
                            ["Type", type === "eu" ? "EU funded" : "Internal or client"],
                            ["Start from", { pdf: "Proposal PDF", raci: "RACI Excel", template: "Template", blank: "Blank" }[from!]],
                            ["Owner", PEOPLE.find((p) => p.id === owner)?.name],
                            ["Dates", `${fmtDate(start)} to ${fmtDate(end)}`],
                            ["Team", `${members.length} people`],
                        ].map(([k, v]) => (
                            <div key={k as string} className="flex gap-4 px-5 py-3 text-sm"><dt className="w-28 text-tertiary">{k}</dt><dd className="font-medium text-primary">{v}</dd></div>
                        ))}
                    </dl>
                    <p className="mt-3 text-sm text-tertiary">It starts as a Draft. You can change everything later.</p>
                </>
            )}

            <div className="mt-10 flex items-center gap-3">
                {step > 0 && <Button color="secondary" size="lg" iconLeading={ArrowLeft} onClick={() => setStep(step - 1)}>Back</Button>}
                <div className="ml-auto">
                    {step < STEPS.length - 1 ? (
                        <Button size="lg" iconTrailing={ArrowRight} isDisabled={!canNext} onClick={() => setStep(step + 1)}>Continue</Button>
                    ) : (
                        <Button size="lg" iconLeading={Check} onClick={create}>Create project</Button>
                    )}
                </div>
            </div>
        </div>
    );
};

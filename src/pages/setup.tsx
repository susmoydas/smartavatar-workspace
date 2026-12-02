// First-run setup for the admin. One question per screen, in order, like Linear or Notion onboarding.
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, File04, Plus, Trash01, Users01 } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { PEOPLE, ROLE_LABEL, type Role } from "@/data/mock";
import { AuthLayout } from "@/layout/auth-layout";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

const STEPS = ["Your workspace", "Your team", "Who approves", "First project", "Ready"];
const STEP_INFO = [
    { title: "Your workspace", sub: "Name and offices" },
    { title: "Your team", sub: "Who works here" },
    { title: "Who approves", sub: "Hours and leave" },
    { title: "First project", sub: "Import or start blank" },
    { title: "Ready", sub: "Go to your Home" },
];

export const SetupPage = () => {
    const { finishSetup } = useStore();
    const nav = useNavigate();
    const [step, setStep] = useState(0);
    const [name, setName] = useState("SmartAvatar");
    const [offices, setOffices] = useState<string[]>(["Netherlands", "Bangladesh", "Denmark"]);
    const [team, setTeam] = useState(PEOPLE.slice(0, 6).map((p) => ({ name: p.name, email: `${p.name.split(" ")[0].toLowerCase()}@smartavatar.nl`, role: p.role as Role })));
    const [approver, setApprover] = useState("neeli");
    const [projectWay, setProjectWay] = useState<"pdf" | "raci" | "blank" | null>(null);

    const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
    const back = () => setStep((s) => Math.max(0, s - 1));
    const done = () => {
        finishSetup();
        nav("/");
    };

    return (
        <AuthLayout steps={STEP_INFO} current={step}>
            <div className="mb-6 flex items-center"><span className="text-sm font-semibold text-brand-secondary">Step {step + 1} of {STEPS.length}</span><Button size="sm" color="link-gray" className="ml-auto" onClick={done}>Skip for now</Button></div>

                {step === 0 && (
                    <>
                        <h1 className="text-display-sm font-semibold text-primary">What is your company called?</h1>
                        <p className="mt-2 text-lg text-tertiary">People see this name when they sign in with Microsoft.</p>
                        <div className="mt-8 flex flex-col gap-5">
                            <Input size="md" label="Company name" value={name} onChange={setName} />
                            <div>
                                <p className="mb-2 text-sm font-medium text-secondary">Offices</p>
                                <div className="flex flex-wrap gap-2">
                                    {["Netherlands", "Bangladesh", "Denmark", "Germany"].map((o) => (
                                        <button
                                            key={o}
                                            type="button"
                                            onClick={() => setOffices((x) => (x.includes(o) ? x.filter((y) => y !== o) : [...x, o]))}
                                            className={cx("rounded-lg px-4 py-2 text-sm font-semibold ring-1 ring-inset", offices.includes(o) ? "bg-brand-primary text-brand-secondary ring-brand" : "text-secondary ring-primary")}
                                        >
                                            {offices.includes(o) && <Check className="mr-1 inline size-4" />}
                                            {o}
                                        </button>
                                    ))}
                                </div>
                                <p className="mt-2 text-sm text-tertiary">Public holidays and leave rules follow each office. Everyone works on Amsterdam time.</p>
                            </div>
                        </div>
                    </>
                )}

                {step === 1 && (
                    <>
                        <h1 className="text-display-sm font-semibold text-primary">Who works here?</h1>
                        <p className="mt-2 text-lg text-tertiary">Add people and pick what they may do. They sign in with their company Microsoft account.</p>
                        <div className="mt-8 flex flex-col gap-3">
                            {team.map((m, i) => (
                                <div key={i} className="flex items-end gap-2">
                                    <div className="flex-1">
                                        <Input size="sm" aria-label="Email" value={m.email} onChange={(v) => setTeam(team.map((x, j) => (j === i ? { ...x, email: v } : x)))} />
                                    </div>
                                    <div className="w-44">
                                        <Select size="sm" aria-label="Role" selectedKey={m.role} onSelectionChange={(k) => setTeam(team.map((x, j) => (j === i ? { ...x, role: k as Role } : x)))} items={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ id: r, label: ROLE_LABEL[r] }))}>
                                            {(it) => <Select.Item id={it.id} label={it.label} />}
                                        </Select>
                                    </div>
                                    <button type="button" aria-label="Remove" onClick={() => setTeam(team.filter((_, j) => j !== i))} className="rounded-md p-2 text-fg-quaternary hover:bg-primary_hover">
                                        <Trash01 className="size-4" />
                                    </button>
                                </div>
                            ))}
                            <Button size="sm" color="link-color" iconLeading={Plus} className="self-start" onClick={() => setTeam([...team, { name: "", email: "", role: "member" }])}>
                                Add person
                            </Button>
                            <div className="mt-2 rounded-lg bg-secondary p-4 text-sm text-tertiary">
                                <b className="text-secondary">Roles in short:</b> Admin sees everything. Project owner and Project manager run their projects. Member works on tasks and logs time.
                            </div>
                        </div>
                    </>
                )}

                {step === 2 && (
                    <>
                        <h1 className="text-display-sm font-semibold text-primary">Who approves hours and leave?</h1>
                        <p className="mt-2 text-lg text-tertiary">Pick a default approver. You can change it per person later in People.</p>
                        <div className="mt-8 flex flex-col gap-3">
                            {PEOPLE.filter((p) => p.role !== "member").map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setApprover(p.id)}
                                    className={cx("flex items-center gap-4 rounded-xl p-4 text-left ring-1 ring-inset", approver === p.id ? "bg-brand-primary ring-2 ring-brand" : "ring-secondary hover:bg-primary_hover")}
                                >
                                    <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary">{p.initials}</span>
                                    <span>
                                        <span className="block font-semibold text-primary">{p.name}</span>
                                        <span className="block text-sm text-tertiary">{ROLE_LABEL[p.role]} · {p.country}</span>
                                    </span>
                                    {approver === p.id && <Check className="ml-auto size-5 text-fg-brand-primary" />}
                                </button>
                            ))}
                            <p className="text-sm text-tertiary">Approvers confirm each month of hours. An admin gives the final approval.</p>
                        </div>
                    </>
                )}

                {step === 3 && (
                    <>
                        <h1 className="text-display-sm font-semibold text-primary">Add your first project</h1>
                        <p className="mt-2 text-lg text-tertiary">The fastest way is to import what you already have.</p>
                        <div className="mt-8 flex flex-col gap-3">
                            {[
                                { id: "pdf" as const, icon: File04, t: "Import a proposal PDF", d: "We read the work packages, deliverables and dates. You check them before anything is saved." },
                                { id: "raci" as const, icon: Users01, t: "Import a RACI Excel", d: "Tasks and who is Responsible and Accountable, in one go." },
                                { id: "blank" as const, icon: Plus, t: "Start blank", d: "For an internal project like a website or an app launch." },
                            ].map((o) => (
                                <button key={o.id} type="button" onClick={() => setProjectWay(o.id)} className={cx("flex items-start gap-4 rounded-xl p-4 text-left ring-1 ring-inset", projectWay === o.id ? "bg-brand-primary ring-2 ring-brand" : "ring-secondary hover:bg-primary_hover")}>
                                    <FeaturedIcon icon={o.icon} color="brand" theme="light" size="md" />
                                    <span>
                                        <span className="block font-semibold text-primary">{o.t}</span>
                                        <span className="mt-0.5 block text-sm text-tertiary">{o.d}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    </>
                )}

                {step === 4 && (
                    <div className="text-center">
                        <FeaturedIcon icon={Check} color="success" theme="light" size="xl" className="mx-auto" />
                        <h1 className="mt-6 text-display-sm font-semibold text-primary">{name} is ready</h1>
                        <p className="mt-2 text-lg text-tertiary">
                            {team.length} people invited · {offices.length} offices{projectWay ? " · first project on its way" : ""}.
                        </p>
                        <div className="mx-auto mt-8 max-w-sm rounded-xl bg-secondary p-5 text-left">
                            <p className="text-sm font-semibold text-primary">What happens next</p>
                            <ol className="mt-3 flex flex-col gap-2 text-sm text-secondary">
                                <li>1. People get an invite and sign in with Microsoft.</li>
                                <li>2. Their time counts by itself while they work.</li>
                                <li>3. Approvals land on your Home, one list.</li>
                            </ol>
                        </div>
                    </div>
                )}

                <div className="mt-10 flex items-center gap-3">
                    {step > 0 && step < STEPS.length - 1 && (
                        <Button color="secondary" size="lg" iconLeading={ArrowLeft} onClick={back}>
                            Back
                        </Button>
                    )}
                    <div className="ml-auto">
                        {step < STEPS.length - 1 ? (
                            <Button size="lg" iconTrailing={ArrowRight} isDisabled={step === 0 && !name} onClick={next}>
                                {step === 3 && !projectWay ? "Skip this step" : "Continue"}
                            </Button>
                        ) : (
                            <Button size="lg" iconTrailing={ArrowRight} onClick={done}>
                                Go to my Home
                            </Button>
                        )}
                    </div>
                </div>
        </AuthLayout>
    );
};

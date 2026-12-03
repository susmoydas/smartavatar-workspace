// Employee first day (PRD section 3, "First day flow"), one step per screen:
// welcome → your profile → how time works → pick your first task → Home.
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle, ClockStopwatch, PlayCircle } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { PersonAvatar } from "@/components/app/ui";
import { fmtDate } from "@/data/dates";
import { CURRENT_USER_ID, projectById } from "@/data/mock";
import { AuthLayout } from "@/layout/auth-layout";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

const STEP_INFO = [
    { title: "Welcome", sub: "Terms and privacy" },
    { title: "Your profile", sub: "What colleagues see" },
    { title: "How time works", sub: "Three things to know" },
    { title: "Your first task", sub: "Start working" },
];

export const WelcomePage = () => {
    const { me, tasks, startTask, finishOnboarding } = useStore();
    const nav = useNavigate();
    const [step, setStep] = useState(0);
    const [title, setTitle] = useState(me.jobTitle);
    const [hours, setHours] = useState("09:00-17:30");
    const [accepted, setAccepted] = useState(false);
    const [pick, setPick] = useState<string | null>(null);
    const mine = tasks
        .filter((t) => t.status !== "Done" && t.responsible.includes(CURRENT_USER_ID))
        .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.due.localeCompare(b.due))
        .slice(0, 4);

    const finish = (start: boolean) => {
        const t = mine.find((x) => x.id === pick);
        if (start && t) startTask(t.id);
        finishOnboarding();
        nav("/");
    };

    return (
        <AuthLayout steps={STEP_INFO} current={step}>
                {step === 0 && (
                    <div className="text-center">
                        <div className="mx-auto w-fit"><PersonAvatar person={me} size="lg" /></div>
                        <h1 className="mt-6 text-display-sm font-semibold text-primary">Welcome, {me.name.split(" ")[0]}</h1>
                        <p className="mt-3 text-lg text-tertiary">This is where you find your tasks, and where your hours are kept for you. Let’s set you up. It takes one minute.</p>
                        <label className="mx-auto mt-8 flex max-w-sm cursor-pointer items-start gap-3 rounded-xl p-4 text-left ring-1 ring-secondary ring-inset">
                            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-bg-brand-solid)]" />
                            <span className="text-sm text-secondary">I accept the terms and the privacy notice. Only what the Workspace needs is stored.</span>
                        </label>
                    </div>
                )}

                {step === 1 && (
                    <>
                        <h1 className="text-display-xs font-semibold text-primary">Is this right?</h1>
                        <p className="mt-2 text-md text-tertiary">Colleagues see this on your profile.</p>
                        <div className="mt-8 flex flex-col gap-5">
                            <Input label="Job title" value={title} onChange={setTitle} />
                            <Select label="Usual working hours" selectedKey={hours} onSelectionChange={(k) => setHours(String(k))} items={["08:30-17:00", "09:00-17:30", "11:30-20:00 (overlap with Amsterdam)"].map((h) => ({ id: h, label: h }))}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                            <p className="text-sm text-tertiary">{me.country} · everyone works on Amsterdam time · your approver is {me.approverId ? "Jose" : "an admin"}</p>
                        </div>
                    </>
                )}

                {step === 2 && (
                    <>
                        <h1 className="text-display-xs font-semibold text-primary">How hours work</h1>
                        <p className="mt-2 text-md text-tertiary">Three things to know, that’s all.</p>
                        <ol className="mt-8 flex flex-col gap-4">
                            {[
                                { icon: PlayCircle, t: "Log hours each day", d: "Pick the task, type the hours in 30-minute steps. Log hours is always in the top bar." },
                                { icon: ClockStopwatch, t: "Meetings are suggested", d: "Your Teams meetings show up as suggestions you add with one click." },
                                { icon: CheckCircle, t: "Confirm your month", d: "At month end, press Confirm in Time, Month. Your approver does the rest." },
                            ].map((x, i) => (
                                <li key={x.t} className="flex items-start gap-4 rounded-xl p-4 ring-1 ring-secondary ring-inset">
                                    <FeaturedIcon icon={x.icon} color="brand" theme="light" size="md" />
                                    <div>
                                        <p className="font-semibold text-primary">{i + 1}. {x.t}</p>
                                        <p className="mt-0.5 text-sm text-tertiary">{x.d}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </>
                )}

                {step === 3 && (
                    <>
                        <h1 className="text-display-xs font-semibold text-primary">What will you start with?</h1>
                        <p className="mt-2 text-md text-tertiary">These are your tasks. Pick one to start with.</p>
                        <div className="mt-8 flex flex-col gap-2">
                            {mine.map((t) => (
                                <button key={t.id} type="button" onClick={() => setPick(t.id)} className={cx("flex items-center gap-4 rounded-xl p-4 text-left ring-1 ring-inset", pick === t.id ? "bg-brand-primary ring-2 ring-brand-solid" : "ring-secondary hover:bg-primary_hover")}>
                                    <span className="h-10 w-1 rounded-full" style={{ background: projectById(t.projectId)?.color }} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block font-semibold text-primary">{t.title}</span>
                                        <span className="block text-sm text-tertiary">{projectById(t.projectId)?.name} · due {fmtDate(t.due)}</span>
                                    </span>
                                    {pick === t.id && <Check className="size-5 text-fg-brand-primary" />}
                                </button>
                            ))}
                            {mine.length === 0 && <p className="rounded-xl bg-secondary p-4 text-sm text-tertiary">No tasks yet. Ask your project manager to add you to a project.</p>}
                        </div>
                    </>
                )}

                <div className="mt-10 flex items-center gap-3">
                    {step > 0 && <Button color="secondary" size="lg" iconLeading={ArrowLeft} onClick={() => setStep(step - 1)}>Back</Button>}
                    <div className="ml-auto flex gap-2">
                        {step < 3 ? (
                            <Button size="lg" iconTrailing={ArrowRight} isDisabled={step === 0 && !accepted} onClick={() => setStep(step + 1)}>
                                {step === 0 ? "Get started" : "Continue"}
                            </Button>
                        ) : (
                            <>
                                <Button color="link-gray" onClick={() => finish(false)}>Later</Button>
                                <Button size="lg" iconLeading={PlayCircle} isDisabled={!pick} onClick={() => finish(true)}>Start working</Button>
                            </>
                        )}
                    </div>
                </div>
        </AuthLayout>
    );
};

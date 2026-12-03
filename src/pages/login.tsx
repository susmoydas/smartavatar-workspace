// Log in, built from Untitled UI parts exactly like the Untitled "Log in" screen: form on the left,
// product preview on the right. Microsoft is offered as the company sign-in (PRD ACC-1).
// Prototype: any email signs you in; an email with "admin" opens the admin view, "pm" the project manager view.
import { useState } from "react";
import { CheckSquare, ClockStopwatch, Inbox01 } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Form } from "@/components/base/form/form";
import { Input } from "@/components/base/input/input";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { UntitledLogoMinimal } from "@/components/foundations/logo/untitledui-logo-minimal";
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

const FEATURES = [
    { icon: CheckSquare, title: "Tasks with clear owners", sub: "Everyone sees who does the work and who signs off." },
    { icon: ClockStopwatch, title: "Hours in a few taps", sub: "Log time per task, confirm your month once." },
    { icon: Inbox01, title: "Approvals in one inbox", sub: "Hours, leave and expenses, reviewed one by one." },
];

export const LoginPage = () => {
    const { signIn } = useStore();
    const nav = useNavigate();
    const [loading, setLoading] = useState<Role | null>(null);
    const [demoRole, setDemoRole] = useState<Role>("admin");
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
                    <div className="flex items-center gap-2.5">
                        <UntitledLogoMinimal className="size-8" />
                        <span className="text-xl font-semibold text-primary">SmartAvatar</span>
                    </div>

                    <h1 className="mt-10 text-display-md font-semibold text-primary">Log in</h1>
                    <p className="mt-3 text-md text-tertiary">Welcome back! Please enter your details.</p>

                    <div className="mt-8">
                        <Select
                            label="Sign in as (MVP demo)"
                            hint="Any email and password work in the demo."
                            size="md"
                            selectedKey={demoRole}
                            onSelectionChange={(k) => k && setDemoRole(k as Role)}
                            items={[
                                { id: "member", label: "Employee", supportingText: "Own work" },
                                { id: "pm", label: "Project manager", supportingText: "Plans projects" },
                                { id: "admin", label: "Admin", supportingText: "Everything" },
                            ]}
                        >
                            {(i) => <Select.Item id={i.id} label={i.label} supportingText={i.supportingText} />}
                        </Select>
                    </div>

                    <Form
                        className="mt-6 flex flex-col gap-6"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const email = String(new FormData(e.currentTarget).get("email") ?? "").toLowerCase();
                            void email;
                            go(demoRole);
                        }}
                    >
                        <div className="flex flex-col gap-5">
                            <Input isRequired type="email" name="email" label="Email" placeholder="Enter your email" size="md" />
                            <Input isRequired type="password" name="password" label="Password" placeholder="••••••••" size="md" />
                        </div>
                        <div className="flex items-center">
                            <Checkbox label="Remember for 30 days" name="remember" />
                            <Button color="link-color" size="md" className="ml-auto" href="mailto:Info@SmartAvatar.nl">Forgot password</Button>
                        </div>
                        <div className="flex flex-col gap-4">
                            <Button type="submit" size="lg" isLoading={!!loading} showTextWhileLoading>Sign in</Button>
                            <Button type="button" size="lg" color="secondary" iconLeading={<MicrosoftLogo />} onClick={() => go(demoRole)}>Sign in with Microsoft</Button>
                        </div>
                    </Form>

                    <div className="mt-8 flex justify-center gap-1 text-center">
                        <span className="text-sm text-tertiary">No account yet?</span>
                        <Button color="link-color" size="md" href="mailto:Info@SmartAvatar.nl">Ask your admin</Button>
                    </div>
                </div>
                <p className="text-sm text-tertiary">© SmartAvatar 2026</p>
            </div>

            <div className="hidden flex-col justify-center bg-secondary px-12 py-10 lg:flex xl:px-20">
                <div className="mx-auto w-full max-w-[480px]">
                    <h2 className="text-display-xs font-semibold text-primary">One workspace for the Netherlands and Bangladesh teams</h2>
                    <p className="mt-3 text-md text-tertiary">Plan projects, hand over work and keep EU hours in order.</p>
                    <ul className="mt-10 flex flex-col gap-6">
                        {FEATURES.map((f) => (
                            <li key={f.title} className="flex gap-4">
                                <FeaturedIcon icon={f.icon} color="brand" theme="light" size="lg" />
                                <div className="min-w-0">
                                    <p className="text-md font-semibold text-primary">{f.title}</p>
                                    <p className="mt-1 text-md text-tertiary">{f.sub}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
};

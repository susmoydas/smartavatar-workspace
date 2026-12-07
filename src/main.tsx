import { StrictMode, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AppShell } from "@/layout/app-shell";
import { ActivityPage } from "@/pages/activity";
import { FilesPage } from "@/pages/files";
import { InboxPage } from "@/pages/inbox";
import { NotFound } from "@/pages/not-found";
import { ProjectDetailPage, ProjectsPage } from "@/pages/projects";
import { ApprovalsPage } from "@/pages/approvals";
import { TodayPage } from "@/pages/today";
import { SetupPage } from "@/pages/setup";
import { WelcomePage } from "@/pages/welcome";
import { LoginPage } from "@/pages/login";
import { NewProjectPage } from "@/pages/project-new";
import { RouteProvider } from "@/providers/router-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { AppStoreProvider } from "@/store/app-store";
import "@/styles/globals.css";

const CalendarPage = lazy(() => import("@/pages/calendar").then((module) => ({ default: module.CalendarPage })));
const LeavePage = lazy(() => import("@/pages/leave").then((module) => ({ default: module.LeavePage })));
const PeoplePage = lazy(() => import("@/pages/people").then((module) => ({ default: module.PeoplePage })));
const SettingsPage = lazy(() => import("@/pages/settings").then((module) => ({ default: module.SettingsPage })));
const SupportPage = lazy(() => import("@/pages/settings").then((module) => ({ default: module.SupportPage })));
const TimePage = lazy(() => import("@/pages/time/time-page").then((module) => ({ default: module.TimePage })));
const DashboardPage = lazy(() => import("@/pages/dashboard").then((module) => ({ default: module.DashboardPage })));
const TasksPage = lazy(() => import("@/pages/tasks").then((module) => ({ default: module.TasksPage })));

const DelayedRouteFallback = () => {
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const timer = window.setTimeout(() => setVisible(true), 200);
        return () => window.clearTimeout(timer);
    }, []);
    if (!visible) return <div aria-busy="true" className="min-h-64" />;
    return (
        <div role="status" aria-label="Loading page" className="flex min-h-64 flex-col gap-5">
            <span className="h-8 w-1/3 animate-pulse rounded-md bg-secondary" />
            <span className="h-4 w-2/3 animate-pulse rounded-md bg-secondary" />
            <div className="grid gap-4 sm:grid-cols-2">
                <span className="h-36 animate-pulse rounded-xl bg-secondary" />
                <span className="h-36 animate-pulse rounded-xl bg-secondary" />
            </div>
        </div>
    );
};

const LazyRoute = ({ children }: { children: ReactNode }) => (
    <Suspense fallback={<DelayedRouteFallback />}>{children}</Suspense>
);

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <ThemeProvider defaultTheme="light">
            <BrowserRouter>
                <RouteProvider>
                    <AppStoreProvider>
                        <Routes>
                            <Route path="/login" element={<LoginPage />} />
                            <Route path="/setup" element={<SetupPage />} />
                            <Route path="/welcome" element={<WelcomePage />} />
                            <Route element={<AppShell />}>
                                <Route path="/" element={<TodayPage />} />
                                <Route path="/approvals" element={<ApprovalsPage />} />
                                <Route path="/inbox" element={<InboxPage />} />
                                <Route path="/tasks" element={<LazyRoute><TasksPage /></LazyRoute>} />
                                <Route path="/calendar" element={<LazyRoute><CalendarPage /></LazyRoute>} />
                                <Route path="/time" element={<LazyRoute><TimePage /></LazyRoute>} />
                                <Route path="/leave" element={<LazyRoute><LeavePage /></LazyRoute>} />
                                <Route path="/projects" element={<ProjectsPage />} />
                                <Route path="/projects/new" element={<NewProjectPage />} />
                                <Route path="/projects/:id" element={<ProjectDetailPage />} />
                                <Route path="/reports/*" element={<Navigate to="/dashboard" replace />} />
                                <Route path="/files" element={<FilesPage />} />
                                <Route path="/dashboard" element={<LazyRoute><DashboardPage /></LazyRoute>} />
                                <Route path="/activity" element={<ActivityPage />} />
                                <Route path="/people" element={<LazyRoute><PeoplePage /></LazyRoute>} />
                                <Route path="/settings" element={<LazyRoute><SettingsPage /></LazyRoute>} />
                                <Route path="/support" element={<LazyRoute><SupportPage /></LazyRoute>} />
                            </Route>
                            <Route path="*" element={<NotFound />} />
                        </Routes>
                    </AppStoreProvider>
                </RouteProvider>
            </BrowserRouter>
        </ThemeProvider>
    </StrictMode>,
);

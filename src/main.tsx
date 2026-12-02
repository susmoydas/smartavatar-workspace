import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AppShell } from "@/layout/app-shell";
import { ActivityPage } from "@/pages/activity";
import { CalendarPage } from "@/pages/calendar";
import { FilesPage } from "@/pages/files";
import { InboxPage } from "@/pages/inbox";
import { LeavePage } from "@/pages/leave";
import { NotFound } from "@/pages/not-found";
import { PeoplePage } from "@/pages/people";
import { ProjectDetailPage, ProjectsPage } from "@/pages/projects";
import { SettingsPage, SupportPage } from "@/pages/settings";
import { TasksPage } from "@/pages/tasks";
import { TimePage } from "@/pages/time/time-page";
import { TodayPage } from "@/pages/today";
import { ApprovalsPage } from "@/pages/approvals";
import { SetupPage } from "@/pages/setup";
import { WelcomePage } from "@/pages/welcome";
import { LoginPage } from "@/pages/login";
import { NewProjectPage } from "@/pages/project-new";
import { DashboardPage } from "@/pages/dashboard";
import { RouteProvider } from "@/providers/router-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { AppStoreProvider } from "@/store/app-store";
import "@/styles/globals.css";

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
                                <Route path="/tasks" element={<TasksPage />} />
                                <Route path="/calendar" element={<CalendarPage />} />
                                <Route path="/time" element={<TimePage />} />
                                <Route path="/leave" element={<LeavePage />} />
                                <Route path="/projects" element={<ProjectsPage />} />
                                <Route path="/projects/new" element={<NewProjectPage />} />
                                <Route path="/projects/:id" element={<ProjectDetailPage />} />
                                <Route path="/reports/*" element={<Navigate to="/dashboard" replace />} />
                                <Route path="/files" element={<FilesPage />} />
                                <Route path="/dashboard" element={<DashboardPage />} />
                                <Route path="/activity" element={<ActivityPage />} />
                                <Route path="/people" element={<PeoplePage />} />
                                <Route path="/settings" element={<SettingsPage />} />
                                <Route path="/support" element={<SupportPage />} />
                            </Route>
                            <Route path="*" element={<NotFound />} />
                        </Routes>
                    </AppStoreProvider>
                </RouteProvider>
            </BrowserRouter>
        </ThemeProvider>
    </StrictMode>,
);

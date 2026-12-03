# SRS v1.1 (2 December 2026) against this React prototype

Status after this pass. "Done" = built in the prototype (mock data, no backend). "Backend" = needs the server or Microsoft/Google/Gemini and cannot be finished in a front end.

## Conflicts that were fixed (the SRS wins)

| SRS | What the prototype had | Now |
|---|---|---|
| 1.2 Out of scope: start and stop timer | Timer pill, Start/Stop on tasks, Toggl-style timer bar | Removed. Start this task sets the task In progress. Hours are logged with Log hours (always visible) or the Week grid |
| TOD-4 Leads and employees see the same Today | Separate admin Home and an Approvals page | One Today for everyone. Decisions live in the Inbox (with a one-by-one review mode) |
| 5.1 Sidebar groups Me / Projects / Company | Custom groups (Home, Approvals, Reports, My work) | Me: Today, Inbox, Tasks, Calendar, Time, Leave and expenses. Projects: each project, New project, Files. Company: Dashboard, Activity, People and roles, Settings |
| 6.5 Time tabs Week, Month, Workload, Report | Timesheet, Week blocks, Month, Team time, Breakdown, Workload | Week (grid, 30-minute steps, note up to 140), Month (Confirm and Withdraw), Workload, Report (own hours; Team time and Hours by project for managers) |
| 8.1 Dashboard | Reports page with questions | Dashboard again (number cards, projects, waiting on you, hours per week, timesheets missing, coming up), every number drills down |
| 3.5 Admin cue | Only some places | Shield + blue tint + tooltip on Dashboard, New project, Workload/Report for managers, Finance, Leave Setup restricted parts, Settings Admin, person Admin view, project Risks/Automations/Details |
| 7.2 Project tabs Overview, Work, Book, Delivery, People, More | Overview, Tasks, Work packages, Deliverables, Files, People, Risks | Overview, Work, Book, Delivery (EU), People, More (Partners or Outside dependencies, KPIs, History, Risks, Automations, Details) |
| 6.6 Leave tabs incl. Finance sub-steps and Setup | No Setup; Finance was one table | Setup tab (work setup, balances, rates for Finance); Finance has Check, Pay, Tax filing |
| 8.3 People and roles: People, Access and audit, Teams | One people grid | Three tabs |
| 8.5 Settings: Personal, Connections, Security and privacy, Admin | Personal, Notifications, Admin | Four SRS tabs |
| 5.3 Shortcuts H W D B/I T C N Ctrl K ? | Partly | All, with a ? list |
| FR-011 Undo for 8 seconds | No undo | Toast with Undo on hours, leave, expenses and task changes |
| FR-034 Calendar drag | Not built | Drag a deadline to another day if you may edit the task, with Undo. Contract dates show locked and never move |
| FR-026 Recurring tasks | Not built | Repeat daily, weekly or monthly from the task window. Finishing it creates the next one with the same RACI |
| FR-084 Dashboard layout | Placeholder button | All projects and One project layouts on a 24-column grid. Edit layout: drag the handle to move, drag the corner to resize, remove, Add graph catalogue, Reset. Saved per person and per layout |
| FR-027 Templates, bulk create, bulk edit | Not built | Templates button (3 templates, or one task per line). List view: tick tasks, change status, priority, due date or add a Responsible; tasks you may not change are skipped with the reason |
| 7.9 Subprojects | Not built | One level under a parent (Medium or Large), indented in the sidebar and project list. Pages Overview, Work, People, More (no Book or Delivery). Add from the parent Size and subprojects card |
| FR-071 Work package Freeze | Label only | Freeze per work package with ticked blocks (new tasks, date changes, scope, hours, uploads), reason and effective date; unfreeze needs a reason; history kept. Hours and date changes are refused on frozen work packages |

## Still open

| ID | Item | Why |
|---|---|---|
| FR-001, FR-004 | Real Microsoft sign-in, rights on the server | Backend |
| FR-008 | Search inside file contents | Backend (SharePoint) |
| FR-018, FR-035, FR-036 | Email, Teams, Outlook sync | Backend |
| FR-064, FR-065 | Real PDF and RACI Excel import | Backend parsing; the screens show the steps |
| FR-101 | Ask assistant (Gemini) | Backend |
| G7 | "Preview as role" is removed in the SRS | Kept only on the prototype sign-in screen so reviewers can try each role |

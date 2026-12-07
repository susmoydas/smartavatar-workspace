# SmartAvatar Workspace (front end)

**Code:** https://github.com/susmoydas/smartavatar-workspace · **Live:** https://smartavatar-workspace.vercel.app

React 19 + Vite + Tailwind v4, built with **Untitled UI React** components. It follows the SmartAvatar Workspace PRD (v2, 9 November 2026). Data is mocked in the browser (`src/data/mock.ts`, saved in localStorage) until the backend exists.

```bash
npm install
npm run dev     # http://localhost:5173
npm run build
```

## What is in it

| Area | Route | PRD |
|---|---|---|
| Today | `/` | 5 |
| Inbox (list + preview, quick actions) | `/inbox` | 6 |
| Tasks: board, list, timeline, task drawer with RACI and sign-off | `/tasks` | 7, 8 |
| Calendar with layers and empty-day menu | `/calendar` | 11 |
| **Time: redesigned** (see below) | `/time` | 9, 10 |
| Leave and expenses (summary, leave, expenses, Finance for admins) | `/leave` | 19 |
| Projects, project page (overview, tasks, WPs or phases, deliverables, files, people, risks) | `/projects` | 12–15 |
| Files | `/files` | 17 |
| Dashboard (admins, PM, owners) | `/dashboard` | 18 |
| People and roles, Activity, Settings, Support | | 16, 22 |

Use **View as …** in the top bar to preview Member, PM, Project owner and Admin. The refresh icon resets the demo data.

## Time redesign (proposal, needs a change request)

People should not stop working to fill in a timesheet. Instead:

1. **A timer runs in the background.** Starting a task (Today, Tasks, the top bar, or `S`) starts it. Switching task is one click and saves the previous block. The pill in the top bar is on every page.
2. **Meetings come from the Teams calendar** and are suggested automatically.
3. **One card at 16:30**: “How did your day look?”, already filled in and rounded to 30 minutes. One click on **Looks right** and the day is done. Lines can be changed with chips; notes are optional.
4. **My week** shows coloured blocks instead of a grid. Drag a block's bottom edge to change it.
5. **My month** needs nothing from the person except **Send to approver**; the approver confirms and an admin approves (PRD section 10). Team time, Work hours breakdown and Workload are for managers.

The PRD lists a timer as a later idea (TIM-3), so the timer needs Jose's approval through a change request (REL-5). The person still confirms every hour, so the hours remain valid EU time evidence.

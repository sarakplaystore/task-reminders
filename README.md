# Remindly

A calmer way to organize your tasks, build better habits, and make room for what matters. Built with React, TypeScript, Vite, and Lucide icons; deployed on Vercel.

Live: [task-reminders-lovat.vercel.app](https://task-reminders-lovat.vercel.app)

## Run locally

```sh
npm install
npm run dev
```

## Check and build

```sh
npm test
npm run build
npm run preview
```

## Deploy to Vercel

Import `sarakplaystore/task-reminders` as a Vercel project and use the **Vite** preset. The included `vercel.json` configures the build (`npm run build`) and output (`dist`). No environment variables or backend services are required.

## Features

- Create, edit, complete, and delete tasks; undo accidental deletions.
- Organize tasks into customizable lists, priorities, and due dates.
- Browse Today, All tasks, Upcoming, Completed, or select a date in the calendar.
- Search, sort, filter, and use keyboard shortcuts (`N`, `/`, `?`, `Esc`).
- Optional browser notifications and in-app reminders while the app is open.
- Responsive dark interface with bundled fonts and browser-local persistence.

Tasks, lists, and profile settings are stored in `localStorage` on the current browser; they do not sync between devices. Browser reminders require notification permission and an open app; they are not background push notifications. The initial tasks are editable examples and are generated relative to the first visit.

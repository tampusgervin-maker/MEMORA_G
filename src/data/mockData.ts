import type { Note, UserRecord } from "../types"

export const SAMPLE_NOTES: Note[] = [
  {
    id: "1",
    title: "Welcome to Memora",
    body: "This is your private space to think clearly.\n\nCreate notes, capture ideas, and keep track of what matters. Everything is stored locally in your session.",
    createdAt: new Date("2026-08-20T09:00:00"),
    updatedAt: new Date("2026-08-20T09:00:00"),
  },
  {
    id: "2",
    title: "Q3 review — key takeaways",
    body: "Discussed roadmap priorities for the upcoming quarter.\n\nKey focus areas:\n— Performance improvements across mobile\n— Redesigned onboarding flow\n— API v2 migration deadline: Oct 15\n— Reduce time-to-first-value by 30%",
    createdAt: new Date("2026-08-22T14:30:00"),
    updatedAt: new Date("2026-08-25T10:15:00"),
  },
  {
    id: "3",
    title: "Reading list",
    body: "— The Remains of the Day · Kazuo Ishiguro\n— Stoner · John Williams\n— The Dispossessed · Ursula K. Le Guin\n— Parable of the Sower · Octavia Butler\n— Housekeeping · Marilynne Robinson",
    createdAt: new Date("2026-08-26T19:00:00"),
    updatedAt: new Date("2026-08-28T08:45:00"),
  },
  {
    id: "4",
    title: "Coffee notes",
    body: "Ethiopia Yirgacheffe — floral, jasmine, bergamot. Best at 93°C, 1:15 ratio.\n\nKenya AA — blackcurrant, grapefruit. Needs longer bloom, 45s.\n\nGuatemala Huehuetenango — dark chocolate, brown sugar. Great for espresso.",
    createdAt: new Date("2026-08-27T07:20:00"),
    updatedAt: new Date("2026-08-29T07:05:00"),
  },
]

export const ADMIN_EMAIL = "admin@memora.com"
export const ADMIN_PASSWORD = "admin123"

export const USERS_DATA: UserRecord[] = [
  {
    id: "u1",
    name: "clara",
    email: "clara@example.com",
    joinedAt: new Date("2026-07-10"),
    notes: SAMPLE_NOTES,
  },
  {
    id: "u2",
    name: "james",
    email: "james@example.com",
    joinedAt: new Date("2026-07-18"),
    notes: [
      {
        id: "j1",
        title: "Sprint planning — week 38",
        body: "Goals: ship the onboarding redesign, fix payment edge cases, review infra costs.\n\nBlockers: waiting on legal sign-off for new ToS.",
        createdAt: new Date("2026-08-15T10:00:00"),
        updatedAt: new Date("2026-08-15T10:00:00"),
      },
      {
        id: "j2",
        title: "Grocery run",
        body: "— Oat milk\n— Sourdough\n— Lemons\n— Parmesan\n— Olive oil (good one)",
        createdAt: new Date("2026-08-28T08:00:00"),
        updatedAt: new Date("2026-08-28T08:00:00"),
      },
    ],
  },
  {
    id: "u3",
    name: "priya",
    email: "priya@example.com",
    joinedAt: new Date("2026-08-01"),
    notes: [
      {
        id: "p1",
        title: "Film log — August",
        body: "Chungking Express ★★★★★\nIn the Mood for Love ★★★★★\nHappy Together ★★★★\nFallen Angels ★★★",
        createdAt: new Date("2026-08-30T21:00:00"),
        updatedAt: new Date("2026-08-30T21:00:00"),
      },
    ],
  },
  {
    id: "u4",
    name: "marcus",
    email: "marcus@example.com",
    joinedAt: new Date("2026-08-08"),
    notes: [],
  },
]

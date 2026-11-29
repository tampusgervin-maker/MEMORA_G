import { useState } from "react"
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  SAMPLE_NOTES,
  USERS_DATA,
} from "./data/mockData"
import AdminDashboard from "./pages/AdminDashboard"
import LandingPage from "./pages/LandingPage"
import LoginPage from "./pages/LoginPage"
import NotesDashboard from "./pages/NotesDashboard"
import type { Note, UserRecord } from "./types"
import { genId } from "./utils/noteUtils"

type Role = "none" | "user" | "admin"
type Screen = "landing" | "login" | "user" | "admin"

export default function App() {
  const [role, setRole] = useState<Role>("none")
  const [screen, setScreen] = useState<Screen>("landing")
  const [userName, setUserName] = useState("")
  const [notes, setNotes] = useState<Note[]>(SAMPLE_NOTES)
  const [activeId, setActiveId] = useState(SAMPLE_NOTES[0].id)
  const [error, setError] = useState("")
  const [users] = useState<UserRecord[]>(USERS_DATA)

  function login(email: string, password: string) {
    if (!email.trim() || !password.trim()) {
      setError("Enter your email and password to continue.")
      setScreen("login")
      return
    }

    if (email.trim() === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      setRole("admin")
      setUserName("admin")
      setError("")
      setScreen("admin")
      return
    }

    setUserName(email.split("@")[0] || email)
    setRole("user")
    setError("")
    setScreen("user")
  }

  function logout() {
    setRole("none")
    setUserName("")
    setError("")
    setScreen("landing")
  }

  function openDemoUser() {
    setRole("user")
    setUserName("demo")
    setError("")
    setScreen("user")
  }

  function openAdminDemo() {
    setRole("admin")
    setUserName("admin")
    setError("")
    setScreen("admin")
  }

  function newNote() {
    const note: Note = {
      id: genId(),
      title: "",
      body: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    setNotes((previous) => [note, ...previous])
    setActiveId(note.id)
    setTimeout(() => document.getElementById("note-title")?.focus(), 50)
  }

  function updateNote(field: "title" | "body", value: string) {
    setNotes((previous) =>
      previous.map((note) =>
        note.id === activeId
          ? { ...note, [field]: value, updatedAt: new Date() }
          : note,
      ),
    )
  }

  function deleteNote(id: string) {
    setNotes((previous) => {
      const remaining = previous.filter((note) => note.id !== id)
      if (id === activeId) setActiveId(remaining[0]?.id ?? "")
      return remaining
    })
  }

  if (screen === "landing") {
    return (
      <LandingPage
        onOpenLogin={() => setScreen("login")}
        onOpenDemo={openDemoUser}
        onOpenAdmin={openAdminDemo}
      />
    )
  }

  if (screen === "login") return <LoginPage error={error} onLogin={login} />

  if (screen === "admin") {
    return (
      <AdminDashboard
        users={users}
        onLogout={logout}
      />
    )
  }

  return (
    <NotesDashboard
      userName={userName}
      notes={notes}
      activeId={activeId}
      onSelectNote={setActiveId}
      onNewNote={newNote}
      onUpdateNote={updateNote}
      onDeleteNote={deleteNote}
      onLogout={logout}
    />
  )
}

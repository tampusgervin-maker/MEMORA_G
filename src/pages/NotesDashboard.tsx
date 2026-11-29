import { useEffect, useRef } from "react"
import DeleteButton from "../components/DeleteButton"
import LogoutButton from "../components/LogoutButton"
import NewNoteButton from "../components/NewNoteButton"
import NoteRow from "../components/NoteRow"
import { C, mono, sans, serif } from "../styles/theme"
import type { Note } from "../types"
import { fmtFull } from "../utils/noteUtils"

type NotesDashboardProps = {
  userName: string
  notes: Note[]
  activeId: string
  onSelectNote: (id: string) => void
  onNewNote: () => void
  onUpdateNote: (field: "title" | "body", value: string) => void
  onDeleteNote: (id: string) => void
  onLogout: () => void
}

export default function NotesDashboard({
  userName,
  notes,
  activeId,
  onSelectNote,
  onNewNote,
  onUpdateNote,
  onDeleteNote,
  onLogout,
}: NotesDashboardProps) {
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const active = notes.find((note) => note.id === activeId) ?? null

  useEffect(() => {
    if (!bodyRef.current) return
    bodyRef.current.style.height = "auto"
    bodyRef.current.style.height = bodyRef.current.scrollHeight + "px"
  }, [active?.body, activeId])

  return (
    <div style={{ height: "100%", background: C.bg, display: "flex" }}>
      <aside
        style={{
          width: 272,
          flexShrink: 0,
          borderRight: `1px solid ${C.border}`,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            padding: "22px 18px 16px",
            borderBottom: `1px solid ${C.borderSub}`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  display: "inline-block",
                  width: 7,
                  height: 7,
                  background: C.amber,
                  borderRadius: 2,
                  flexShrink: 0,
                }}
              />
              <span style={{ fontFamily: serif, fontSize: 22, color: C.cream }}>
                Memora
              </span>
            </div>
            <span style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
              {notes.length}
            </span>
          </div>
          <NewNoteButton onClick={onNewNote} />
        </div>

        <div style={{ flex: 1, overflowY: "auto" }}>
          {notes.length === 0 && (
            <p
              style={{
                padding: "20px 18px",
                fontFamily: sans,
                fontSize: 13,
                color: C.muted,
              }}
            >
              No notes yet. Create one above.
            </p>
          )}
          {notes.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              active={note.id === activeId}
              onClick={() => onSelectNote(note.id)}
            />
          ))}
        </div>

        <div
          style={{
            padding: "14px 18px",
            borderTop: `1px solid ${C.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div
              style={{
                fontFamily: sans,
                fontSize: 13,
                fontWeight: 500,
                color: C.mid,
              }}
            >
              {userName}
            </div>
            <div
              style={{
                fontFamily: mono,
                fontSize: 10,
                color: C.muted,
                marginTop: 2,
              }}
            >
              signed in
            </div>
          </div>
          <LogoutButton onClick={onLogout} />
        </div>
      </aside>

      <main style={{ flex: 1, overflowY: "auto" }}>
        {active ? (
          <div
            style={{
              maxWidth: 720,
              margin: "0 auto",
              padding: "48px 48px 80px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 36,
              }}
            >
              <span style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
                {fmtFull(active.updatedAt)}
              </span>
              <DeleteButton onClick={() => onDeleteNote(active.id)} />
            </div>

            <input
              id="note-title"
              type="text"
              value={active.title}
              onChange={(e) => onUpdateNote("title", e.target.value)}
              placeholder="Note title"
              style={{
                width: "100%",
                background: "transparent",
                border: "1px solid rgba(0,0,0,0)",
                outline: "none",
                fontFamily: serif,
                fontSize: 40,
                lineHeight: 1.15,
                color: C.cream,
                padding: 0,
                marginBottom: 20,
              }}
            />

            <div
              style={{ height: 1, background: C.border, marginBottom: 28 }}
            />

            <textarea
              ref={bodyRef}
              value={active.body}
              onChange={(e) => onUpdateNote("body", e.target.value)}
              placeholder="Start writing…"
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                outline: "none",
                fontFamily: sans,
                fontSize: 16,
                lineHeight: 1.8,
                color: C.mid,
                resize: "none",
                padding: 0,
                minHeight: 300,
                display: "block",
              }}
            />
          </div>
        ) : (
          <div
            style={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <span style={{ fontFamily: serif, fontSize: 32, color: C.border }}>
              No note selected
            </span>
            <p style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>
              Choose a note or create a new one.
            </p>
          </div>
        )}
      </main>
    </div>
  )
}

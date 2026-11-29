import { useState } from "react"
import { C, mono, sans } from "../styles/theme"
import type { Note } from "../types"
import { fmtRelative } from "../utils/noteUtils"

export default function NoteRow({
  note,
  active,
  onClick,
}: {
  note: Note
  active: boolean
  onClick: () => void
}) {
  const [hover, setHover] = useState(false)
  const preview = note.body.split("\n").find((l) => l.trim()) ?? ""
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: "100%",
        textAlign: "left",
        background: active ? C.active : hover ? C.cardHover : "transparent",
        border: "none",
        borderBottom: `1px solid ${C.borderSub}`,
        padding: "13px 18px",
        cursor: "pointer",
        display: "block",
        transition: "background 0.1s",
      }}
    >
      <div
        style={{
          fontFamily: sans,
          fontSize: 13,
          fontWeight: 500,
          color: active ? C.cream : C.mid,
          marginBottom: 5,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {note.title || "Untitled note"}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span
          style={{
            fontFamily: mono,
            fontSize: 11,
            color: C.muted,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            flex: 1,
          }}
        >
          {preview.slice(0, 28) || "—"}
        </span>
        <span
          style={{
            fontFamily: mono,
            fontSize: 11,
            color: active ? C.amber : C.muted,
            flexShrink: 0,
          }}
        >
          {fmtRelative(note.updatedAt)}
        </span>
      </div>
    </button>
  )
}

import { useState } from "react"
import { C, sans } from "../styles/theme"

export default function NewNoteButton({ onClick }: { onClick: () => void }) {
  const [hover, setHover] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: "100%",
        background: hover ? C.amberLight : C.amber,
        color: "#0c0c0a",
        border: "none",
        borderRadius: 8,
        padding: "8px 12px",
        fontFamily: sans,
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        transition: "background 0.15s",
      }}
    >
      <span style={{ fontSize: 17, lineHeight: 1, marginTop: -1 }}>+</span>
      New note
    </button>
  )
}

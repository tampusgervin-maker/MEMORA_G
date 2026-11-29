import { useState } from "react"
import { C, mono } from "../styles/theme"

export default function DeleteButton({ onClick }: { onClick: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [hover, setHover] = useState(false)

  if (confirming) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
          Delete?
        </span>
        <button
          onClick={() => {
            setConfirming(false)
            onClick()
          }}
          style={{
            background: C.red,
            border: "none",
            borderRadius: 6,
            padding: "4px 10px",
            fontFamily: mono,
            fontSize: 10,
            letterSpacing: "0.05em",
            color: C.cream,
            cursor: "pointer",
          }}
        >
          yes
        </button>
        <button
          onClick={() => setConfirming(false)}
          style={{
            background: "transparent",
            border: `1px solid ${C.border}`,
            borderRadius: 6,
            padding: "4px 10px",
            fontFamily: mono,
            fontSize: 10,
            letterSpacing: "0.05em",
            color: C.muted,
            cursor: "pointer",
          }}
        >
          no
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: "transparent",
        border: `1px solid ${hover ? C.red : C.border}`,
        borderRadius: 6,
        padding: "4px 10px",
        fontFamily: mono,
        fontSize: 10,
        letterSpacing: "0.05em",
        color: hover ? C.red : C.muted,
        cursor: "pointer",
        transition: "all 0.15s",
      }}
    >
      delete
    </button>
  )
}

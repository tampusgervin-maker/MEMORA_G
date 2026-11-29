import { useState } from "react"
import { C, mono } from "../styles/theme"

export default function LogoutButton({ onClick }: { onClick: () => void }) {
  const [hover, setHover] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: "transparent",
        border: `1px solid ${hover ? C.amber : C.border}`,
        borderRadius: 6,
        padding: "5px 10px",
        fontFamily: mono,
        fontSize: 10,
        letterSpacing: "0.05em",
        color: hover ? C.amber : C.muted,
        cursor: "pointer",
        transition: "all 0.15s",
      }}
    >
      logout
    </button>
  )
}

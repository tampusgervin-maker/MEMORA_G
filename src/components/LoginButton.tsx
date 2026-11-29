import { useState } from "react"
import { C, sans } from "../styles/theme"

export default function LoginButton({ label }: { label: string }) {
  const [hover, setHover] = useState(false)
  return (
    <button
      type="submit"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: "100%",
        background: hover ? C.amberLight : C.amber,
        color: "#0c0c0a",
        border: "none",
        borderRadius: 8,
        padding: "11px 0",
        fontFamily: sans,
        fontSize: 14,
        fontWeight: 600,
        cursor: "pointer",
        transition: "background 0.15s",
        marginTop: 4,
      }}
    >
      {label}
    </button>
  )
}

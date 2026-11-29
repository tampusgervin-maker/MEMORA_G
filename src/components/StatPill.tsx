import { C, mono } from "../styles/theme"

export default function StatPill({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return (
    <div style={{ textAlign: "center" }}>
      <div
        style={{
          fontFamily: mono,
          fontSize: 16,
          fontWeight: 500,
          color: C.cream,
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontFamily: mono,
          fontSize: 10,
          color: C.muted,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
        }}
      >
        {label}
      </div>
    </div>
  )
}

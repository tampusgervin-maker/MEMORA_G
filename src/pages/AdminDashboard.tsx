import LogoutButton from "../components/LogoutButton"
import StatPill from "../components/StatPill"
import { C, mono, sans, serif } from "../styles/theme"
import type { UserRecord } from "../types"

export default function AdminDashboard({
  users,
  onLogout,
}: {
  users: UserRecord[]
  onLogout: () => void
}) {
  const totalNotes = users.reduce((sum, user) => sum + user.notes.length, 0)

  return (
    <div
      style={{
        height: "100%",
        background: C.bg,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header
        style={{
          height: 52,
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span
              style={{
                display: "inline-block",
                width: 7,
                height: 7,
                background: C.adminAccent,
                borderRadius: 2,
              }}
            />
            <span style={{ fontFamily: serif, fontSize: 18, color: C.cream }}>
              Memora
            </span>
          </div>
          <span
            style={{
              fontFamily: mono,
              fontSize: 10,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: C.adminAccent,
              background: `${C.adminAccent}18`,
              border: `1px solid ${C.adminAccent}40`,
              borderRadius: 4,
              padding: "2px 7px",
            }}
          >
            Admin
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", gap: 20 }}>
            <StatPill label="Users" value={users.length} />
            <StatPill label="Notes" value={totalNotes} />
          </div>
          <LogoutButton onClick={onLogout} />
        </div>
      </header>

      <main
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "32px 24px",
        }}
      >
        <section style={{ maxWidth: 680, margin: "0 auto" }}>
          <h1
            style={{
              fontFamily: mono,
              fontSize: 10,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: C.muted,
              fontWeight: 400,
              margin: "0 0 10px",
            }}
          >
            Users and note counts
          </h1>
          {users.length === 0 ? (
            <p style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>
              No users yet.
            </p>
          ) : (
            users.map((user) => (
              <div
                key={user.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "14px 16px",
                  borderBottom: `1px solid ${C.border}`,
                }}
              >
                <span
                  style={{ fontFamily: sans, fontSize: 14, color: C.cream }}
                >
                  {user.name}
                </span>
                <span
                  style={{
                    fontFamily: mono,
                    fontSize: 11,
                    color: C.adminAccent,
                  }}
                >
                  {user.notes.length}{" "}
                  {user.notes.length === 1 ? "note" : "notes"}
                </span>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  )
}

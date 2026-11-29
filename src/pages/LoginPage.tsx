import { useState } from "react"
import LoginButton from "../components/LoginButton"
import { C, mono, sans, serif } from "../styles/theme"

type LoginPageProps = {
  error: string
  onLogin: (email: string, password: string) => void
}

export default function LoginPage({ error, onLogin }: LoginPageProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [emailFocus, setEmailFocus] = useState(false)
  const [passFocus, setPassFocus] = useState(false)

  function submit(event: React.FormEvent) {
    event.preventDefault()
    onLogin(email, password)
  }

  return (
    <div
      style={{
        minHeight: "100%",
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                background: C.amber,
                borderRadius: 2,
              }}
            />
            <span
              style={{
                fontFamily: mono,
                fontSize: 10,
                letterSpacing: "0.18em",
                color: C.muted,
                textTransform: "uppercase",
              }}
            >
              personal notes
            </span>
          </div>
          <h1
            style={{
              fontFamily: serif,
              fontSize: 52,
              color: C.cream,
              lineHeight: 1.05,
              margin: 0,
            }}
          >
            Memora.
          </h1>
          <p
            style={{
              fontFamily: sans,
              fontSize: 14,
              color: C.muted,
              marginTop: 10,
            }}
          >
            Your private space to think clearly.
          </p>
        </div>

        <form
          onSubmit={submit}
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 14,
            padding: 32,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: mono,
                  fontSize: 10,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: C.muted,
                  marginBottom: 8,
                }}
              >
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                onFocus={() => setEmailFocus(true)}
                onBlur={() => setEmailFocus(false)}
                style={{
                  width: "100%",
                  background: C.bg,
                  border: `1px solid ${emailFocus ? C.amber : C.border}`,
                  borderRadius: 8,
                  padding: "10px 14px",
                  fontFamily: sans,
                  fontSize: 14,
                  color: C.cream,
                  outline: "none",
                  transition: "border-color 0.15s",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: mono,
                  fontSize: 10,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: C.muted,
                  marginBottom: 8,
                }}
              >
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                onFocus={() => setPassFocus(true)}
                onBlur={() => setPassFocus(false)}
                style={{
                  width: "100%",
                  background: C.bg,
                  border: `1px solid ${passFocus ? C.amber : C.border}`,
                  borderRadius: 8,
                  padding: "10px 14px",
                  fontFamily: sans,
                  fontSize: 14,
                  color: C.cream,
                  outline: "none",
                  transition: "border-color 0.15s",
                }}
              />
            </div>

            {error && (
              <p
                style={{
                  fontFamily: mono,
                  fontSize: 12,
                  color: C.red,
                  margin: 0,
                }}
              >
                {error}
              </p>
            )}

            <LoginButton label="Sign in" />
          </div>

          <div
            style={{
              marginTop: 24,
              borderTop: `1px solid ${C.borderSub}`,
              paddingTop: 18,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <p
              style={{
                fontFamily: mono,
                fontSize: 11,
                color: C.muted,
                margin: 0,
              }}
            >
              User demo: any email + any password
            </p>
            <p
              style={{
                fontFamily: mono,
                fontSize: 11,
                color: C.adminAccent,
                margin: 0,
              }}
            >
              Admin: admin@memora.com / admin123
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}

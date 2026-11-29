import { C, mono, sans, serif } from "../styles/theme"

type LandingPageProps = {
  onOpenLogin: () => void
  onOpenDemo: () => void
  onOpenAdmin: () => void
}

export default function LandingPage({
  onOpenLogin,
  onOpenDemo,
  onOpenAdmin,
}: LandingPageProps) {
  const features = [
    {
      title: "Clear thinking",
      description: "Write, refine, and return to ideas without losing momentum.",
    },
    {
      title: "Private by default",
      description: "Everything stays focused in one personal workspace.",
    },
    {
      title: "Built for rhythm",
      description: "Capture fresh thoughts and keep your next move in view.",
    },
  ]

  return (
    <div
      style={{
        minHeight: "100%",
        background:
          "radial-gradient(circle at top, rgba(212,146,42,0.18), transparent 28%), #0c0c0a",
        color: C.cream,
      }}
    >
      <header
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "22px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 9,
              height: 9,
              background: C.amber,
              borderRadius: 2,
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontFamily: serif,
              fontSize: 28,
              letterSpacing: "-0.04em",
            }}
          >
            Memora
          </span>
        </div>

        <nav style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span style={{ fontFamily: sans, color: C.mid, fontSize: 14 }}>
            Features
          </span>
          <span style={{ fontFamily: sans, color: C.mid, fontSize: 14 }}>
            Privacy
          </span>
          <button
            type="button"
            onClick={onOpenLogin}
            style={{
              border: `1px solid ${C.border}`,
              background: "transparent",
              color: C.cream,
              fontFamily: sans,
              fontSize: 14,
              padding: "10px 16px",
              borderRadius: 999,
              cursor: "pointer",
            }}
          >
            Sign in
          </button>
        </nav>
      </header>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "36px 24px 80px" }}>
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "1.2fr 0.8fr",
            gap: 42,
            alignItems: "center",
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontFamily: mono,
                fontSize: 11,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: C.amber,
                background: "rgba(212,146,42,0.08)",
                border: `1px solid ${C.border}`,
                borderRadius: 999,
                padding: "8px 12px",
              }}
            >
              Personal notes • calm workflow
            </div>

            <h1
              style={{
                fontFamily: serif,
                fontSize: "clamp(3.2rem, 6vw, 6.2rem)",
                lineHeight: 0.92,
                margin: "22px 0 18px",
                letterSpacing: "-0.06em",
              }}
            >
              Make room for your best ideas.
            </h1>

            <p
              style={{
                fontFamily: sans,
                fontSize: 18,
                lineHeight: 1.7,
                maxWidth: 620,
                color: C.mid,
                margin: 0,
              }}
            >
              Memora is a thoughtful note-taking website for turning quick sparks
              into organized, useful writing.
            </p>

            <div style={{ display: "flex", gap: 16, marginTop: 28, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={onOpenDemo}
                style={{
                  background: C.amber,
                  color: "#0c0c0a",
                  border: "none",
                  borderRadius: 999,
                  padding: "14px 22px",
                  fontFamily: sans,
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Try the demo
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                style={{
                  background: "transparent",
                  color: C.cream,
                  border: `1px solid ${C.border}`,
                  borderRadius: 999,
                  padding: "14px 22px",
                  fontFamily: sans,
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Admin preview
              </button>
            </div>

            <div
              style={{
                display: "flex",
                gap: 28,
                marginTop: 34,
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ fontFamily: serif, fontSize: 30 }}>12k+</div>
                <div style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
                  saved notes
                </div>
              </div>
              <div>
                <div style={{ fontFamily: serif, fontSize: 30 }}>4.9/5</div>
                <div style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
                  happy writers
                </div>
              </div>
              <div>
                <div style={{ fontFamily: serif, fontSize: 30 }}>24/7</div>
                <div style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
                  personal access
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              background: "rgba(22,22,18,0.9)",
              border: `1px solid ${C.border}`,
              borderRadius: 24,
              padding: 18,
              boxShadow: "0 30px 80px rgba(0,0,0,0.36)",
            }}
          >
            <div
              style={{
                border: `1px solid ${C.borderSub}`,
                borderRadius: 18,
                background: "#11110d",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  padding: "16px 18px",
                  borderBottom: `1px solid ${C.border}`,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      background: C.amber,
                      display: "inline-block",
                    }}
                  />
                  <span style={{ fontFamily: mono, fontSize: 11, color: C.muted }}>
                    memora.app
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: mono,
                    fontSize: 10,
                    color: C.amber,
                    border: `1px solid ${C.border}`,
                    borderRadius: 999,
                    padding: "4px 8px",
                  }}
                >
                  Live workspace
                </span>
              </div>

              <div style={{ padding: 18 }}>
                <div
                  style={{
                    background: "rgba(212,146,42,0.08)",
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: "12px 14px",
                    marginBottom: 16,
                  }}
                >
                  <div style={{ fontFamily: mono, fontSize: 10, color: C.muted }}>
                    Today
                  </div>
                  <div
                    style={{
                      fontFamily: serif,
                      fontSize: 26,
                      marginTop: 10,
                      lineHeight: 1.1,
                    }}
                  >
                    Designing the next chapter
                  </div>
                </div>

                <div style={{ display: "grid", gap: 12 }}>
                  {[
                    "Outline the launch copy",
                    "Book the customer feedback call",
                    "Collect experiments for next week",
                  ].map((item, index) => (
                    <div
                      key={item}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        background: index === 0 ? "rgba(212,146,42,0.06)" : "transparent",
                        border: `1px solid ${C.border}`,
                        borderRadius: 10,
                        padding: "12px 12px",
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          background: index === 0 ? C.amber : C.border,
                          display: "inline-block",
                        }}
                      />
                      <span
                        style={{
                          fontFamily: sans,
                          fontSize: 14,
                          color: index === 0 ? C.cream : C.mid,
                        }}
                      >
                        {item}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section style={{ marginTop: 86 }}>
          <div
            style={{
              fontFamily: mono,
              fontSize: 11,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: C.muted,
              marginBottom: 18,
            }}
          >
            Why Memora
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 18,
            }}
          >
            {features.map((feature) => (
              <div
                key={feature.title}
                style={{
                  background: "rgba(22,22,18,0.8)",
                  border: `1px solid ${C.border}`,
                  borderRadius: 18,
                  padding: 24,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    background: "rgba(212,146,42,0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 12,
                  }}
                >
                  <span style={{ fontSize: 18 }}>✦</span>
                </div>
                <h3
                  style={{
                    fontFamily: serif,
                    fontSize: 28,
                    margin: "0 0 8px",
                  }}
                >
                  {feature.title}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontFamily: sans,
                    fontSize: 15,
                    lineHeight: 1.7,
                    color: C.mid,
                  }}
                >
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}

import type { CSSProperties } from "react"

type Tone = "primary" | "accent"

type Shape = {
  size: number
  left: number
  top: number
  duration: number
  delay: number
  driftX: number
  driftY: number
  tone: Tone
  opacity: number
  /** Só usado na variante de polígonos. */
  polygon?: "triangle" | "hexagon" | "pentagon" | "diamond"
  spin?: number
}

const BUBBLES: Shape[] = [
  { size: 190, left: 6, top: 8, duration: 22, delay: 0, driftX: 26, driftY: -34, tone: "primary", opacity: 0.16 },
  { size: 120, left: 76, top: 4, duration: 18, delay: 1.6, driftX: -22, driftY: 30, tone: "accent", opacity: 0.14 },
  { size: 260, left: 62, top: 30, duration: 26, delay: 0.8, driftX: 34, driftY: 28, tone: "primary", opacity: 0.12 },
  { size: 90, left: 18, top: 44, duration: 16, delay: 2.4, driftX: -30, driftY: -24, tone: "accent", opacity: 0.18 },
  { size: 150, left: 4, top: 68, duration: 24, delay: 1.2, driftX: 28, driftY: -30, tone: "primary", opacity: 0.14 },
  { size: 200, left: 70, top: 74, duration: 20, delay: 3.2, driftX: -26, driftY: -32, tone: "accent", opacity: 0.1 },
  { size: 70, left: 44, top: 88, duration: 15, delay: 0.4, driftX: 20, driftY: -26, tone: "primary", opacity: 0.2 },
  { size: 110, left: 34, top: 18, duration: 19, delay: 2, driftX: -18, driftY: 26, tone: "primary", opacity: 0.1 },
]

const POLYGONS: Shape[] = [
  { size: 170, left: 8, top: 10, duration: 26, delay: 0, driftX: 24, driftY: -30, tone: "primary", opacity: 0.22, polygon: "hexagon", spin: 18 },
  { size: 110, left: 74, top: 6, duration: 21, delay: 1.4, driftX: -20, driftY: 28, tone: "accent", opacity: 0.24, polygon: "triangle", spin: -24 },
  { size: 230, left: 64, top: 34, duration: 30, delay: 0.6, driftX: 30, driftY: 26, tone: "primary", opacity: 0.16, polygon: "pentagon", spin: 14 },
  { size: 90, left: 20, top: 48, duration: 18, delay: 2.2, driftX: -26, driftY: -22, tone: "accent", opacity: 0.26, polygon: "diamond", spin: 30 },
  { size: 150, left: 3, top: 70, duration: 27, delay: 1, driftX: 26, driftY: -28, tone: "primary", opacity: 0.2, polygon: "triangle", spin: -16 },
  { size: 190, left: 72, top: 76, duration: 24, delay: 3, driftX: -24, driftY: -30, tone: "accent", opacity: 0.16, polygon: "hexagon", spin: 20 },
  { size: 80, left: 46, top: 90, duration: 17, delay: 0.3, driftX: 18, driftY: -24, tone: "primary", opacity: 0.28, polygon: "diamond", spin: -28 },
  { size: 120, left: 36, top: 20, duration: 22, delay: 1.8, driftX: -16, driftY: 24, tone: "primary", opacity: 0.18, polygon: "pentagon", spin: 22 },
]

const CLIP_PATHS: Record<NonNullable<Shape["polygon"]>, string> = {
  triangle: "polygon(50% 0%, 100% 100%, 0% 100%)",
  hexagon: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
  pentagon: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
  diamond: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
}

function toneGradient(tone: Tone) {
  const color = tone === "primary" ? "var(--color-primary)" : "var(--color-accent)"
  return `radial-gradient(circle at 30% 30%, ${color}, transparent 70%)`
}

export function AmbientBackground({
  variant = "bubbles",
}: {
  variant?: "bubbles" | "polygons"
}) {
  const shapes = variant === "polygons" ? POLYGONS : BUBBLES

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,color-mix(in_oklab,var(--color-primary)_18%,transparent)_0,transparent_60%)]" />
      <div className="game-home-grid absolute inset-0 opacity-70" />

      {shapes.map((shape, i) => (
        <span
          key={i}
          className={
            variant === "polygons" ? "game-bubble game-poly blur-[2px]" : "game-bubble blur-2xl"
          }
          style={
            {
              width: shape.size,
              height: shape.size,
              left: `${shape.left}%`,
              top: `${shape.top}%`,
              opacity: shape.opacity,
              background: toneGradient(shape.tone),
              clipPath: shape.polygon ? CLIP_PATHS[shape.polygon] : undefined,
              "--bubble-duration": `${shape.duration}s`,
              "--bubble-delay": `${shape.delay}s`,
              "--bubble-x": `${shape.driftX}px`,
              "--bubble-y": `${shape.driftY}px`,
              "--bubble-spin": `${shape.spin ?? 0}deg`,
            } as CSSProperties
          }
        />
      ))}

      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
    </div>
  )
}

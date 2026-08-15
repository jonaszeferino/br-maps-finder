"use client"

import { useEffect, useRef, useState } from "react"
import { Crosshair, MapPinned, Route, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  GAME_MODE_DESCRIPTIONS,
  GAME_MODE_LABELS,
  type GameMode,
} from "@/lib/game/modes"
import type { RoundCount } from "@/lib/game/ranking"

type Props = {
  mode: GameMode
  playerName: string
  rounds: RoundCount
  onComplete: () => void
  onCancel: () => void
}

export function GameTransition({
  mode,
  playerName,
  rounds,
  onComplete,
  onCancel,
}: Props) {
  const [count, setCount] = useState(3)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCount((current) => Math.max(0, current - 1))
    }, 800)
    const timeout = window.setTimeout(() => {
      if (completedRef.current) return
      completedRef.current = true
      onCompleteRef.current()
    }, 3200)

    return () => {
      window.clearInterval(interval)
      window.clearTimeout(timeout)
    }
  }, [])

  const ModeIcon = mode === "fronteiras" ? Route : MapPinned

  const finishNow = () => {
    if (completedRef.current) return
    completedRef.current = true
    onComplete()
  }

  return (
    <div className="game-transition-grid relative flex h-dvh min-h-[32rem] overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,var(--color-primary)_0,transparent_55%)] opacity-[0.08]" />

      <div className="absolute left-3 top-3 z-20 sm:left-4 sm:top-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Voltar
        </Button>
      </div>
      <div className="absolute right-3 top-3 z-20 sm:right-4 sm:top-4">
        <ThemeToggle />
      </div>

      <main className="relative z-10 m-auto flex w-full max-w-lg flex-col items-center px-5 text-center">
        <div className="relative mb-7 flex h-40 w-40 items-center justify-center sm:h-48 sm:w-48">
          <span className="game-radar-ring absolute inset-0 rounded-full border border-primary/20" />
          <span className="game-radar-ring game-radar-delay absolute inset-5 rounded-full border border-primary/30" />
          <span className="absolute inset-10 rounded-full border border-primary/40 bg-primary/10" />
          <Crosshair className="absolute h-full w-full text-primary/15" strokeWidth={0.5} />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/30 bg-card/90 text-primary shadow-2xl shadow-primary/20 backdrop-blur">
            <ModeIcon className="h-9 w-9" />
          </div>
        </div>

        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">
          Preparando partida
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {GAME_MODE_LABELS[mode]}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          {GAME_MODE_DESCRIPTIONS[mode]}
        </p>

        <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-card/75 px-4 py-3 text-sm shadow-sm backdrop-blur">
          <span className="font-medium text-foreground">{playerName}</span>
          <span className="h-4 w-px bg-border" />
          <span className="text-muted-foreground">{rounds} rodadas</span>
          <span className="h-4 w-px bg-border" />
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Timer className="h-3.5 w-3.5" />
            4s Imune
          </span>
        </div>

        <div className="mt-8 h-20">
          <span
            key={count}
            className="game-count-pop block font-mono text-6xl font-black tabular-nums text-primary"
          >
            {count > 0 ? count : "VAI!"}
          </span>
        </div>

        <button
          type="button"
          onClick={finishNow}
          className="mt-2 text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Pular introdução
        </button>
      </main>

      <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-full overflow-hidden bg-border">
        <span className="game-loading-bar block h-full bg-primary" />
      </div>
    </div>
  )
}

"use client"

import { useEffect, useState } from "react"
import { BorderGame } from "@/components/game/border-game"
import { GameTransition } from "@/components/game/game-transition"
import { MuniGame } from "@/components/game/muni-game"
import { StartMenu } from "@/components/game/start-menu"
import type { GameMode } from "@/lib/game/modes"
import type { RoundCount } from "@/lib/game/ranking"

type Phase = "menu" | "transition" | "playing"
type Match = {
  id: number
  mode: GameMode
  rounds: RoundCount
  playerName: string
}

export function GameApp() {
  const [phase, setPhase] = useState<Phase>("menu")
  const [match, setMatch] = useState<Match | null>(null)
  const [matchSeq, setMatchSeq] = useState(0)
  const [borderCount, setBorderCount] = useState(0)
  const [municipalityCount, setMunicipalityCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch("/geo/game-manifest.json", {
          cache: "force-cache",
        })
        if (!res.ok) throw new Error(`Manifesto: ${res.status}`)
        const manifest = (await res.json()) as {
          borderCount: number
          municipalityCount: number
        }
        if (cancelled) return
        setBorderCount(manifest.borderCount)
        setMunicipalityCount(manifest.municipalityCount)
        setLoading(false)
      } catch (err) {
        console.error(err)
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erro ao carregar")
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm">Carregando…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-2 bg-background px-6 text-center">
        <p className="text-sm text-muted-foreground">Não foi possível iniciar.</p>
        <p className="font-mono text-xs text-destructive">{error}</p>
      </div>
    )
  }

  if (phase === "menu" || !match) {
    return (
      <StartMenu
        borderCount={borderCount}
        municipalityCount={municipalityCount}
        onStart={(opts) => {
          const id = matchSeq + 1
          setMatchSeq(id)
          setMatch({ id, ...opts })
          setPhase("transition")
        }}
      />
    )
  }

  if (phase === "transition") {
    return (
      <GameTransition
        mode={match.mode}
        playerName={match.playerName}
        rounds={match.rounds}
        onComplete={() => setPhase("playing")}
        onCancel={() => {
          setPhase("menu")
          setMatch(null)
        }}
      />
    )
  }

  if (match.mode === "municipios") {
    return (
      <MuniGame
        key={`muni-${match.id}`}
        playerName={match.playerName}
        totalRounds={match.rounds}
        onExitToMenu={() => {
          setPhase("menu")
          setMatch(null)
        }}
      />
    )
  }

  return (
    <BorderGame
      key={`border-${match.id}`}
      playerName={match.playerName}
      totalRounds={match.rounds}
      onExitToMenu={() => {
        setPhase("menu")
        setMatch(null)
      }}
    />
  )
}

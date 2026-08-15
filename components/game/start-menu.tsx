"use client"

import { useEffect, useState } from "react"
import { MapPin, Shapes, Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ThemeToggle } from "@/components/theme-toggle"
import { AmbientBackground } from "@/components/game/ambient-background"
import {
  GAME_MODE_DESCRIPTIONS,
  GAME_MODE_LABELS,
  type GameMode,
} from "@/lib/game/modes"
import {
  ROUND_OPTIONS,
  loadRanking,
  type RankingEntry,
  type RoundCount,
} from "@/lib/game/ranking"
import { cn } from "@/lib/utils"

type Props = {
  borderCount: number
  municipalityCount: number
  onStart: (opts: {
    mode: GameMode
    rounds: RoundCount
    playerName: string
  }) => void
}

export function StartMenu({
  borderCount,
  municipalityCount,
  onStart,
}: Props) {
  const [mode, setMode] = useState<GameMode>("municipios")
  const [rounds, setRounds] = useState<RoundCount>(10)
  const [playerName, setPlayerName] = useState("")
  const [ranking, setRanking] = useState<RankingEntry[]>([])

  useEffect(() => {
    setRanking(loadRanking(mode).slice(0, 10))
  }, [mode])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("fronteiras-player-name")
      if (saved) setPlayerName(saved)
    } catch {
      // ignore
    }
  }, [])

  const handleStart = () => {
    const name = playerName.trim() || "Anônimo"
    try {
      window.localStorage.setItem("fronteiras-player-name", name)
    } catch {
      // ignore
    }
    onStart({ mode, rounds, playerName: name })
  }

  return (
    <div className="relative flex h-dvh flex-col overflow-y-auto bg-background">
      <AmbientBackground />
      <div className="fixed right-3 top-3 z-20 sm:right-4 sm:top-4">
        <ThemeToggle />
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-5 px-4 py-16 sm:gap-8 sm:px-5 sm:py-10">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:mb-4 sm:h-12 sm:w-12">
            <MapPin className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Brasil Guess
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Escolha o modo e explore todos os municípios do Brasil
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Modo</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: "municipios" as const,
                  icon: MapPin,
                  meta: `${municipalityCount} municípios`,
                },
                {
                  id: "fronteiras" as const,
                  icon: Shapes,
                  meta: `${borderCount} fronteiras`,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon
              const selected = mode === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={cn(
                    "flex min-h-[5.5rem] flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors",
                    "backdrop-blur",
                    selected
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border bg-card/75 text-foreground hover:bg-secondary/80",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-sm font-semibold">
                    {GAME_MODE_LABELS[item.id]}
                  </span>
                  <span className="text-[11px] leading-snug text-muted-foreground">
                    {GAME_MODE_DESCRIPTIONS[item.id]}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {item.meta}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">
            Seu nome
          </label>
          <Input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Como quer aparecer no ranking"
            maxLength={24}
            className="h-11 bg-card/75 backdrop-blur"
            autoComplete="nickname"
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Quantas rodadas?
          </p>
          <div className="grid grid-cols-4 gap-2">
            {ROUND_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRounds(n)}
                className={cn(
                  "min-h-11 rounded-lg border py-3 font-mono text-sm font-semibold backdrop-blur transition-colors",
                  rounds === n
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card/75 text-foreground hover:bg-secondary/80",
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <Button type="button" size="lg" className="h-11 w-full" onClick={handleStart}>
          Começar {GAME_MODE_LABELS[mode]}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          A cada dica: 4s Imune, depois −10 pts/s. Se o valor cair até a
          próxima dica, o step avança automaticamente.
        </p>

        <section className="rounded-xl border border-border bg-card/75 p-3 backdrop-blur sm:p-4">
          <div className="mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-foreground" />
            <h2 className="text-sm font-semibold text-foreground">
              Ranking · {GAME_MODE_LABELS[mode]}
            </h2>
          </div>
          {ranking.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma partida ainda. Seja o primeiro!
            </p>
          ) : (
            <ol className="max-h-52 space-y-2 overflow-y-auto pr-1 sm:max-h-none">
              {ranking.map((entry, i) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-5 shrink-0 font-mono text-xs text-muted-foreground">
                      {i + 1}.
                    </span>
                    <span className="truncate font-medium text-foreground">
                      {entry.playerName}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {entry.totalScore} pts · {entry.rounds}r
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}

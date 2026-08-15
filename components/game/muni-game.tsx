"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { FeatureCollection, Geometry } from "geojson"
import { Home, Lightbulb, RotateCcw, Search, Timer, X } from "lucide-react"
import { HintSteps } from "@/components/game/hint-steps"
import { MuniMap } from "@/components/game/muni-map"
import { ThemeToggle } from "@/components/theme-toggle"
import { AmbientBackground } from "@/components/game/ambient-background"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  normalizeMuniName,
  type MuniOption,
} from "@/lib/game/borders"
import {
  MUNI_HINT_LABELS,
  MUNI_HINT_STEP_SHORT,
  MUNI_HINT_STEPS,
  MUNI_SCORE_BY_HINT,
  muniCanRevealMore,
  muniNextHintLevel,
  muniScoreForHint,
} from "@/lib/game/muni-hints"
import {
  buildFiveOptions,
  checkMuniGuess,
  municipalitiesFromGeo,
  pickDiscardedOptions,
  pickRandomMunicipality,
} from "@/lib/game/municipalities"
import { saveRankingEntry, type RoundCount } from "@/lib/game/ranking"
import {
  TIMER_DECAY_PER_SECOND,
  TIMER_GRACE_SECONDS,
  formatTimer,
  liveRoundScore,
  timePenalty,
} from "@/lib/game/timer"
import type {
  BorderMunicipality,
  HintLevel,
  RoundStatus,
} from "@/lib/game/types"
import { getRegionName, getStateByMuniId } from "@/lib/brazil-states"
import { cn } from "@/lib/utils"

type Geo = FeatureCollection<Geometry, { id: string; name: string }>
type Phase = "playing" | "finished"

const HINT_CONFIG = {
  steps: MUNI_HINT_STEPS,
  labels: MUNI_HINT_LABELS,
  shortLabels: MUNI_HINT_STEP_SHORT,
  scores: MUNI_SCORE_BY_HINT,
}

type Props = {
  playerName: string
  totalRounds: RoundCount
  onExitToMenu: () => void
}

export function MuniGame({ playerName, totalRounds, onExitToMenu }: Props) {
  const [geo, setGeo] = useState<Geo | null>(null)
  const [allMunis, setAllMunis] = useState<MuniOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [phase, setPhase] = useState<Phase>("playing")
  const [roundIndex, setRoundIndex] = useState(0)
  const [wonRounds, setWonRounds] = useState(0)
  const [sessionScore, setSessionScore] = useState(0)

  const [target, setTarget] = useState<BorderMunicipality | null>(null)
  const [hintLevel, setHintLevel] = useState<HintLevel>(0)
  const [status, setStatus] = useState<RoundStatus>("playing")
  const [roundScore, setRoundScore] = useState(0)

  const [guess, setGuess] = useState("")
  const [feedback, setFeedback] = useState<string | null>(null)
  const [optionsFive, setOptionsFive] = useState<MuniOption[]>([])
  const [discarded, setDiscarded] = useState<MuniOption[]>([])

  const [elapsed, setElapsed] = useState(0)
  const roundStartedAt = useRef<number | null>(null)
  const sessionScoreRef = useRef(0)
  const wonRoundsRef = useRef(0)

  const state = target ? getStateByMuniId(target.id) : undefined
  const regionName = state ? getRegionName(state.regionId) : ""
  const stateLabel = state ? `${state.name} (${state.uf})` : ""

  const potentialScore = liveRoundScore(muniScoreForHint(hintLevel), elapsed)
  const penalty = timePenalty(elapsed)
  const inDecay = elapsed >= TIMER_GRACE_SECONDS
  const inMultipleChoice = hintLevel >= 4
  const discardedIds = useMemo(
    () => new Set(hintLevel >= 5 ? discarded.map((d) => d.id) : []),
    [hintLevel, discarded],
  )

  const beginRound = useCallback((munis: MuniOption[], excludeId?: string) => {
    const next = pickRandomMunicipality(munis, excludeId)
    const five = buildFiveOptions(next, munis)
    setTarget(next)
    setOptionsFive(five)
    setDiscarded(pickDiscardedOptions(next, five))
    setHintLevel(0)
    setStatus("playing")
    setRoundScore(0)
    setGuess("")
    setFeedback(null)
    setElapsed(0)
    roundStartedAt.current = Date.now()
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch("/geo/br.json", { cache: "force-cache" })
        if (!res.ok) throw new Error(`Geo Brasil: ${res.status}`)
        const geoData = (await res.json()) as Geo
        if (!geoData.features?.length) throw new Error("Geo Brasil vazio")
        const munis = municipalitiesFromGeo(geoData)
        if (cancelled) return
        setGeo(geoData)
        setAllMunis(munis)
        beginRound(munis)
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
  }, [beginRound])

  useEffect(() => {
    if (phase !== "playing" || status !== "playing") return
    const id = window.setInterval(() => {
      if (roundStartedAt.current == null) return
      setElapsed((Date.now() - roundStartedAt.current) / 1000)
    }, 200)
    return () => window.clearInterval(id)
  }, [phase, status, target?.id])

  const finishMatch = useCallback(
    (finalScore: number, finalWon: number) => {
      saveRankingEntry({
        playerName,
        totalScore: finalScore,
        rounds: totalRounds,
        wonRounds: finalWon,
        mode: "municipios",
      })
      setPhase("finished")
    },
    [playerName, totalRounds],
  )

  const endRound = useCallback((result: "won" | "lost", points: number) => {
    setStatus(result)
    setRoundScore(points)
    roundStartedAt.current = null
    if (result === "won") {
      const nextScore = sessionScoreRef.current + points
      const nextWon = wonRoundsRef.current + 1
      sessionScoreRef.current = nextScore
      wonRoundsRef.current = nextWon
      setSessionScore(nextScore)
      setWonRounds(nextWon)
      setFeedback(`Acertou! +${points} pontos`)
    }
  }, [])

  const applyHintAdvance = useCallback(
    (next: HintLevel, auto: boolean) => {
      setHintLevel(next)
      setElapsed(0)
      roundStartedAt.current = Date.now()
      if (next >= 4) {
        setGuess((prev) => {
          // Se a escolha atual for uma das descartadas no step final, limpa
          if (next >= 5 && discarded.some((d) => d.name === prev)) return ""
          return next === 4 ? "" : prev
        })
      }
      setFeedback(
        auto
          ? `Tempo esgotou o valor — dica liberada: ${MUNI_HINT_LABELS[next]}`
          : null,
      )
    },
    [discarded],
  )

  useEffect(() => {
    if (phase !== "playing" || status !== "playing") return
    const current = liveRoundScore(muniScoreForHint(hintLevel), elapsed)
    const next = muniNextHintLevel(hintLevel)

    if (next != null) {
      const threshold = muniScoreForHint(next)
      if (current <= threshold) applyHintAdvance(next, true)
      return
    }

    if (current <= 0) {
      setFeedback(
        target
          ? `Tempo esgotado. Resposta: ${target.name}`
          : "Tempo esgotado",
      )
      endRound("lost", 0)
    }
  }, [phase, status, hintLevel, elapsed, applyHintAdvance, endRound, target])

  const revealHint = () => {
    if (status !== "playing") return
    const next = muniNextHintLevel(hintLevel)
    if (next == null) {
      setFeedback(target ? `Resposta: ${target.name}` : "Fim das dicas")
      endRound("lost", 0)
      return
    }
    applyHintAdvance(next, false)
  }

  const giveUp = () => {
    if (status !== "playing" || !target) return
    setFeedback(`Resposta: ${target.name}`)
    endRound("lost", 0)
  }

  const submitGuess = () => {
    if (status !== "playing" || !target) return
    if (!guess.trim()) {
      setFeedback("Escolha o município")
      return
    }
    const ok = checkMuniGuess(target, guess)
    if (ok) {
      const points = liveRoundScore(muniScoreForHint(hintLevel), elapsed)
      endRound("won", points)
      return
    }

    if (inMultipleChoice) {
      setFeedback(`Errado. Resposta: ${target.name}`)
      endRound("lost", 0)
      return
    }

    setFeedback("Errado — tente de novo ou libere uma dica")
  }

  const goNext = () => {
    if (!target || allMunis.length === 0) return
    const completed = roundIndex + 1
    if (completed >= totalRounds) {
      finishMatch(sessionScoreRef.current, wonRoundsRef.current)
      return
    }
    setRoundIndex(completed)
    beginRound(allMunis, target.id)
  }

  const revealed = status === "won" || status === "lost"
  const isLastRound = roundIndex + 1 >= totalRounds

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm">Carregando municípios do Brasil…</p>
        </div>
      </div>
    )
  }

  if (error || !geo || !target) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-2 bg-background px-6 text-center">
        <p className="text-sm text-muted-foreground">Não foi possível iniciar o jogo.</p>
        {error && <p className="font-mono text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  if (phase === "finished") {
    return (
      <FinishedScreen
        playerName={playerName}
        totalScore={sessionScore}
        totalRounds={totalRounds}
        wonRounds={wonRounds}
        onMenu={onExitToMenu}
      />
    )
  }

  return (
    <div className="flex h-dvh flex-col overflow-y-auto bg-background lg:overflow-hidden">
      <header className="sticky top-0 z-40 flex shrink-0 flex-col items-stretch gap-2 border-b border-border bg-background/95 px-3 py-2.5 backdrop-blur sm:static sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            aria-label="Voltar para a home"
            onClick={onExitToMenu}
          >
            <Home className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-base font-semibold leading-none text-foreground">
              Municípios
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {playerName} · rodada {roundIndex + 1}/{totalRounds}
            </p>
          </div>
        </div>
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start sm:gap-6">
          <Stat value={`${sessionScore}`} label="pontos" />
          <Stat value={`${potentialScore}`} label="vale agora" />
          <div className="flex flex-col">
            <span
              className={cn(
                "inline-flex items-center gap-1 font-mono text-base font-semibold leading-none sm:gap-1.5 sm:text-xl",
                inDecay && status === "playing"
                  ? "text-destructive"
                  : "text-foreground",
              )}
            >
              <Timer className="h-4 w-4" />
              {formatTimer(elapsed)}
            </span>
            <span className="mt-1 hidden text-xs text-muted-foreground sm:block">
              {status !== "playing"
                ? "rodada encerrada"
                : inDecay
                  ? `−${TIMER_DECAY_PER_SECOND}/s (−${penalty})`
                  : `Imune ${Math.max(0, Math.ceil(TIMER_GRACE_SECONDS - elapsed))}s`}
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <HintSteps
        currentLevel={hintLevel}
        status={status}
        config={HINT_CONFIG}
      />

      <div className="flex min-h-0 flex-none flex-col lg:flex-1 lg:flex-row">
        <div className="relative h-[38dvh] min-h-[260px] min-w-0 flex-none overflow-hidden bg-secondary/40 lg:h-full lg:min-h-0 lg:flex-1">
          <div className="absolute inset-0 box-border p-2 sm:p-4">
            <MuniMap
              key={target.id}
              geo={geo}
              municipality={target}
              hintLevel={hintLevel}
              revealed={revealed}
            />
          </div>

          <div className="pointer-events-none absolute bottom-2 left-2 z-20 max-w-[min(22rem,calc(100%-1rem))] space-y-1.5 sm:bottom-4 sm:left-4 sm:space-y-2">
            <div className="rounded-md border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
              <p className="font-medium text-foreground">
                {MUNI_HINT_LABELS[hintLevel]}
              </p>
              {hintLevel >= 1 && (
                <p className="mt-1 text-foreground">Região: {regionName}</p>
              )}
              {hintLevel >= 3 && (
                <p className="mt-0.5 text-foreground">
                  Estado: {stateLabel}
                </p>
              )}
            </div>
          </div>
        </div>

        <aside className="flex w-full shrink-0 flex-col border-t border-border bg-card lg:h-full lg:w-[380px] lg:overflow-hidden lg:border-l lg:border-t-0">
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:gap-4 lg:overflow-y-auto lg:p-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Seu chute</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {hintLevel >= 5
                  ? "Duas opções erradas foram descartadas (em vermelho). Escolha entre as 3 restantes — uma tentativa."
                  : hintLevel >= 4
                    ? "Escolha entre as 5 opções. Só vale uma tentativa."
                    : "Digite o nome do município."}
              </p>
            </div>

            {inMultipleChoice ? (
              <ChoiceList
                value={guess}
                onChange={setGuess}
                options={optionsFive}
                discardedIds={discardedIds}
                disabled={status !== "playing"}
              />
            ) : (
              <MuniPicker
                label="Município"
                value={guess}
                onChange={setGuess}
                options={allMunis}
                disabled={status !== "playing"}
              />
            )}

            {feedback && (
              <p
                className={cn(
                  "rounded-md px-3 py-2 text-sm",
                  status === "won" && "bg-primary/10 text-foreground",
                  status === "lost" && "bg-destructive/10 text-destructive",
                  status === "playing" && "bg-secondary text-foreground",
                )}
              >
                {feedback}
              </p>
            )}

            {status === "playing" ? (
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  size="lg"
                  className="h-11 w-full lg:h-9"
                  onClick={submitGuess}
                >
                  Confirmar chute
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1 lg:h-8"
                    disabled={!muniCanRevealMore(hintLevel)}
                    onClick={revealHint}
                  >
                    <Lightbulb className="h-4 w-4" />
                    Liberar dica
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 lg:h-8"
                    onClick={giveUp}
                  >
                    Desistir
                  </Button>
                </div>
                {!muniCanRevealMore(hintLevel) && (
                  <Button
                    type="button"
                    variant="destructive"
                    className="h-11 w-full lg:h-8"
                    onClick={revealHint}
                  >
                    Não sei — 0 pontos
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {status === "won" && (
                  <p className="text-sm text-muted-foreground">
                    Rodada:{" "}
                    <span className="font-mono font-semibold text-foreground">
                      +{roundScore}
                    </span>
                  </p>
                )}
                <p className="text-xs text-muted-foreground">{target.name}</p>
                <Button
                  type="button"
                  size="lg"
                  className="h-11 w-full lg:h-9"
                  onClick={goNext}
                >
                  <RotateCcw className="h-4 w-4" />
                  {isLastRound ? "Ver resultado" : "Próximo município"}
                </Button>
              </div>
            )}

            <UnlockedHints
              hintLevel={hintLevel}
              regionName={regionName}
              stateLabel={stateLabel}
            />

            <details className="mt-auto border-t border-border pt-3 text-xs text-muted-foreground lg:space-y-2 lg:pt-4" open>
              <summary className="cursor-pointer font-medium text-foreground lg:pointer-events-none">
                Pontuação e regras
              </summary>
              <ul className="mt-2 space-y-1">
                <li>1000 — silhueta do município</li>
                <li>800 — + região</li>
                <li>700 — + silhueta do estado</li>
                <li>600 — + nome do estado</li>
                <li>500 — + 5 opções</li>
                <li>200 — 2 opções erradas em vermelho</li>
                <li>0 — sem acerto</li>
                <li className="pt-1">
                  A cada dica: {TIMER_GRACE_SECONDS}s Imune, depois −
                  {TIMER_DECAY_PER_SECOND} pts/s. Ao chegar no valor da próxima
                  dica, o step avança sozinho.
                </li>
              </ul>
            </details>
          </div>
        </aside>
      </div>
    </div>
  )
}

function FinishedScreen({
  playerName,
  totalScore,
  totalRounds,
  wonRounds,
  onMenu,
}: {
  playerName: string
  totalScore: number
  totalRounds: number
  wonRounds: number
  onMenu: () => void
}) {
  const avg = totalRounds > 0 ? Math.round(totalScore / totalRounds) : 0
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-y-auto bg-background px-4 py-16">
      <AmbientBackground variant="polygons" />
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-semibold text-foreground">Partida encerrada</h1>
        <p className="text-sm text-muted-foreground">{playerName}</p>
        <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-card/75 p-4 backdrop-blur">
          <Stat value={`${totalScore}`} label="pontos" />
          <Stat value={`${wonRounds}/${totalRounds}`} label="acertos" />
          <Stat value={`${avg}`} label="média/rodada" />
        </div>
        <Button type="button" size="lg" className="h-11 w-full" onClick={onMenu}>
          Voltar ao início
        </Button>
      </div>
    </div>
  )
}

function UnlockedHints({
  hintLevel,
  regionName,
  stateLabel,
}: {
  hintLevel: HintLevel
  regionName: string
  stateLabel: string
}) {
  const items: { label: string; value: string }[] = [
    { label: "Mapa", value: "Silhueta do município" },
  ]
  if (hintLevel >= 1) items.push({ label: "Região", value: regionName })
  if (hintLevel >= 2) {
    items.push({ label: "Silhueta", value: "Contorno do estado no mapa" })
  }
  if (hintLevel >= 3) {
    items.push({ label: "Estado", value: stateLabel })
  }
  if (hintLevel >= 4) {
    items.push({
      label: "Opções",
      value:
        hintLevel >= 5
          ? "2 erradas marcadas em vermelho · restam 3"
          : "5 alternativas",
    })
  }

  return (
    <div className="rounded-lg border border-border bg-secondary/40 px-3 py-3">
      <p className="text-xs font-medium text-foreground">Dicas liberadas</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex gap-2 text-xs">
            <span className="shrink-0 font-medium text-muted-foreground">
              {item.label}:
            </span>
            <span className="text-foreground">{item.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-mono text-base font-semibold leading-none text-foreground sm:text-xl">
        {value}
      </span>
      <span className="mt-1 text-[10px] text-muted-foreground sm:text-xs">
        {label}
      </span>
    </div>
  )
}

function ChoiceList({
  value,
  onChange,
  options,
  discardedIds,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  options: MuniOption[]
  discardedIds: Set<string>
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {options.map((opt) => {
        const discarded = discardedIds.has(opt.id)
        const selected = !discarded && value === opt.name
        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled || discarded}
            onClick={() => onChange(opt.name)}
            className={cn(
              "min-h-11 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
              discarded &&
                "cursor-not-allowed border-destructive/40 bg-destructive/10 text-destructive line-through opacity-80",
              !discarded &&
                selected &&
                "border-primary bg-primary/10 text-foreground",
              !discarded &&
                !selected &&
                "border-border bg-card text-foreground hover:bg-secondary",
              disabled && !discarded && "opacity-40",
            )}
          >
            {opt.name}
            {discarded && (
              <span className="ml-2 text-[10px] font-medium no-underline">
                descartada
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function MuniPicker({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: MuniOption[]
  disabled?: boolean
}) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)

  const results = useMemo(() => {
    const q = normalizeMuniName(query)
    if (q.length < 1) return []
    return options
      .filter((o) => normalizeMuniName(o.name).includes(q))
      .slice(0, 8)
  }, [query, options])

  return (
    <div className="relative">
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {value ? (
        <div className="flex h-11 items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 lg:h-9">
          <span className="truncate text-sm text-foreground">{value}</span>
          {!disabled && (
            <button
              type="button"
              aria-label="Limpar"
              onClick={() => {
                onChange("")
                setQuery("")
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            disabled={disabled}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            placeholder="Buscar município…"
            className="h-11 pl-9 lg:h-8"
          />
          {open && results.length > 0 && (
            <ul className="absolute z-30 mt-1 max-h-48 w-full overflow-auto rounded-md border border-border bg-popover shadow-md">
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="flex w-full px-3 py-2 text-left text-sm hover:bg-secondary"
                    onClick={() => {
                      onChange(r.name)
                      setQuery("")
                      setOpen(false)
                    }}
                  >
                    {r.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

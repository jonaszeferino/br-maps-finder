"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { FeatureCollection, Geometry } from "geojson"
import { Home, Lightbulb, RotateCcw, Search, Timer, X } from "lucide-react"
import { BorderMap } from "@/components/game/border-map"
import { HintSteps } from "@/components/game/hint-steps"
import { ThemeToggle } from "@/components/theme-toggle"
import { AmbientBackground } from "@/components/game/ambient-background"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  buildMultipleChoiceOptions,
  checkGuess,
  loadBordersCatalog,
  municipalityOptionsFromCatalog,
  normalizeMuniName,
  pickRandomBorder,
  type MuniOption,
} from "@/lib/game/borders"
import {
  HINT_LABELS,
  canRevealMore,
  nextHintLevel,
  scoreForHint,
} from "@/lib/game/hints"
import {
  saveRankingEntry,
  type RoundCount,
} from "@/lib/game/ranking"
import {
  TIMER_DECAY_PER_SECOND,
  TIMER_GRACE_SECONDS,
  formatTimer,
  liveRoundScore,
  timePenalty,
} from "@/lib/game/timer"
import type { Border, BordersCatalog, HintLevel, RoundStatus } from "@/lib/game/types"
import { getRegionName, getStateByMuniId } from "@/lib/brazil-states"
import { cn } from "@/lib/utils"

type Geo = FeatureCollection<Geometry, { id: string; name: string }>
type Phase = "playing" | "finished"

type Props = {
  playerName: string
  totalRounds: RoundCount
  onExitToMenu: () => void
}

export function BorderGame({ playerName, totalRounds, onExitToMenu }: Props) {
  const [catalog, setCatalog] = useState<BordersCatalog | null>(null)
  const [geo, setGeo] = useState<Geo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [phase, setPhase] = useState<Phase>("playing")
  const [roundIndex, setRoundIndex] = useState(0)
  const [wonRounds, setWonRounds] = useState(0)
  const [sessionScore, setSessionScore] = useState(0)

  const [border, setBorder] = useState<Border | null>(null)
  const [hintLevel, setHintLevel] = useState<HintLevel>(0)
  const [status, setStatus] = useState<RoundStatus>("playing")
  const [roundScore, setRoundScore] = useState(0)

  const [guessA, setGuessA] = useState("")
  const [guessB, setGuessB] = useState("")
  const [feedback, setFeedback] = useState<string | null>(null)
  const [mcOptions, setMcOptions] = useState<{
    optionsA: MuniOption[]
    optionsB: MuniOption[]
  } | null>(null)

  const [elapsed, setElapsed] = useState(0)
  const roundStartedAt = useRef<number | null>(null)
  const sessionScoreRef = useRef(0)
  const wonRoundsRef = useRef(0)

  const borderStates = useMemo(() => {
    if (!border) return []
    const states = [
      getStateByMuniId(border.a.id),
      getStateByMuniId(border.b.id),
    ].filter((s): s is NonNullable<typeof s> => Boolean(s))
    return states.filter(
      (state, index) => states.findIndex((s) => s.uf === state.uf) === index,
    )
  }, [border])
  const regionName = [
    ...new Set(borderStates.map((s) => getRegionName(s.regionId))),
  ].join(" e ")
  const stateLabel = borderStates
    .map((s) => `${s.name} (${s.uf})`)
    .join(" e ")
  const munis = useMemo(
    () => (catalog ? municipalityOptionsFromCatalog(catalog) : []),
    [catalog],
  )

  const potentialScore = liveRoundScore(scoreForHint(hintLevel), elapsed)
  const penalty = timePenalty(elapsed)
  const inDecay = elapsed >= TIMER_GRACE_SECONDS

  const beginRound = useCallback((cat: BordersCatalog, excludeId?: string) => {
    const next = pickRandomBorder(cat, excludeId)
    const all = municipalityOptionsFromCatalog(cat)
    setBorder(next)
    setMcOptions(buildMultipleChoiceOptions(next, all, 3))
    setHintLevel(0)
    setStatus("playing")
    setRoundScore(0)
    setGuessA("")
    setGuessB("")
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
        const [borders, geoRes] = await Promise.all([
          loadBordersCatalog("br"),
          fetch("/geo/br.json", { cache: "force-cache" }),
        ])
        if (!geoRes.ok) throw new Error(`Geo Brasil: ${geoRes.status}`)
        const geoData = (await geoRes.json()) as Geo
        if (!geoData.features?.length) throw new Error("Geo Brasil vazio")
        if (cancelled) return
        setCatalog(borders)
        setGeo(geoData)
        beginRound(borders)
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

  // Relógio da rodada
  useEffect(() => {
    if (phase !== "playing" || status !== "playing") return
    const id = window.setInterval(() => {
      if (roundStartedAt.current == null) return
      setElapsed((Date.now() - roundStartedAt.current) / 1000)
    }, 200)
    return () => window.clearInterval(id)
  }, [phase, status, border?.id])

  const finishMatch = useCallback(
    (finalScore: number, finalWon: number) => {
      saveRankingEntry({
        playerName,
        totalScore: finalScore,
        rounds: totalRounds,
        wonRounds: finalWon,
        mode: "fronteiras",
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

  const applyHintAdvance = useCallback((next: HintLevel, auto: boolean) => {
    setHintLevel(next)
    setElapsed(0)
    roundStartedAt.current = Date.now()
    if (next === 5) {
      setGuessA("")
      setGuessB("")
    }
    setFeedback(
      auto
        ? `Tempo esgotou o valor — dica liberada: ${HINT_LABELS[next]}`
        : null,
    )
  }, [])

  // Se o timer chegar no valor do próximo step, avança a dica sozinho
  useEffect(() => {
    if (phase !== "playing" || status !== "playing") return

    const current = liveRoundScore(scoreForHint(hintLevel), elapsed)
    const next = nextHintLevel(hintLevel)

    if (next != null) {
      const threshold = scoreForHint(next)
      if (current <= threshold) {
        applyHintAdvance(next, true)
      }
      return
    }

    // Última dica: zerar = fim da rodada
    if (current <= 0) {
      setFeedback(
        border
          ? `Tempo esgotado. Resposta: ${border.a.name} ↔ ${border.b.name}`
          : "Tempo esgotado",
      )
      endRound("lost", 0)
    }
  }, [phase, status, hintLevel, elapsed, applyHintAdvance, endRound, border])

  const revealHint = () => {
    if (status !== "playing") return
    const next = nextHintLevel(hintLevel)
    if (next == null) {
      setFeedback(
        border
          ? `Resposta: ${border.a.name} ↔ ${border.b.name}`
          : "Fim das dicas",
      )
      endRound("lost", 0)
      return
    }
    applyHintAdvance(next, false)
  }

  const giveUp = () => {
    if (status !== "playing" || !border) return
    setFeedback(`Resposta: ${border.a.name} ↔ ${border.b.name}`)
    endRound("lost", 0)
  }

  const submitGuess = () => {
    if (status !== "playing" || !border) return
    if (!guessA.trim() || !guessB.trim()) {
      setFeedback("Escolha os dois municípios")
      return
    }
    const ok = checkGuess(border, guessA, guessB)
    if (ok) {
      const points = liveRoundScore(scoreForHint(hintLevel), elapsed)
      endRound("won", points)
      return
    }

    if (hintLevel >= 5) {
      setFeedback(`Errado. Resposta: ${border.a.name} ↔ ${border.b.name}`)
      endRound("lost", 0)
      return
    }

    setFeedback("Errado — tente de novo ou libere uma dica")
  }

  const goNext = () => {
    if (!catalog || !border) return
    const completed = roundIndex + 1
    if (completed >= totalRounds) {
      finishMatch(sessionScoreRef.current, wonRoundsRef.current)
      return
    }
    setRoundIndex(completed)
    beginRound(catalog, border.id)
  }

  const revealed = status === "won" || status === "lost"
  const isLastRound = roundIndex + 1 >= totalRounds

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm">Carregando fronteiras do Brasil…</p>
        </div>
      </div>
    )
  }

  if (error || !catalog || !geo) {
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

  if (!border) {
    return null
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
              Fronteiras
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

      <HintSteps currentLevel={hintLevel} status={status} />

      <div className="flex min-h-0 flex-none flex-col lg:flex-1 lg:flex-row">
        <div className="relative h-[38dvh] min-h-[260px] min-w-0 flex-none overflow-hidden bg-secondary/40 lg:h-full lg:min-h-0 lg:flex-1">
          <div className="absolute inset-0 box-border p-2 sm:p-4">
            <BorderMap
              key={border.id}
              geo={geo}
              border={border}
              hintLevel={hintLevel}
              revealed={revealed}
            />
          </div>

          <div className="pointer-events-none absolute bottom-2 left-2 z-20 max-w-[min(22rem,calc(100%-1rem))] space-y-1.5 sm:bottom-4 sm:left-4 sm:space-y-2">
            <div className="rounded-md border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
              <p className="font-medium text-foreground">{HINT_LABELS[hintLevel]}</p>
            </div>
            {hintLevel >= 1 && (
              <div className="flex items-center gap-4 rounded-md border border-border bg-card/90 px-3 py-2 text-xs backdrop-blur">
                <span className="flex items-center gap-1.5 text-foreground">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ background: "var(--map-muni-a)" }}
                  />
                  Município A
                </span>
                <span className="flex items-center gap-1.5 text-foreground">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ background: "var(--map-muni-b)" }}
                  />
                  Município B
                </span>
              </div>
            )}
          </div>
        </div>

        <aside className="flex w-full shrink-0 flex-col border-t border-border bg-card lg:h-full lg:w-[380px] lg:overflow-hidden lg:border-l lg:border-t-0">
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:gap-4 lg:overflow-y-auto lg:p-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Seu chute</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {hintLevel >= 5
                  ? "Escolha entre as 3 opções de cada lado. Só vale uma tentativa."
                  : "Digite os dois municípios da fronteira (ordem livre)."}
              </p>
            </div>

            {hintLevel >= 5 && mcOptions ? (
              <>
                <ChoicePicker
                  label="Município A"
                  accent="var(--map-muni-a)"
                  value={guessA}
                  onChange={setGuessA}
                  options={mcOptions.optionsA}
                  disabled={status !== "playing"}
                  excludeName={guessB}
                />
                <ChoicePicker
                  label="Município B"
                  accent="var(--map-muni-b)"
                  value={guessB}
                  onChange={setGuessB}
                  options={mcOptions.optionsB}
                  disabled={status !== "playing"}
                  excludeName={guessA}
                />
              </>
            ) : (
              <>
                <MuniPicker
                  label="Município A"
                  value={guessA}
                  onChange={setGuessA}
                  options={munis}
                  disabled={status !== "playing"}
                  excludeName={guessB}
                />
                <MuniPicker
                  label="Município B"
                  value={guessB}
                  onChange={setGuessB}
                  options={munis}
                  disabled={status !== "playing"}
                  excludeName={guessA}
                />
              </>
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
                <Button type="button" size="lg" className="h-11 w-full lg:h-9" onClick={submitGuess}>
                  Confirmar chute
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1 lg:h-8"
                    disabled={!canRevealMore(hintLevel)}
                    onClick={revealHint}
                  >
                    <Lightbulb className="h-4 w-4" />
                    Liberar dica
                  </Button>
                  <Button type="button" variant="ghost" className="h-11 lg:h-8" onClick={giveUp}>
                    Desistir
                  </Button>
                </div>
                {!canRevealMore(hintLevel) && (
                  <Button type="button" variant="destructive" className="h-11 w-full lg:h-8" onClick={revealHint}>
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
                <p className="text-xs text-muted-foreground">
                  {border.a.name} ↔ {border.b.name}
                </p>
                <Button type="button" size="lg" className="h-11 w-full lg:h-9" onClick={goNext}>
                  <RotateCcw className="h-4 w-4" />
                  {isLastRound ? "Ver resultado" : "Próxima fronteira"}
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
                <li>1000 — só o risco</li>
                <li>800 — + silhueta dos municípios</li>
                <li>700 — + região</li>
                <li>600 — + silhueta do estado</li>
                <li>500 — + nome do estado</li>
                <li>200 — + 3 opções para cada município</li>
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
        <Button type="button" size="lg" className="w-full" onClick={onMenu}>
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
    { label: "Mapa", value: "Risco da fronteira" },
  ]

  if (hintLevel >= 1) {
    items.push({ label: "Municípios", value: "Silhuetas dos dois municípios no mapa" })
  }
  if (hintLevel >= 2) {
    items.push({ label: "Região", value: regionName })
  }
  if (hintLevel >= 3) {
    items.push({ label: "Silhueta", value: "Contorno do estado no mapa" })
  }
  if (hintLevel >= 4) {
    items.push({ label: "Estado", value: stateLabel })
  }
  if (hintLevel >= 5) {
    items.push({ label: "Opções", value: "3 alternativas para cada município" })
  }

  return (
    <div className="rounded-lg border border-border bg-secondary/40 px-3 py-3">
      <p className="text-xs font-medium text-foreground">Dicas liberadas</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item.label} className="flex gap-2 text-xs">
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
      <span className="mt-1 text-[10px] text-muted-foreground sm:text-xs">{label}</span>
    </div>
  )
}

function ChoicePicker({
  label,
  accent,
  value,
  onChange,
  options,
  disabled,
  excludeName,
}: {
  label: string
  accent: string
  value: string
  onChange: (v: string) => void
  options: MuniOption[]
  disabled?: boolean
  excludeName?: string
}) {
  const exclude = excludeName ? normalizeMuniName(excludeName) : ""

  return (
    <div>
      <label className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm"
          style={{ background: accent }}
          aria-hidden
        />
        {label}
      </label>
      <div className="flex flex-col gap-1.5">
        {options.map((opt) => {
          const taken =
            Boolean(exclude) && normalizeMuniName(opt.name) === exclude
          const selected = value === opt.name
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled || taken}
              onClick={() => onChange(opt.name)}
              className={cn(
                "min-h-11 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                selected
                  ? "text-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
                (disabled || taken) && "opacity-40",
              )}
              style={
                selected
                  ? {
                      borderColor: accent,
                      backgroundColor: `color-mix(in oklab, ${accent} 18%, transparent)`,
                    }
                  : undefined
              }
            >
              {opt.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function MuniPicker({
  label,
  value,
  onChange,
  options,
  disabled,
  excludeName,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: MuniOption[]
  disabled?: boolean
  excludeName?: string
}) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)

  const results = useMemo(() => {
    const q = normalizeMuniName(query)
    if (q.length < 1) return []
    const exclude = excludeName ? normalizeMuniName(excludeName) : ""
    return options
      .filter((o) => {
        if (exclude && normalizeMuniName(o.name) === exclude) return false
        return normalizeMuniName(o.name).includes(q)
      })
      .slice(0, 8)
  }, [query, options, excludeName])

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

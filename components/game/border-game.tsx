"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { FeatureCollection, Geometry } from "geojson"
import { Lightbulb, RotateCcw, Search, X } from "lucide-react"
import { BorderMap } from "@/components/game/border-map"
import { HintSteps } from "@/components/game/hint-steps"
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
import type { Border, BordersCatalog, HintLevel, RoundStatus } from "@/lib/game/types"
import { BRAZIL_REGIONS, getStateByUf } from "@/lib/brazil-states"
import { cn } from "@/lib/utils"

type Geo = FeatureCollection<Geometry, { id: string; name: string }>

const UF = "RS"

export function BorderGame() {
  const [catalog, setCatalog] = useState<BordersCatalog | null>(null)
  const [geo, setGeo] = useState<Geo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [border, setBorder] = useState<Border | null>(null)
  const [hintLevel, setHintLevel] = useState<HintLevel>(0)
  const [status, setStatus] = useState<RoundStatus>("playing")
  const [roundScore, setRoundScore] = useState(0)
  const [sessionScore, setSessionScore] = useState(0)
  const [roundsPlayed, setRoundsPlayed] = useState(0)

  const [guessA, setGuessA] = useState("")
  const [guessB, setGuessB] = useState("")
  const [feedback, setFeedback] = useState<string | null>(null)
  const [mcOptions, setMcOptions] = useState<{
    optionsA: MuniOption[]
    optionsB: MuniOption[]
  } | null>(null)

  const state = getStateByUf(UF)!
  const regionName =
    BRAZIL_REGIONS.find((r) => r.id === state.regionId)?.name ?? state.regionId
  const munis = useMemo(
    () => (catalog ? municipalityOptionsFromCatalog(catalog) : []),
    [catalog],
  )

  const startRound = useCallback(
    (cat: BordersCatalog, excludeId?: string) => {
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
    },
    [],
  )

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const [borders, geoRes] = await Promise.all([
          loadBordersCatalog("rs"),
          fetch("/geo/rs.json", { cache: "force-cache" }),
        ])
        if (!geoRes.ok) throw new Error(`Geo RS: ${geoRes.status}`)
        const geoData = (await geoRes.json()) as Geo
        if (!geoData.features?.length) throw new Error("Geo RS vazio")
        if (cancelled) return
        setCatalog(borders)
        setGeo(geoData)
        startRound(borders)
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
  }, [startRound])

  const revealHint = () => {
    if (status !== "playing") return
    const next = nextHintLevel(hintLevel)
    if (next == null) {
      setStatus("lost")
      setRoundScore(0)
      setFeedback(
        border
          ? `Resposta: ${border.a.name} ↔ ${border.b.name}`
          : "Fim das dicas",
      )
      setRoundsPlayed((n) => n + 1)
      return
    }
    setHintLevel(next)
    if (next === 5) {
      // Força escolha entre as opções da dica
      setGuessA("")
      setGuessB("")
    }
    setFeedback(null)
  }

  const giveUp = () => {
    if (status !== "playing" || !border) return
    setStatus("lost")
    setRoundScore(0)
    setFeedback(`Resposta: ${border.a.name} ↔ ${border.b.name}`)
    setRoundsPlayed((n) => n + 1)
  }

  const submitGuess = () => {
    if (status !== "playing" || !border) return
    if (!guessA.trim() || !guessB.trim()) {
      setFeedback("Escolha os dois municípios")
      return
    }
    const ok = checkGuess(border, guessA, guessB)
    if (ok) {
      const points = scoreForHint(hintLevel)
      setStatus("won")
      setRoundScore(points)
      setSessionScore((s) => s + points)
      setFeedback(`Acertou! +${points} pontos`)
      setRoundsPlayed((n) => n + 1)
      return
    }

    // Múltipla escolha: uma tentativa só
    if (hintLevel >= 5) {
      setStatus("lost")
      setRoundScore(0)
      setFeedback(`Errado. Resposta: ${border.a.name} ↔ ${border.b.name}`)
      setRoundsPlayed((n) => n + 1)
      return
    }

    setFeedback("Errado — tente de novo ou libere uma dica")
  }

  const nextRound = () => {
    if (!catalog || !border) return
    startRound(catalog, border.id)
  }

  const potentialScore = scoreForHint(hintLevel)
  const revealed = status === "won" || status === "lost"

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm">Carregando fronteiras do RS…</p>
        </div>
      </div>
    )
  }

  if (error || !catalog || !geo || !border) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-2 bg-background px-6 text-center">
        <p className="text-sm text-muted-foreground">Não foi possível iniciar o jogo.</p>
        {error && <p className="font-mono text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="flex shrink-0 flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-base font-semibold leading-none text-foreground">
            Fronteiras
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Adivinhe os dois municípios · {catalog.borderCount} fronteiras no RS
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Stat value={`${sessionScore}`} label="pontos da sessão" />
          <Stat value={`${roundsPlayed}`} label="rodadas" />
          <Stat value={`${potentialScore}`} label="vale agora" />
        </div>
      </header>

      <HintSteps currentLevel={hintLevel} status={status} />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative h-full min-h-[42dvh] min-w-0 flex-1 overflow-hidden bg-secondary/40 lg:min-h-0">
          <div className="absolute inset-0 box-border p-4">
            <BorderMap
              key={border.id}
              geo={geo}
              border={border}
              hintLevel={hintLevel}
              revealed={revealed}
            />
          </div>

          <div className="pointer-events-none absolute bottom-4 left-4 z-20 max-w-[min(22rem,calc(100%-2rem))] rounded-md border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
            <p className="font-medium text-foreground">{HINT_LABELS[hintLevel]}</p>
            {hintLevel >= 1 && (
              <p className="mt-1">Região: {regionName}</p>
            )}
            {hintLevel >= 3 && (
              <p className="mt-0.5">Estado: {state.name} ({state.uf})</p>
            )}
          </div>
        </div>

        <aside className="flex max-h-[52dvh] w-full shrink-0 flex-col overflow-hidden border-t border-border bg-card lg:max-h-none lg:h-full lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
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
                  value={guessA}
                  onChange={setGuessA}
                  options={mcOptions.optionsA}
                  disabled={status !== "playing"}
                  excludeName={guessB}
                />
                <ChoicePicker
                  label="Município B"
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
                <Button type="button" size="lg" className="w-full" onClick={submitGuess}>
                  Confirmar chute
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    disabled={!canRevealMore(hintLevel)}
                    onClick={revealHint}
                  >
                    <Lightbulb className="h-4 w-4" />
                    Liberar dica
                  </Button>
                  <Button type="button" variant="ghost" onClick={giveUp}>
                    Desistir
                  </Button>
                </div>
                {!canRevealMore(hintLevel) && (
                  <Button type="button" variant="destructive" className="w-full" onClick={revealHint}>
                    Não sei — 0 pontos
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {status === "won" && (
                  <p className="text-sm text-muted-foreground">
                    Rodada: <span className="font-mono font-semibold text-foreground">+{roundScore}</span>
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {border.a.name} ↔ {border.b.name}
                </p>
                <Button type="button" size="lg" className="w-full" onClick={nextRound}>
                  <RotateCcw className="h-4 w-4" />
                  Próxima fronteira
                </Button>
              </div>
            )}

            <div className="mt-auto space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Pontuação</p>
              <ul className="space-y-1">
                <li>1000 — só o risco</li>
                <li>700 — + região</li>
                <li>400 — + silhueta do estado</li>
                <li>200 — + nome do estado</li>
                <li>100 — + silhueta dos municípios</li>
                <li>50 — + 3 opções para cada município</li>
                <li>0 — sem acerto</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-mono text-xl font-semibold leading-none text-foreground">
        {value}
      </span>
      <span className="mt-1 text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

function ChoicePicker({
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
  const exclude = excludeName ? normalizeMuniName(excludeName) : ""

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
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
                "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                selected
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
                (disabled || taken) && "opacity-40",
              )}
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
        <div className="flex h-9 items-center justify-between rounded-lg border border-border bg-secondary/40 px-3">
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
            className="pl-9"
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

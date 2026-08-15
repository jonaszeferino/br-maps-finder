import type { HintLevel } from "@/lib/game/types"

/** Pontuação do modo Municípios (0 = só a silhueta). */
export const MUNI_SCORE_BY_HINT: Record<HintLevel, number> = {
  0: 1000,
  1: 800,
  2: 700,
  3: 600,
  4: 500,
  5: 200,
}

export const MUNI_MAX_HINT_LEVEL: HintLevel = 5

export const MUNI_HINT_LABELS: Record<HintLevel, string> = {
  0: "Silhueta do município",
  1: "Região revelada",
  2: "Silhueta do estado",
  3: "Nome do estado",
  4: "5 opções",
  5: "2 opções descartadas",
}

export const MUNI_HINT_STEP_SHORT: Record<HintLevel, string> = {
  0: "Silhueta",
  1: "Região",
  2: "Estado",
  3: "Nome UF",
  4: "5 opções",
  5: "Descartadas",
}

export const MUNI_HINT_STEPS: HintLevel[] = [0, 1, 2, 3, 4, 5]

export function muniScoreForHint(level: HintLevel): number {
  return MUNI_SCORE_BY_HINT[level]
}

export function muniNextHintLevel(level: HintLevel): HintLevel | null {
  if (level >= MUNI_MAX_HINT_LEVEL) return null
  return (level + 1) as HintLevel
}

export function muniCanRevealMore(level: HintLevel): boolean {
  return level < MUNI_MAX_HINT_LEVEL
}

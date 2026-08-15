import type { HintLevel } from "@/lib/game/types"

/** Pontuação por nível de dica já liberada (0 = só o risco). */
export const SCORE_BY_HINT: Record<HintLevel, number> = {
  0: 1000,
  1: 800,
  2: 700,
  3: 600,
  4: 500,
  5: 200,
}

export const MAX_HINT_LEVEL: HintLevel = 5

export const HINT_LABELS: Record<HintLevel, string> = {
  0: "Só o risco da fronteira",
  1: "Silhueta dos municípios",
  2: "Região revelada",
  3: "Silhueta do estado",
  4: "Nome do estado",
  5: "3 opções para cada município",
}

/** Rótulos curtos para o stepper. */
export const HINT_STEP_SHORT: Record<HintLevel, string> = {
  0: "Risco",
  1: "Municípios",
  2: "Região",
  3: "Estado",
  4: "Nome UF",
  5: "Opções",
}

export const HINT_STEPS: HintLevel[] = [0, 1, 2, 3, 4, 5]

export function scoreForHint(level: HintLevel): number {
  return SCORE_BY_HINT[level]
}

export function nextHintLevel(level: HintLevel): HintLevel | null {
  if (level >= MAX_HINT_LEVEL) return null
  return (level + 1) as HintLevel
}

export function canRevealMore(level: HintLevel): boolean {
  return level < MAX_HINT_LEVEL
}

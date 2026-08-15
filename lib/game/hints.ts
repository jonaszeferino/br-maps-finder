import type { HintLevel } from "@/lib/game/types"

/** Pontuação por nível de dica já liberada (0 = só o risco). */
export const SCORE_BY_HINT: Record<HintLevel, number> = {
  0: 1000,
  1: 700,
  2: 400,
  3: 200,
  4: 100,
  5: 50,
}

export const MAX_HINT_LEVEL: HintLevel = 5

export const HINT_LABELS: Record<HintLevel, string> = {
  0: "Só o risco da fronteira",
  1: "Região revelada",
  2: "Silhueta do estado",
  3: "Nome do estado",
  4: "Silhueta dos municípios",
  5: "3 opções para cada município",
}

/** Rótulos curtos para o stepper. */
export const HINT_STEP_SHORT: Record<HintLevel, string> = {
  0: "Risco",
  1: "Região",
  2: "Estado",
  3: "Nome UF",
  4: "Municípios",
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

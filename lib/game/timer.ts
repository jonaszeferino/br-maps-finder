import { scoreForHint } from "@/lib/game/hints"
import type { HintLevel } from "@/lib/game/types"

/** Segundos sem perda de pontos após o início da rodada ou de cada nova dica. */
export const TIMER_GRACE_SECONDS = 5

/** Pontos perdidos por segundo após a graça, sobre a pontuação da dica atual. */
export const TIMER_DECAY_PER_SECOND = 10

export function timePenalty(elapsedSeconds: number): number {
  const over = Math.max(0, Math.floor(elapsedSeconds) - TIMER_GRACE_SECONDS)
  return over * TIMER_DECAY_PER_SECOND
}

/** Valor atual da rodada: pontuação da dica menos o tempo. */
export function liveRoundScore(
  hintLevel: HintLevel,
  elapsedSeconds: number,
): number {
  return Math.max(0, scoreForHint(hintLevel) - timePenalty(elapsedSeconds))
}

export function formatTimer(elapsedSeconds: number): string {
  const s = Math.max(0, Math.floor(elapsedSeconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, "0")}`
}

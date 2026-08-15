"use client"

import { Check } from "lucide-react"
import {
  HINT_LABELS,
  HINT_STEP_SHORT,
  HINT_STEPS,
  SCORE_BY_HINT,
} from "@/lib/game/hints"
import type { HintLevel } from "@/lib/game/types"
import { cn } from "@/lib/utils"

export type HintStepsConfig = {
  steps: HintLevel[]
  labels: Record<HintLevel, string>
  shortLabels: Record<HintLevel, string>
  scores: Record<HintLevel, number>
}

const DEFAULT_CONFIG: HintStepsConfig = {
  steps: HINT_STEPS,
  labels: HINT_LABELS,
  shortLabels: HINT_STEP_SHORT,
  scores: SCORE_BY_HINT,
}

type Props = {
  currentLevel: HintLevel
  status: "playing" | "won" | "lost"
  config?: HintStepsConfig
}

export function HintSteps({
  currentLevel,
  status,
  config = DEFAULT_CONFIG,
}: Props) {
  const { steps, labels, shortLabels, scores } = config
  const total = steps.length
  const position = steps.indexOf(currentLevel) + 1

  return (
    <nav
      aria-label="Progresso das dicas"
      className="w-full shrink-0 border-b border-border bg-card"
    >
      <div className="px-3 py-2.5 sm:hidden">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-medium text-foreground">
            <span className="font-mono text-xs text-muted-foreground">
              {position}/{total}
            </span>{" "}
            {labels[currentLevel]}
          </p>
          <span
            className={cn(
              "shrink-0 font-mono text-sm font-semibold tabular-nums",
              status === "lost" ? "text-muted-foreground" : "text-primary",
            )}
          >
            {scores[currentLevel]}
          </span>
        </div>

        <div className="mt-2 flex gap-1" aria-hidden>
          {steps.map((level) => (
            <span
              key={level}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors",
                status === "lost" && level <= currentLevel
                  ? "bg-muted-foreground/40"
                  : level < currentLevel
                    ? "bg-primary/50"
                    : level === currentLevel
                      ? "bg-primary"
                      : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      <ol className="mx-auto hidden max-w-4xl items-start justify-between px-4 py-3 sm:flex">
        {steps.map((level, index) => {
          const unlocked = level <= currentLevel
          const done = level < currentLevel || status === "won"
          const active = level === currentLevel && status === "playing"
          const locked = level > currentLevel
          const isLast = index === steps.length - 1

          return (
            <li key={level} className="relative flex flex-1 flex-col items-center">
              {!isLast && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-3 left-[calc(50%+0.85rem)] right-[calc(-50%+0.85rem)] h-0.5",
                    level < currentLevel || status === "won"
                      ? "bg-primary"
                      : "bg-border",
                  )}
                />
              )}

              <div
                className={cn(
                  "relative z-10 flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-semibold transition-colors",
                  done && "border-primary bg-primary text-primary-foreground",
                  active &&
                    "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20",
                  status === "lost" &&
                    unlocked &&
                    "border-muted-foreground/40 bg-secondary text-muted-foreground",
                  locked && "border-border bg-secondary text-muted-foreground",
                )}
                aria-current={active ? "step" : undefined}
              >
                {done && status !== "lost" ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                ) : (
                  index + 1
                )}
              </div>

              <span
                className={cn(
                  "mt-1.5 text-center text-xs font-medium leading-tight",
                  unlocked && status !== "lost"
                    ? "text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {shortLabels[level]}
              </span>
              <span
                className={cn(
                  "font-mono text-[10px] tabular-nums",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {scores[level]}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

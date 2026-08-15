"use client"

import { Check } from "lucide-react"
import {
  HINT_STEP_SHORT,
  HINT_STEPS,
  SCORE_BY_HINT,
} from "@/lib/game/hints"
import type { HintLevel } from "@/lib/game/types"
import { cn } from "@/lib/utils"

type Props = {
  currentLevel: HintLevel
  status: "playing" | "won" | "lost"
}

export function HintSteps({ currentLevel, status }: Props) {
  return (
    <nav
      aria-label="Progresso das dicas"
      className="w-full overflow-x-auto border-b border-border bg-card px-4 py-3"
    >
      <ol className="mx-auto flex min-w-[36rem] max-w-4xl items-start justify-between gap-1">
        {HINT_STEPS.map((level, index) => {
          const unlocked = level <= currentLevel
          const done = level < currentLevel || status === "won"
          const active = level === currentLevel && status === "playing"
          const locked = level > currentLevel
          const isLast = index === HINT_STEPS.length - 1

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
                {done && status === "won" ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                ) : done && status === "playing" ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                ) : (
                  index + 1
                )}
              </div>

              <span
                className={cn(
                  "mt-1.5 text-center text-[10px] font-medium leading-tight sm:text-xs",
                  unlocked && status !== "lost"
                    ? "text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {HINT_STEP_SHORT[level]}
              </span>
              <span
                className={cn(
                  "font-mono text-[10px] tabular-nums",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {SCORE_BY_HINT[level]}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export const ROUND_OPTIONS = [5, 10, 20, 30] as const
export type RoundCount = (typeof ROUND_OPTIONS)[number]

export type RankingEntry = {
  id: string
  playerName: string
  totalScore: number
  rounds: number
  average: number
  wonRounds: number
  createdAt: string
}

const STORAGE_KEY = "fronteiras-ranking-v1"
const MAX_ENTRIES = 50

export function loadRanking(): RankingEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as RankingEntry[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((e) => e && typeof e.totalScore === "number")
      .sort(compareRanking)
  } catch {
    return []
  }
}

export function saveRankingEntry(
  entry: Omit<RankingEntry, "id" | "createdAt" | "average"> & {
    average?: number
  },
): RankingEntry[] {
  const full: RankingEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    playerName: entry.playerName.trim() || "Anônimo",
    totalScore: entry.totalScore,
    rounds: entry.rounds,
    wonRounds: entry.wonRounds,
    average:
      entry.average ??
      (entry.rounds > 0 ? Math.round(entry.totalScore / entry.rounds) : 0),
    createdAt: new Date().toISOString(),
  }
  const next = [full, ...loadRanking()]
    .sort(compareRanking)
    .slice(0, MAX_ENTRIES)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore quota
  }
  return next
}

function compareRanking(a: RankingEntry, b: RankingEntry): number {
  if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
  if (b.average !== a.average) return b.average - a.average
  if (b.wonRounds !== a.wonRounds) return b.wonRounds - a.wonRounds
  return b.createdAt.localeCompare(a.createdAt)
}

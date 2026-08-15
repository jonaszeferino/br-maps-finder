import type { Border, BordersCatalog } from "@/lib/game/types"

export async function loadBordersCatalog(
  uf = "rs",
): Promise<BordersCatalog> {
  const res = await fetch(`/geo/borders-${uf.toLowerCase()}.json`, {
    cache: "force-cache",
  })
  if (!res.ok) {
    throw new Error(`Falha ao carregar fronteiras: ${res.status}`)
  }
  return (await res.json()) as BordersCatalog
}

export function pickRandomBorder(
  catalog: BordersCatalog,
  excludeId?: string,
): Border {
  const pool =
    excludeId && catalog.borders.length > 1
      ? catalog.borders.filter((b) => b.id !== excludeId)
      : catalog.borders
  if (pool.length === 0) {
    throw new Error("Catálogo de fronteiras vazio")
  }
  const idx = Math.floor(Math.random() * pool.length)
  return pool[idx]!
}

export function getBorderById(
  catalog: BordersCatalog,
  id: string,
): Border | undefined {
  return catalog.borders.find((b) => b.id === id)
}

/** Normaliza nome para comparação (sem acento, lower, trim). */
export function normalizeMuniName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
}

export function checkGuess(
  border: Border,
  guessA: string,
  guessB: string,
): boolean {
  const targets = new Set([
    normalizeMuniName(border.a.name),
    normalizeMuniName(border.b.name),
  ])
  const g1 = normalizeMuniName(guessA)
  const g2 = normalizeMuniName(guessB)
  if (!g1 || !g2 || g1 === g2) return false
  return targets.has(g1) && targets.has(g2)
}

export type MuniOption = { id: string; name: string }

export function municipalityOptionsFromCatalog(
  catalog: BordersCatalog,
): MuniOption[] {
  const map = new Map<string, string>()
  for (const b of catalog.borders) {
    map.set(b.a.id, b.a.name)
    map.set(b.b.id, b.b.name)
  }
  return [...map.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
  }
  return arr
}

/**
 * Monta 3 opções para A e 3 para B: a correta + 2 distratores,
 * embaralhadas. Distratores nunca repetem A/B nem cruzam entre as listas.
 */
export function buildMultipleChoiceOptions(
  border: Border,
  all: MuniOption[],
  count = 3,
): { optionsA: MuniOption[]; optionsB: MuniOption[] } {
  const exclude = new Set([border.a.id, border.b.id])
  const pool = shuffle(all.filter((m) => !exclude.has(m.id)))

  const need = Math.max(0, count - 1)
  const distractorsA = pool.slice(0, need)
  const used = new Set(distractorsA.map((d) => d.id))
  const distractorsB = pool.filter((m) => !used.has(m.id)).slice(0, need)

  const optionsA = shuffle([
    { id: border.a.id, name: border.a.name },
    ...distractorsA,
  ])
  const optionsB = shuffle([
    { id: border.b.id, name: border.b.name },
    ...distractorsB,
  ])

  return { optionsA, optionsB }
}

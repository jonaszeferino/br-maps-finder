import type { FeatureCollection, Geometry } from "geojson"
import type { BorderMunicipality } from "@/lib/game/types"
import {
  normalizeMuniName,
  type MuniOption,
} from "@/lib/game/borders"

export type GeoMunicipalities = FeatureCollection<
  Geometry,
  { id: string; name: string }
>

export function municipalitiesFromGeo(geo: GeoMunicipalities): MuniOption[] {
  return geo.features
    .map((f) => ({
      id: String(f.properties?.id ?? ""),
      name: String(f.properties?.name ?? ""),
    }))
    .filter((m) => m.id && m.name)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
}

export function pickRandomMunicipality(
  all: MuniOption[],
  excludeId?: string,
): BorderMunicipality {
  const pool =
    excludeId && all.length > 1 ? all.filter((m) => m.id !== excludeId) : all
  if (pool.length === 0) throw new Error("Lista de municípios vazia")
  const idx = Math.floor(Math.random() * pool.length)
  return pool[idx]!
}

export function checkMuniGuess(
  target: BorderMunicipality,
  guess: string,
): boolean {
  const g = normalizeMuniName(guess)
  if (!g) return false
  return g === normalizeMuniName(target.name)
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
  }
  return arr
}

/** 5 opções: correta + 4 distratores. */
export function buildFiveOptions(
  target: BorderMunicipality,
  all: MuniOption[],
): MuniOption[] {
  const pool = shuffle(all.filter((m) => m.id !== target.id))
  return shuffle([{ id: target.id, name: target.name }, ...pool.slice(0, 4)])
}

/**
 * Escolhe 2 opções erradas para descartar, mantendo a correta
 * e 2 distratores ativos.
 */
export function pickDiscardedOptions(
  target: BorderMunicipality,
  five: MuniOption[],
): MuniOption[] {
  const wrong = shuffle(five.filter((m) => m.id !== target.id))
  return wrong.slice(0, 2)
}

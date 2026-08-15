#!/usr/bin/env node
/**
 * Detecta adjacências municipais via arestas compartilhadas
 * e gera public/geo/borders-{uf}.json.
 * Com "br", combina os 27 GeoJSONs e inclui fronteiras interestaduais.
 *
 * Uso: node scripts/build-borders.mjs rs|br
 */

import { readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const GEO_DIR = path.join(__dirname, "..", "public", "geo")

const PRECISION = 4
const uf = (process.argv[2] ?? "rs").toLowerCase()

const STATE_UFS = [
  "ac", "al", "am", "ap", "ba", "ce", "df", "es", "go",
  "ma", "mg", "ms", "mt", "pa", "pb", "pe", "pi", "pr",
  "rj", "rn", "ro", "rr", "rs", "sc", "se", "sp", "to",
]

function roundCoord(n) {
  return Number(n.toFixed(PRECISION))
}

function pointKey(lng, lat) {
  return `${roundCoord(lng)},${roundCoord(lat)}`
}

/** Segmento não direcionado (ordem canônica dos endpoints). */
function edgeKey(a, b) {
  const ka = pointKey(a[0], a[1])
  const kb = pointKey(b[0], b[1])
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
}

function* iterRings(geometry) {
  if (!geometry) return
  if (geometry.type === "Polygon") {
    for (const ring of geometry.coordinates) yield ring
  } else if (geometry.type === "MultiPolygon") {
    for (const poly of geometry.coordinates) {
      for (const ring of poly) yield ring
    }
  }
}

function collectEdges(geometry) {
  /** @type {Map<string, [number, number][]>} */
  const edges = new Map()
  for (const ring of iterRings(geometry)) {
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i]
      const b = ring[i + 1]
      if (a[0] === b[0] && a[1] === b[1]) continue
      const key = edgeKey(a, b)
      if (!edges.has(key)) {
        edges.set(key, [
          [roundCoord(a[0]), roundCoord(a[1])],
          [roundCoord(b[0]), roundCoord(b[1])],
        ])
      }
    }
  }
  return edges
}

function shortIbge(id) {
  // IBGE município: 7 dígitos; usamos os 6 primeiros no id da fronteira
  return String(id).slice(0, 6)
}

async function main() {
  const targetUfs = uf === "br" ? STATE_UFS : [uf]
  const features = []

  for (const stateUf of targetUfs) {
    const geoPath = path.join(GEO_DIR, `${stateUf}.json`)
    const raw = await readFile(geoPath, "utf8")
    const geo = JSON.parse(raw)
    for (const feature of geo.features) {
      features.push({
        ...feature,
        properties: {
          ...feature.properties,
          uf: stateUf.toUpperCase(),
        },
      })
    }
  }

  if (uf === "br") {
    const brazilGeo = {
      type: "FeatureCollection",
      features,
    }
    await writeFile(
      path.join(GEO_DIR, "br.json"),
      JSON.stringify(brazilGeo),
      "utf8",
    )
  }

  /** @type {Map<string, { id: string, name: string, uf: string }>} */
  const edgeOwners = new Map()
  /** @type {Map<string, { a: {id:string,name:string,uf:string}, b: {id:string,name:string,uf:string}, shared: [number,number][][] }>} */
  const pairs = new Map()

  for (const feature of features) {
    const id = String(feature.properties?.id ?? "")
    const name = String(feature.properties?.name ?? id)
    const stateUf = String(feature.properties?.uf ?? "").toUpperCase()
    if (!id) continue
    const owner = { id, name, uf: stateUf }
    const edges = collectEdges(feature.geometry)

    for (const [key, coords] of edges) {
      const other = edgeOwners.get(key)
      if (!other) {
        edgeOwners.set(key, owner)
        continue
      }
      if (other.id === owner.id) continue

      const [left, right] =
        other.id < owner.id ? [other, owner] : [owner, other]
      const pairKey = `${left.id}|${right.id}`
      let entry = pairs.get(pairKey)
      if (!entry) {
        entry = { a: left, b: right, shared: [] }
        pairs.set(pairKey, entry)
      }
      entry.shared.push(coords)
    }
  }

  const borders = [...pairs.values()]
    .map(({ a, b, shared }) => {
      // Ordena pontos do sharedEdge ao longo da fronteira (cadeia aproximada)
      const sharedEdge = chainSharedEdges(shared)
      return {
        id: `${uf}-${shortIbge(a.id)}-${shortIbge(b.id)}`,
        a: { id: a.id, name: a.name, uf: a.uf },
        b: { id: b.id, name: b.name, uf: b.uf },
        sharedEdge,
      }
    })
    .sort((x, y) => x.id.localeCompare(y.id))

  const out = {
    uf: uf.toUpperCase(),
    generatedAt: new Date().toISOString(),
    borderCount: borders.length,
    borders,
  }

  const outPath = path.join(GEO_DIR, `borders-${uf}.json`)
  await writeFile(outPath, JSON.stringify(out), "utf8")
  if (uf === "br") {
    await writeFile(
      path.join(GEO_DIR, "game-manifest.json"),
      JSON.stringify({
        generatedAt: out.generatedAt,
        municipalityCount: features.length,
        borderCount: borders.length,
      }),
      "utf8",
    )
  }
  console.log(
    `OK ${uf.toUpperCase()}: ${features.length} municípios, ${borders.length} fronteiras → ${outPath}`,
  )
}

/**
 * Une segmentos compartilhados numa polyline aproximada.
 * @param {[number, number][][]} segments
 * @returns {[number, number][]}
 */
function chainSharedEdges(segments) {
  if (segments.length === 0) return []
  if (segments.length === 1) return [...segments[0]]

  /** @type {Map<string, [number, number][]>} */
  const adj = new Map()
  const pk = (p) => `${p[0]},${p[1]}`

  for (const [a, b] of segments) {
    if (!adj.has(pk(a))) adj.set(pk(a), [])
    if (!adj.has(pk(b))) adj.set(pk(b), [])
    adj.get(pk(a)).push(b)
    adj.get(pk(b)).push(a)
  }

  // Começa num endpoint (grau 1) ou em qualquer vértice
  let startKey = [...adj.keys()][0]
  for (const [k, neigh] of adj) {
    if (neigh.length === 1) {
      startKey = k
      break
    }
  }

  const [sx, sy] = startKey.split(",").map(Number)
  const path = [[sx, sy]]
  const visited = new Set()
  let current = startKey
  let prev = null

  while (true) {
    const neigh = adj.get(current) ?? []
    let next = null
    for (const n of neigh) {
      const nk = pk(n)
      const edge = current < nk ? `${current}|${nk}` : `${nk}|${current}`
      if (visited.has(edge)) continue
      if (prev && nk === prev) continue
      next = n
      visited.add(edge)
      break
    }
    if (!next) break
    path.push(next)
    prev = current
    current = pk(next)
    if (path.length > segments.length + 2) break
  }

  // Fallback: lista plana se a cadeia falhar
  if (path.length < 2) {
    const flat = []
    for (const seg of segments) {
      flat.push(seg[0], seg[1])
    }
    return flat
  }
  return path
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

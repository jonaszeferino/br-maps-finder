#!/usr/bin/env node
/**
 * Baixa malhas municipais do IBGE e gera public/geo/{uf}.json
 * no mesmo formato do app: { id, name, description }.
 *
 * Corrige o sentido dos anéis (IBGE vem CCW; d3-geo/SVG do app
 * precisam de exterior CW para o d3-geo encaixar corretamente).
 *
 * Uso: node scripts/fetch-brazil-geo.mjs
 */

import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.join(__dirname, "..", "public", "geo")

const STATES = [
  { uf: "AC", code: "12" },
  { uf: "AP", code: "16" },
  { uf: "AM", code: "13" },
  { uf: "PA", code: "15" },
  { uf: "RO", code: "11" },
  { uf: "RR", code: "14" },
  { uf: "TO", code: "17" },
  { uf: "AL", code: "27" },
  { uf: "BA", code: "29" },
  { uf: "CE", code: "23" },
  { uf: "MA", code: "21" },
  { uf: "PB", code: "25" },
  { uf: "PE", code: "26" },
  { uf: "PI", code: "22" },
  { uf: "RN", code: "24" },
  { uf: "SE", code: "28" },
  { uf: "DF", code: "53" },
  { uf: "GO", code: "52" },
  { uf: "MT", code: "51" },
  { uf: "MS", code: "50" },
  { uf: "ES", code: "32" },
  { uf: "MG", code: "31" },
  { uf: "RJ", code: "33" },
  { uf: "SP", code: "35" },
  { uf: "PR", code: "41" },
  { uf: "RS", code: "43" },
  { uf: "SC", code: "42" },
]

function ringArea(ring) {
  let sum = 0
  for (let i = 0; i < ring.length - 1; i++) {
    sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
  }
  return sum / 2
}

/** Exterior CW (área shoelace < 0), buracos CCW — compatível com d3-geo. */
function fixPolygonRings(rings) {
  return rings.map((ring, idx) => {
    const area = ringArea(ring)
    const isCW = area < 0
    if (idx === 0) return isCW ? ring : ring.slice().reverse()
    return isCW ? ring.slice().reverse() : ring
  })
}

function fixGeometry(geometry) {
  if (!geometry) return geometry
  if (geometry.type === "Polygon") {
    return { ...geometry, coordinates: fixPolygonRings(geometry.coordinates) }
  }
  if (geometry.type === "MultiPolygon") {
    return {
      ...geometry,
      coordinates: geometry.coordinates.map((poly) => fixPolygonRings(poly)),
    }
  }
  return geometry
}

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res.json()
}

async function buildState(uf, code) {
  const [malha, locais] = await Promise.all([
    fetchJson(
      `https://servicodados.ibge.gov.br/api/v3/malhas/estados/${code}?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=municipio`,
    ),
    fetchJson(
      `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${code}/municipios`,
    ),
  ])

  const names = new Map(locais.map((m) => [String(m.id), String(m.nome)]))

  const features = []
  for (const f of malha.features ?? []) {
    const id = String(f.properties?.codarea ?? "")
    if (!id) continue
    const name = names.get(id) ?? id
    features.push({
      type: "Feature",
      properties: { id, name, description: name },
      geometry: fixGeometry(f.geometry),
    })
  }

  features.sort((a, b) =>
    a.properties.name.localeCompare(b.properties.name, "pt-BR"),
  )

  const collection = { type: "FeatureCollection", features }
  const outPath = path.join(OUT_DIR, `${uf.toLowerCase()}.json`)
  const json = JSON.stringify(collection)
  await writeFile(outPath, json)
  return { uf, count: features.length, bytes: Buffer.byteLength(json) }
}

await mkdir(OUT_DIR, { recursive: true })

const summary = []
for (const s of STATES) {
  // Mantém o RS detalhado já versionado em public/geo/rs.json
  if (s.uf === "RS") {
    console.log("Pulando RS (usando public/geo/rs.json detalhado existente)")
    summary.push({ uf: "RS", count: 496, bytes: 0 })
    continue
  }

  process.stdout.write(`Baixando ${s.uf}... `)
  try {
    const info = await buildState(s.uf, s.code)
    summary.push(info)
    console.log(`${info.count} municípios (${(info.bytes / 1024).toFixed(0)} KB)`)
  } catch (err) {
    console.log("ERRO")
    console.error(err)
    process.exitCode = 1
  }
}

await writeFile(
  path.join(OUT_DIR, "manifest.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      states: summary.map(({ uf, count }) => ({ uf, municipalityCount: count })),
    },
    null,
    2,
  ),
)

console.log("\nConcluído:", summary.length, "estados em public/geo/")

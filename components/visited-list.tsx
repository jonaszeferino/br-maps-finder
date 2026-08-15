"use client"

import { useMemo, useState } from "react"
import { Landmark, Search, Star, Camera, CalendarDays } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { Visit, VisitPhoto, VisitPlace, VisitTrip } from "@/lib/db/schema"
import type { MuniFeature } from "@/components/rs-map"

type Props = {
  visits: Visit[]
  trips: VisitTrip[]
  places: VisitPlace[]
  photos: VisitPhoto[]
  selectedId: string | null
  onSelect: (muni: MuniFeature) => void
  stateName?: string
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—"
  const [y, m, d] = value.split("-")
  if (!y || !m || !d) return value
  return `${d}/${m}/${y}`
}

export function VisitedList({
  visits,
  trips,
  places,
  photos,
  selectedId,
  onSelect,
  stateName = "este estado",
}: Props) {
  const [query, setQuery] = useState("")

  const tripsByMuni = useMemo(() => {
    const m = new Map<string, VisitTrip[]>()
    for (const t of trips) {
      const arr = m.get(t.muniId) ?? []
      arr.push(t)
      m.set(t.muniId, arr)
    }
    return m
  }, [trips])

  const placesByMuni = useMemo(() => {
    const m = new Map<string, VisitPlace[]>()
    for (const p of places) {
      const arr = m.get(p.muniId) ?? []
      arr.push(p)
      m.set(p.muniId, arr)
    }
    return m
  }, [places])

  const photosByMuni = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of photos) m.set(p.muniId, (m.get(p.muniId) ?? 0) + 1)
    return m
  }, [photos])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = !q
      ? visits
      : visits.filter((v) => v.muniName.toLowerCase().includes(q))
    return [...list].sort((a, b) => {
      const da = a.visitedAt ?? ""
      const db = b.visitedAt ?? ""
      if (da !== db) return db.localeCompare(da)
      return a.muniName.localeCompare(b.muniName)
    })
  }, [visits, query])

  if (visits.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
          <Landmark className="h-5 w-5 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium text-foreground">Nenhum município visitado</p>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            Marque municípios no mapa de {stateName} para vê-los aqui com locais, notas e fotos.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-4 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar visitados..."
            className="bg-background pl-9"
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {filtered.length} município{filtered.length === 1 ? "" : "s"}
        </p>
      </div>

      <ul className="flex-1 space-y-2 overflow-y-auto p-3">
        {filtered.map((visit) => {
          const muniTrips = tripsByMuni.get(visit.muniId) ?? []
          const muniPlaces = placesByMuni.get(visit.muniId) ?? []
          const photoCount = photosByMuni.get(visit.muniId) ?? 0
          const selected = selectedId === visit.muniId

          return (
            <li key={visit.muniId}>
              <button
                type="button"
                onClick={() => onSelect({ id: visit.muniId, name: visit.muniName })}
                className={cn(
                  "w-full rounded-lg border px-3.5 py-3 text-left transition-colors",
                  selected
                    ? "border-accent bg-accent/10"
                    : "border-border bg-card hover:bg-secondary/60",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{visit.muniName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Última visita {formatDate(visit.visitedAt)}
                    </p>
                  </div>
                  {visit.rating != null && visit.rating > 0 && (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-foreground">
                      <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                      {visit.rating}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" />
                    {muniTrips.length} visita{muniTrips.length === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Landmark className="h-3 w-3" />
                    {muniPlaces.length} local{muniPlaces.length === 1 ? "" : "is"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Camera className="h-3 w-3" />
                    {photoCount} foto{photoCount === 1 ? "" : "s"}
                  </span>
                </div>

                {muniPlaces.length > 0 && (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                    {muniPlaces.map((p) => p.name).join(" · ")}
                  </p>
                )}

                {!muniPlaces.length && visit.notes && (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground text-pretty">
                    {visit.notes}
                  </p>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

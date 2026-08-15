"use client"

import { useEffect, useMemo, useState } from "react"
import type { FeatureCollection, Geometry } from "geojson"
import { Search, MapPin, X, Map as MapIcon, List } from "lucide-react"
import { RSMap, type MuniFeature } from "@/components/rs-map"
import { DetailPanel } from "@/components/detail-panel"
import { VisitedList } from "@/components/visited-list"
import { StatePicker } from "@/components/state-picker"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { Visit, VisitPhoto, VisitPlace, VisitTrip } from "@/lib/db/schema"
import {
  DEFAULT_STATE_UF,
  getStateByUf,
  muniBelongsToState,
} from "@/lib/brazil-states"
import {
  markVisited,
  addTrip,
  deleteTrip,
  addPlace,
  deletePlace,
  deleteVisit,
  addPhoto,
  deletePhoto,
} from "@/app/actions/visits"

type Geo = FeatureCollection<Geometry, { id: string; name: string }>
type MainView = "map" | "visited"

export function MapExplorer({
  initialVisits,
  initialPhotos,
  initialTrips,
  initialPlaces,
}: {
  initialVisits: Visit[]
  initialPhotos: VisitPhoto[]
  initialTrips: VisitTrip[]
  initialPlaces: VisitPlace[]
}) {
  const [selectedUf, setSelectedUf] = useState(DEFAULT_STATE_UF)
  const [geo, setGeo] = useState<Geo | null>(null)
  const [geoLoading, setGeoLoading] = useState(true)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [selected, setSelected] = useState<MuniFeature | null>(null)
  const [visits, setVisits] = useState<Visit[]>(initialVisits)
  const [photos, setPhotos] = useState<VisitPhoto[]>(initialPhotos)
  const [trips, setTrips] = useState<VisitTrip[]>(initialTrips)
  const [places, setPlaces] = useState<VisitPlace[]>(initialPlaces)
  const [query, setQuery] = useState("")
  const [mainView, setMainView] = useState<MainView>("map")

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("selectedUf")
      if (saved && getStateByUf(saved)) {
        setSelectedUf(saved.toUpperCase())
      }
    } catch {
      // ignore
    }
  }, [])

  const handleSelectUf = (uf: string) => {
    const next = uf.toUpperCase()
    setSelectedUf(next)
    try {
      window.localStorage.setItem("selectedUf", next)
    } catch {
      // ignore
    }
  }

  const state = getStateByUf(selectedUf) ?? getStateByUf(DEFAULT_STATE_UF)!

  useEffect(() => {
    let cancelled = false
    setGeoLoading(true)
    setGeo(null)
    setGeoError(null)
    setSelected(null)
    setQuery("")

    const load = async () => {
      const uf = selectedUf.toLowerCase()
      // Estático primeiro (mais confiável p/ arquivos grandes como o RS)
      const urls = [`/geo/${uf}.json`, `/api/geo/${uf}`]
      let lastError: unknown = null

      for (const url of urls) {
        try {
          const res = await fetch(url, { cache: "no-store" })
          if (!res.ok) throw new Error(`${url} → ${res.status}`)
          const data = (await res.json()) as Geo
          if (!data?.features?.length) throw new Error(`${url} sem features`)
          if (!cancelled) {
            setGeo(data)
            setGeoLoading(false)
            setGeoError(null)
          }
          return
        } catch (err) {
          lastError = err
        }
      }

      console.error("Falha ao carregar mapa", selectedUf, lastError)
      if (!cancelled) {
        setGeo(null)
        setGeoLoading(false)
        setGeoError(
          lastError instanceof Error
            ? lastError.message
            : `Não foi possível carregar o mapa de ${selectedUf}`,
        )
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [selectedUf])

  const stateVisits = useMemo(
    () => visits.filter((v) => muniBelongsToState(v.muniId, state.ibgeCode)),
    [visits, state.ibgeCode],
  )
  const statePhotos = useMemo(
    () => photos.filter((p) => muniBelongsToState(p.muniId, state.ibgeCode)),
    [photos, state.ibgeCode],
  )
  const stateTrips = useMemo(
    () => trips.filter((t) => muniBelongsToState(t.muniId, state.ibgeCode)),
    [trips, state.ibgeCode],
  )
  const statePlaces = useMemo(
    () => places.filter((p) => muniBelongsToState(p.muniId, state.ibgeCode)),
    [places, state.ibgeCode],
  )

  const totalMunicipios = geo?.features.length ?? state.municipalityCount

  const visitsById = useMemo(() => {
    const m = new Map<string, Visit>()
    for (const v of stateVisits) m.set(v.muniId, v)
    return m
  }, [stateVisits])

  const visitedIds = useMemo(
    () => new Set(stateVisits.map((v) => v.muniId)),
    [stateVisits],
  )

  const photosById = useMemo(() => {
    const m = new Map<string, VisitPhoto[]>()
    for (const p of statePhotos) {
      const arr = m.get(p.muniId) ?? []
      arr.push(p)
      m.set(p.muniId, arr)
    }
    return m
  }, [statePhotos])

  const tripsById = useMemo(() => {
    const m = new Map<string, VisitTrip[]>()
    for (const t of stateTrips) {
      const arr = m.get(t.muniId) ?? []
      arr.push(t)
      m.set(t.muniId, arr)
    }
    for (const [id, arr] of m) {
      arr.sort((a, b) => {
        const da = a.visitedAt ?? ""
        const db = b.visitedAt ?? ""
        if (da !== db) return db.localeCompare(da)
        return +new Date(b.createdAt) - +new Date(a.createdAt)
      })
      m.set(id, arr)
    }
    return m
  }, [stateTrips])

  const placesById = useMemo(() => {
    const m = new Map<string, VisitPlace[]>()
    for (const p of statePlaces) {
      const arr = m.get(p.muniId) ?? []
      arr.push(p)
      m.set(p.muniId, arr)
    }
    return m
  }, [statePlaces])

  const searchResults = useMemo(() => {
    if (!geo || query.trim().length < 2) return []
    const q = query.trim().toLowerCase()
    return geo.features
      .filter((f) => f.properties.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((f) => ({ id: String(f.properties.id), name: f.properties.name }))
  }, [geo, query])

  const avgRating = useMemo(() => {
    const rated = stateVisits.filter((v) => v.rating && v.rating > 0)
    if (rated.length === 0) return null
    return (
      rated.reduce((s, v) => s + (v.rating ?? 0), 0) / rated.length
    ).toFixed(1)
  }, [stateVisits])

  const pct = Math.round((stateVisits.length / Math.max(totalMunicipios, 1)) * 100)

  const upsertVisitLocal = (row: Visit) => {
    setVisits((prev) => {
      const others = prev.filter((v) => v.muniId !== row.muniId)
      return [...others, row].sort((a, b) => a.muniName.localeCompare(b.muniName))
    })
  }

  const handleMarkVisited: React.ComponentProps<typeof DetailPanel>["onMarkVisited"] = async (
    input,
  ) => {
    const { visit, trip } = await markVisited(input)
    upsertVisitLocal(visit)
    setTrips((prev) => {
      if (prev.some((t) => t.id === trip.id)) return prev
      return [trip, ...prev]
    })
  }

  const handleAddTrip: React.ComponentProps<typeof DetailPanel>["onAddTrip"] = async (input) => {
    const { visit, trip } = await addTrip(input)
    upsertVisitLocal(visit)
    setTrips((prev) => [trip, ...prev])
  }

  const handleDeleteTrip = async (id: number) => {
    const trip = trips.find((t) => t.id === id)
    await deleteTrip(id)
    setTrips((prev) => prev.filter((t) => t.id !== id))
    if (!trip) return

    const remaining = trips.filter((t) => t.id !== id && t.muniId === trip.muniId)
    if (remaining.length === 0) {
      setVisits((prev) => prev.filter((v) => v.muniId !== trip.muniId))
      setPlaces((prev) => prev.filter((p) => p.muniId !== trip.muniId))
      setPhotos((prev) => prev.filter((p) => p.muniId !== trip.muniId))
      return
    }

    const latest = [...remaining].sort((a, b) => {
      const da = a.visitedAt ?? ""
      const db = b.visitedAt ?? ""
      if (da !== db) return db.localeCompare(da)
      return +new Date(b.createdAt) - +new Date(a.createdAt)
    })[0]

    setVisits((prev) =>
      prev.map((v) =>
        v.muniId === trip.muniId
          ? {
              ...v,
              notes: latest.notes,
              visitedAt: latest.visitedAt,
              rating: latest.rating,
            }
          : v,
      ),
    )
  }

  const handleAddPlace: React.ComponentProps<typeof DetailPanel>["onAddPlace"] = async (input) => {
    const row = await addPlace(input)
    setPlaces((prev) => [...prev, row].sort((a, b) => a.name.localeCompare(b.name)))
  }

  const handleDeletePlace = async (id: number) => {
    await deletePlace(id)
    setPlaces((prev) => prev.filter((p) => p.id !== id))
  }

  const handleDelete = async (muniId: string) => {
    await deleteVisit(muniId)
    setVisits((prev) => prev.filter((v) => v.muniId !== muniId))
    setTrips((prev) => prev.filter((t) => t.muniId !== muniId))
    setPlaces((prev) => prev.filter((p) => p.muniId !== muniId))
    setPhotos((prev) => prev.filter((p) => p.muniId !== muniId))
  }

  const handleAddPhoto = async (formData: FormData) => {
    const row = await addPhoto(formData)
    setPhotos((prev) => [...prev, row])
  }

  const handleDeletePhoto = async (id: number) => {
    await deletePhoto(id)
    setPhotos((prev) => prev.filter((p) => p.id !== id))
  }

  const selectMuni = (muni: MuniFeature) => {
    setSelected(muni)
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="flex shrink-0 flex-col gap-4 border-b border-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-none text-foreground">
              Meu Mapa do Brasil
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Municípios visitados em {state.name}
            </p>
          </div>

          <StatePicker selectedUf={selectedUf} onSelect={handleSelectUf} />

          <div className="flex rounded-lg border border-border bg-secondary/50 p-0.5">
            <button
              type="button"
              onClick={() => setMainView("map")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                mainView === "map"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Mapa
            </button>
            <button
              type="button"
              onClick={() => setMainView("visited")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                mainView === "visited"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="h-3.5 w-3.5" />
              Visitados
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Stat
            value={`${stateVisits.length}`}
            label={`de ${totalMunicipios} visitados`}
          />
          <Stat value={`${pct}%`} label="do estado" />
          <Stat value={`${statePlaces.length}`} label="locais" />
          <Stat value={`${statePhotos.length}`} label="fotos" />
          {avgRating && <Stat value={avgRating} label="nota média" />}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative h-full min-h-[42dvh] min-w-0 flex-1 overflow-hidden bg-secondary/40 lg:min-h-0">
          {mainView === "map" ? (
            <>
              <div className="absolute left-4 top-4 z-20 w-[min(16rem,calc(100%-2rem))]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Buscar em ${state.uf}...`}
                    className="bg-card pl-9 shadow-sm"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Limpar busca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {searchResults.length > 0 && (
                  <ul className="mt-1 overflow-hidden rounded-md border border-border bg-popover shadow-md">
                    {searchResults.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(r)
                            setQuery("")
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-secondary"
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              visitedIds.has(r.id) ? "bg-primary" : "bg-muted-foreground/40",
                            )}
                          />
                          <span className="truncate">{r.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="absolute inset-0 box-border p-4 pt-16 pb-14">
                {geoLoading ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
                    <p className="text-sm">Carregando {state.name}...</p>
                  </div>
                ) : geo ? (
                  <div className="h-full w-full">
                    <RSMap
                      key={selectedUf}
                      geo={geo}
                      visitedIds={visitedIds}
                      selectedId={selected?.id ?? null}
                      onSelect={setSelected}
                    />
                  </div>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      Não foi possível carregar o mapa de {state.name}.
                    </p>
                    {geoError && (
                      <p className="max-w-md font-mono text-xs text-destructive">
                        {geoError}
                      </p>
                    )}
                  </div>
                )}              </div>

              <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex items-center gap-4 rounded-md border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "#2f9e9a" }} /> Visitado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "#d7dee7" }} /> Não visitado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "#e8a04a" }} /> Selecionado
                </span>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 overflow-hidden">
              <VisitedList
                visits={stateVisits}
                trips={stateTrips}
                places={statePlaces}
                photos={statePhotos}
                selectedId={selected?.id ?? null}
                onSelect={selectMuni}
                stateName={state.name}
              />
            </div>
          )}
        </div>

        <aside className="flex max-h-[48dvh] w-full shrink-0 flex-col overflow-hidden border-t border-border bg-card lg:max-h-none lg:h-full lg:w-[380px] lg:border-l lg:border-t-0">
          <DetailPanel
            selected={selected}
            visit={selected ? visitsById.get(selected.id) : undefined}
            trips={selected ? (tripsById.get(selected.id) ?? []) : []}
            places={selected ? (placesById.get(selected.id) ?? []) : []}
            photos={selected ? (photosById.get(selected.id) ?? []) : []}
            onMarkVisited={handleMarkVisited}
            onAddTrip={handleAddTrip}
            onDeleteTrip={handleDeleteTrip}
            onAddPlace={handleAddPlace}
            onDeletePlace={handleDeletePlace}
            onDelete={handleDelete}
            onAddPhoto={handleAddPhoto}
            onDeletePhoto={handleDeletePhoto}
          />
        </aside>
      </div>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-mono text-xl font-semibold leading-none text-foreground">
        {value}
      </span>
      <span className="mt-1 text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

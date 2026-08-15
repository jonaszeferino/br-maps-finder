"use client"

import { useEffect, useState, useTransition } from "react"
import {
  MapPin,
  Star,
  Trash2,
  Upload,
  X,
  Check,
  Loader2,
  Plus,
  Landmark,
  CalendarDays,
  RotateCcw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import type { Visit, VisitPhoto, VisitPlace, VisitTrip } from "@/lib/db/schema"
import type { MuniFeature } from "@/components/rs-map"

type TripForm = {
  notes: string | null
  visitedAt: string | null
  rating: number | null
}

type Props = {
  selected: MuniFeature | null
  visit: Visit | undefined
  trips: VisitTrip[]
  places: VisitPlace[]
  photos: VisitPhoto[]
  onMarkVisited: (input: {
    muniId: string
    muniName: string
    notes: string | null
    visitedAt: string | null
    rating: number | null
  }) => Promise<void>
  onAddTrip: (input: {
    muniId: string
    muniName: string
    notes: string | null
    visitedAt: string | null
    rating: number | null
  }) => Promise<void>
  onDeleteTrip: (id: number) => Promise<void>
  onAddPlace: (input: { muniId: string; name: string; notes?: string | null }) => Promise<void>
  onDeletePlace: (id: number) => Promise<void>
  onDelete: (muniId: string) => Promise<void>
  onAddPhoto?: (formData: FormData) => Promise<void>
  onDeletePhoto?: (id: number) => Promise<void>
}

function StarRating({
  rating,
  onChange,
}: {
  rating: number
  onChange: (n: number) => void
}) {
  const [hover, setHover] = useState(0)
  const active = hover || rating
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n === rating ? 0 : n)}
          className="rounded-sm p-0.5 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Star
            className={cn(
              "h-5 w-5 transition-colors",
              n <= active
                ? "fill-accent text-accent"
                : "fill-transparent text-muted-foreground/40",
            )}
          />
        </button>
      ))}
      {rating > 0 && (
        <span className="ml-1 text-sm text-muted-foreground">{rating}/5</span>
      )}
    </div>
  )
}

function formatDate(value: string | null | undefined) {
  if (!value) return null
  const [y, m, d] = value.split("-")
  if (!y || !m || !d) return value
  return `${d}/${m}/${y}`
}

export function DetailPanel({
  selected,
  visit,
  trips,
  places,
  onMarkVisited,
  onAddTrip,
  onDeleteTrip,
  onAddPlace,
  onDeletePlace,
  onDelete,
}: Props) {
  const [notes, setNotes] = useState("")
  const [visitedAt, setVisitedAt] = useState("")
  const [rating, setRating] = useState(0)
  const [showRevisit, setShowRevisit] = useState(false)
  const [placeName, setPlaceName] = useState("")
  const [placeNotes, setPlaceNotes] = useState("")
  const [isSaving, startSaving] = useTransition()
  const [isDeleting, startDeleting] = useTransition()
  const [isPlaceSaving, startPlaceSaving] = useTransition()

  useEffect(() => {
    setNotes(visit?.notes ?? "")
    setVisitedAt(visit?.visitedAt ?? "")
    setRating(visit?.rating ?? 0)
    setShowRevisit(false)
    setPlaceName("")
    setPlaceNotes("")
  }, [selected?.id, visit?.id])

  if (!selected) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
          <MapPin className="h-5 w-5 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium text-foreground">Nenhum município selecionado</p>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            Toque no mapa ou abra a lista de visitados para ver detalhes.
          </p>
        </div>
      </div>
    )
  }

  const submitTrip = (mode: "first" | "revisit") => {
    const payload: TripForm & { muniId: string; muniName: string } = {
      muniId: selected.id,
      muniName: selected.name,
      notes: notes.trim() || null,
      visitedAt: visitedAt || null,
      rating: rating || null,
    }
    startSaving(async () => {
      if (mode === "first") await onMarkVisited(payload)
      else {
        await onAddTrip(payload)
        setShowRevisit(false)
        setNotes("")
        setVisitedAt("")
        setRating(0)
      }
    })
  }

  const handleDelete = () => {
    startDeleting(async () => {
      await onDelete(selected.id)
    })
  }

  const handleAddPlace = () => {
    if (!placeName.trim()) return
    startPlaceSaving(async () => {
      await onAddPlace({
        muniId: selected.id,
        name: placeName,
        notes: placeNotes.trim() || null,
      })
      setPlaceName("")
      setPlaceNotes("")
    })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold leading-tight text-foreground text-balance">
              {selected.name}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
              IBGE {selected.id}
              {visit
                ? ` · ${trips.length} visita${trips.length === 1 ? "" : "s"} · ${places.length} local${places.length === 1 ? "" : "is"}`
                : " · não visitado"}
            </p>
          </div>
          <span
            className={cn(
              "mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
              visit ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground",
            )}
          >
            {visit ? "Visitado" : "Novo"}
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-7 overflow-y-auto px-5 py-5">
        {!visit && (
          <section className="space-y-4">
            <div className="space-y-2">
              <Label>Avaliação</Label>
              <StarRating rating={rating} onChange={setRating} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="visitedAt">Data da visita</Label>
              <Input
                id="visitedAt"
                type="date"
                value={visitedAt}
                onChange={(e) => setVisitedAt(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">O que vocês viram / fizeram</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Pontos turísticos, comidas, pessoas, histórias..."
                rows={4}
                className="resize-none"
              />
            </div>
          </section>
        )}

        {visit && (
          <>
            {/* Places */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-medium text-foreground">Locais</h3>
                </div>
                <span className="text-xs text-muted-foreground">{places.length}</span>
              </div>

              {places.length > 0 ? (
                <ul className="space-y-2">
                  {places.map((place) => (
                    <li
                      key={place.id}
                      className="group flex items-start justify-between gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {place.name}
                        </p>
                        {place.notes && (
                          <p className="mt-0.5 text-xs text-muted-foreground text-pretty">
                            {place.notes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover ${place.name}`}
                        onClick={() => onDeletePlace(place.id)}
                        className="mt-0.5 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Ainda sem locais. Adicione pontos sem alterar o histórico de visitas.
                </p>
              )}

              <div className="space-y-2 rounded-md border border-dashed border-border p-3">
                <Input
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  placeholder="Nome do local (ex.: Cascata do Caracol)"
                />
                <Input
                  value={placeNotes}
                  onChange={(e) => setPlaceNotes(e.target.value)}
                  placeholder="Nota opcional"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full bg-transparent"
                  disabled={isPlaceSaving || !placeName.trim()}
                  onClick={handleAddPlace}
                >
                  {isPlaceSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Adicionar local
                </Button>
              </div>
            </section>

            {/* Trips */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-medium text-foreground">Histórico de visitas</h3>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-transparent"
                  onClick={() => setShowRevisit((v) => !v)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Revisitar
                </Button>
              </div>

              {showRevisit && (
                <div className="space-y-3 rounded-md border border-border bg-secondary/30 p-3">
                  <div className="space-y-2">
                    <Label>Avaliação desta visita</Label>
                    <StarRating rating={rating} onChange={setRating} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="revisitAt">Data</Label>
                    <Input
                      id="revisitAt"
                      type="date"
                      value={visitedAt}
                      onChange={(e) => setVisitedAt(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="revisitNotes">Anotações</Label>
                    <Textarea
                      id="revisitNotes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="O que mudou nesta volta..."
                      rows={3}
                      className="resize-none"
                    />
                  </div>
                  <Button
                    type="button"
                    className="w-full"
                    disabled={isSaving}
                    onClick={() => submitTrip("revisit")}
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    Registrar revisita
                  </Button>
                </div>
              )}

              {trips.length > 0 ? (
                <ul className="space-y-2">
                  {trips.map((trip) => (
                    <li
                      key={trip.id}
                      className="group rounded-md border border-border px-3 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-foreground">
                              {formatDate(trip.visitedAt) ?? "Sem data"}
                            </span>
                            {trip.rating != null && trip.rating > 0 && (
                              <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                                <Star className="h-3 w-3 fill-accent text-accent" />
                                {trip.rating}/5
                              </span>
                            )}
                          </div>
                          {trip.notes && (
                            <p className="mt-1 text-xs text-muted-foreground text-pretty">
                              {trip.notes}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label="Remover esta visita"
                          onClick={() => onDeleteTrip(trip.id)}
                          className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhuma visita registrada ainda.</p>
              )}
            </section>
          </>
        )}

        {/* Photos — desabilitado temporariamente */}
        <section className="space-y-2 opacity-60">
          <div className="flex items-center justify-between">
            <Label>Fotos</Label>
            <span className="text-xs text-muted-foreground">em breve</span>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full bg-transparent"
            disabled
          >
            <Upload className="h-4 w-4" />
            Adicionar foto
          </Button>
          <p className="text-xs text-muted-foreground">
            O envio de fotos está desabilitado por enquanto.
          </p>
        </section>
      </div>

      <div className="flex items-center gap-2 border-t border-border px-5 py-4">
        {!visit ? (
          <Button
            onClick={() => submitTrip("first")}
            disabled={isSaving}
            className="flex-1"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Marcar como visitado
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-1 text-destructive hover:text-destructive bg-transparent"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Remover município
          </Button>
        )}
      </div>
    </div>
  )
}

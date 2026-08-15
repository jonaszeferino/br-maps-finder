"use server"

import { db } from "@/lib/db"
import {
  visits,
  visitPhotos,
  visitTrips,
  visitPlaces,
  type Visit,
  type VisitPhoto,
  type VisitTrip,
  type VisitPlace,
} from "@/lib/db/schema"
import { getCurrentUserId } from "@/lib/current-user"
import { and, asc, desc, eq } from "drizzle-orm"
import { put, del } from "@vercel/blob"

function clampRating(rating: number | null | undefined): number | null {
  if (rating === null || rating === undefined || Number.isNaN(rating)) return null
  return Math.min(5, Math.max(0, Math.round(rating)))
}

export async function getVisits(): Promise<Visit[]> {
  const userId = await getCurrentUserId()
  return db
    .select()
    .from(visits)
    .where(eq(visits.userId, userId))
    .orderBy(asc(visits.muniName))
}

export async function getPhotos(): Promise<VisitPhoto[]> {
  const userId = await getCurrentUserId()
  return db
    .select()
    .from(visitPhotos)
    .where(eq(visitPhotos.userId, userId))
    .orderBy(asc(visitPhotos.createdAt))
}

export async function getTrips(): Promise<VisitTrip[]> {
  const userId = await getCurrentUserId()
  return db
    .select()
    .from(visitTrips)
    .where(eq(visitTrips.userId, userId))
    .orderBy(desc(visitTrips.visitedAt), desc(visitTrips.createdAt))
}

export async function getPlaces(): Promise<VisitPlace[]> {
  const userId = await getCurrentUserId()
  return db
    .select()
    .from(visitPlaces)
    .where(eq(visitPlaces.userId, userId))
    .orderBy(asc(visitPlaces.name))
}

type MarkVisitedInput = {
  muniId: string
  muniName: string
  notes: string | null
  visitedAt: string | null
  rating: number | null
}

/** Primeira visita: cria perfil do município + primeira trip. */
export async function markVisited(
  input: MarkVisitedInput,
): Promise<{ visit: Visit; trip: VisitTrip }> {
  const userId = await getCurrentUserId()
  const { muniId, muniName, notes, visitedAt, rating } = input
  const safeRating = clampRating(rating)

  const [visit] = await db
    .insert(visits)
    .values({
      userId,
      muniId,
      muniName,
      notes: notes || null,
      visitedAt: visitedAt || null,
      rating: safeRating,
    })
    .onConflictDoUpdate({
      target: [visits.userId, visits.muniId],
      set: {
        muniName,
        notes: notes || null,
        visitedAt: visitedAt || null,
        rating: safeRating,
        updatedAt: new Date(),
      },
    })
    .returning()

  const existingTrips = await db
    .select()
    .from(visitTrips)
    .where(and(eq(visitTrips.userId, userId), eq(visitTrips.muniId, muniId)))

  let trip: VisitTrip
  if (existingTrips.length === 0) {
    const [created] = await db
      .insert(visitTrips)
      .values({
        userId,
        muniId,
        notes: notes || null,
        visitedAt: visitedAt || null,
        rating: safeRating,
      })
      .returning()
    trip = created
  } else {
    trip = existingTrips[0]
  }

  return { visit, trip }
}

/** Mantido por compatibilidade — atualiza só o perfil (não apaga locais/trips). */
export async function upsertVisit(input: MarkVisitedInput): Promise<Visit> {
  const { visit } = await markVisited(input)
  return visit
}

type TripInput = {
  muniId: string
  muniName: string
  notes: string | null
  visitedAt: string | null
  rating: number | null
}

/** Nova ida / revisita — não altera locais nem fotos. */
export async function addTrip(input: TripInput): Promise<{ visit: Visit; trip: VisitTrip }> {
  const userId = await getCurrentUserId()
  const { muniId, muniName, notes, visitedAt, rating } = input
  const safeRating = clampRating(rating)

  const [visit] = await db
    .insert(visits)
    .values({
      userId,
      muniId,
      muniName,
      notes: notes || null,
      visitedAt: visitedAt || null,
      rating: safeRating,
    })
    .onConflictDoUpdate({
      target: [visits.userId, visits.muniId],
      set: {
        muniName,
        notes: notes || null,
        visitedAt: visitedAt || null,
        rating: safeRating,
        updatedAt: new Date(),
      },
    })
    .returning()

  const [trip] = await db
    .insert(visitTrips)
    .values({
      userId,
      muniId,
      notes: notes || null,
      visitedAt: visitedAt || null,
      rating: safeRating,
    })
    .returning()

  return { visit, trip }
}

export async function updateTrip(
  id: number,
  input: { notes: string | null; visitedAt: string | null; rating: number | null },
): Promise<VisitTrip> {
  const userId = await getCurrentUserId()
  const safeRating = clampRating(input.rating)
  const [row] = await db
    .update(visitTrips)
    .set({
      notes: input.notes || null,
      visitedAt: input.visitedAt || null,
      rating: safeRating,
    })
    .where(and(eq(visitTrips.id, id), eq(visitTrips.userId, userId)))
    .returning()

  if (!row) throw new Error("Visita não encontrada")

  const [latest] = await db
    .select()
    .from(visitTrips)
    .where(and(eq(visitTrips.userId, userId), eq(visitTrips.muniId, row.muniId)))
    .orderBy(desc(visitTrips.visitedAt), desc(visitTrips.createdAt))
    .limit(1)

  if (latest) {
    await db
      .update(visits)
      .set({
        notes: latest.notes,
        visitedAt: latest.visitedAt,
        rating: latest.rating,
        updatedAt: new Date(),
      })
      .where(and(eq(visits.userId, userId), eq(visits.muniId, row.muniId)))
  }

  return row
}

export async function deleteTrip(id: number): Promise<void> {
  const userId = await getCurrentUserId()
  const [row] = await db
    .select()
    .from(visitTrips)
    .where(and(eq(visitTrips.id, id), eq(visitTrips.userId, userId)))
  if (!row) return

  await db
    .delete(visitTrips)
    .where(and(eq(visitTrips.id, id), eq(visitTrips.userId, userId)))

  const remaining = await db
    .select()
    .from(visitTrips)
    .where(and(eq(visitTrips.userId, userId), eq(visitTrips.muniId, row.muniId)))
    .orderBy(desc(visitTrips.visitedAt), desc(visitTrips.createdAt))

  if (remaining.length === 0) {
    await deleteVisit(row.muniId)
    return
  }

  const latest = remaining[0]
  await db
    .update(visits)
    .set({
      notes: latest.notes,
      visitedAt: latest.visitedAt,
      rating: latest.rating,
      updatedAt: new Date(),
    })
    .where(and(eq(visits.userId, userId), eq(visits.muniId, row.muniId)))
}

export async function addPlace(input: {
  muniId: string
  name: string
  notes?: string | null
}): Promise<VisitPlace> {
  const userId = await getCurrentUserId()
  const name = input.name.trim()
  if (!name) throw new Error("Informe o nome do local")

  const [visit] = await db
    .select()
    .from(visits)
    .where(and(eq(visits.userId, userId), eq(visits.muniId, input.muniId)))
  if (!visit) throw new Error("Marque o município como visitado antes de adicionar locais")

  const [row] = await db
    .insert(visitPlaces)
    .values({
      userId,
      muniId: input.muniId,
      name,
      notes: input.notes?.trim() || null,
    })
    .returning()

  return row
}

export async function updatePlace(
  id: number,
  input: { name: string; notes?: string | null },
): Promise<VisitPlace> {
  const userId = await getCurrentUserId()
  const name = input.name.trim()
  if (!name) throw new Error("Informe o nome do local")

  const [row] = await db
    .update(visitPlaces)
    .set({ name, notes: input.notes?.trim() || null })
    .where(and(eq(visitPlaces.id, id), eq(visitPlaces.userId, userId)))
    .returning()

  if (!row) throw new Error("Local não encontrado")
  return row
}

export async function deletePlace(id: number): Promise<void> {
  const userId = await getCurrentUserId()
  await db
    .delete(visitPlaces)
    .where(and(eq(visitPlaces.id, id), eq(visitPlaces.userId, userId)))
}

export async function deleteVisit(muniId: string): Promise<void> {
  const userId = await getCurrentUserId()
  const photos = await db
    .select()
    .from(visitPhotos)
    .where(and(eq(visitPhotos.userId, userId), eq(visitPhotos.muniId, muniId)))

  await Promise.all(photos.map((p) => del(p.pathname).catch(() => undefined)))

  await db
    .delete(visitPhotos)
    .where(and(eq(visitPhotos.userId, userId), eq(visitPhotos.muniId, muniId)))
  await db
    .delete(visitPlaces)
    .where(and(eq(visitPlaces.userId, userId), eq(visitPlaces.muniId, muniId)))
  await db
    .delete(visitTrips)
    .where(and(eq(visitTrips.userId, userId), eq(visitTrips.muniId, muniId)))
  await db
    .delete(visits)
    .where(and(eq(visits.userId, userId), eq(visits.muniId, muniId)))
}

export async function addPhoto(formData: FormData): Promise<VisitPhoto> {
  const userId = await getCurrentUserId()
  const muniId = formData.get("muniId") as string
  const caption = (formData.get("caption") as string) || null
  const file = formData.get("file") as File

  if (!muniId) throw new Error("Município não informado")
  if (!file || file.size === 0) throw new Error("Nenhuma foto enviada")
  if (!file.type.startsWith("image/")) throw new Error("Arquivo precisa ser uma imagem")
  if (file.size > 8 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 8MB)")

  const blob = await put(
    `users/${userId}/municipios/${muniId}/${Date.now()}-${file.name}`,
    file,
    { access: "private" },
  )

  const [row] = await db
    .insert(visitPhotos)
    .values({ userId, muniId, pathname: blob.pathname, caption })
    .returning()

  return row
}

export async function deletePhoto(id: number): Promise<void> {
  const userId = await getCurrentUserId()
  const [row] = await db
    .select()
    .from(visitPhotos)
    .where(and(eq(visitPhotos.id, id), eq(visitPhotos.userId, userId)))

  if (row) {
    await del(row.pathname).catch(() => undefined)
    await db
      .delete(visitPhotos)
      .where(and(eq(visitPhotos.id, id), eq(visitPhotos.userId, userId)))
  }
}

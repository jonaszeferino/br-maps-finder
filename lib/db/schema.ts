import {
  pgTable,
  serial,
  text,
  integer,
  date,
  timestamp,
  unique,
} from "drizzle-orm/pg-core"

/** Conta do app — hoje só o usuário padrão (id=1); depois multi-usuário. */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

/** Perfil do município visitado (1 por município por usuário — usado pelo mapa). */
export const visits = pgTable(
  "visits",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    muniId: text("muni_id").notNull(),
    muniName: text("muni_name").notNull(),
    notes: text("notes"),
    visitedAt: date("visited_at"),
    rating: integer("rating"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("visits_user_muni_unique").on(t.userId, t.muniId)],
)

/** Cada ida ao município (primeira visita ou revisita). */
export const visitTrips = pgTable("visit_trips", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  muniId: text("muni_id").notNull(),
  notes: text("notes"),
  visitedAt: date("visited_at"),
  rating: integer("rating"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

/** Locais / pontos dentro do município (aditivos, não sobrescrevem visitas). */
export const visitPlaces = pgTable("visit_places", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  muniId: text("muni_id").notNull(),
  name: text("name").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const visitPhotos = pgTable("visit_photos", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  muniId: text("muni_id").notNull(),
  pathname: text("pathname").notNull(),
  caption: text("caption"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export type User = typeof users.$inferSelect
export type Visit = typeof visits.$inferSelect
export type VisitTrip = typeof visitTrips.$inferSelect
export type VisitPlace = typeof visitPlaces.$inferSelect
export type VisitPhoto = typeof visitPhotos.$inferSelect

import { pgTable, text, bigint, jsonb, integer } from "drizzle-orm/pg-core";
export const accounts = pgTable("accounts", {
  id: text().primaryKey(),
  email: text().unique().notNull(),
  hash: text().notNull(),
  name: text().notNull(),
  avatar: text().notNull(),
  bio: text().notNull(),
  prefs: jsonb().$type<number[]>().notNull(),
  phone: text().unique(),
  provider: text().notNull().default("email"),
  verified: bigint({ mode: "number" }).notNull().default(0),
  twoFactor: bigint({ mode: "number" }).notNull().default(0),
});
export const codes = pgTable("codes", {
  phone: text().primaryKey(),
  code: text().notNull(),
  expires: bigint({ mode: "number" }).notNull(),
  tries: integer().notNull().default(0),
  extra: text().notNull().default(""),
});
export const devices = pgTable("devices", {
  id: text().primaryKey(),
  uid: text()
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  agent: text().notNull(),
  current: bigint({ mode: "number" }).notNull(),
});
export const sessions = pgTable("sessions", {
  id: text().primaryKey(),
  uid: text()
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  expires: bigint({ mode: "number" }).notNull(),
});
export const items = pgTable("items", {
  id: text().primaryKey(),
  uid: text()
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  kind: text().notNull(),
  target: text().notNull(),
  body: text().notNull(),
  media: text().notNull(),
  options: jsonb().$type<string[]>().notNull(),
  time: bigint({ mode: "number" }).notNull(),
});
export const mediaFiles = pgTable("media_files", {
  id: text().primaryKey(),
  uid: text()
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  created: bigint({ mode: "number" }).notNull(),
});

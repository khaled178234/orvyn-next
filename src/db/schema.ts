import { pgTable, text, jsonb, bigint } from "drizzle-orm/pg-core";
import type { Person, Entry } from "../app/model";
export const accounts = pgTable("accounts", {
  id: text().primaryKey(),
  email: text().unique(),
  password: text(),
  profile: jsonb().$type<Person>().notNull(),
  token: text().unique().notNull(),
});
export const records = pgTable("records", {
  id: text().primaryKey(),
  uid: text().notNull(),
  kind: text().notNull(),
  target: text().notNull(),
  time: bigint({ mode: "number" }).notNull(),
  data: jsonb().$type<Entry>().notNull(),
});
export const files = pgTable("files", {
  id: text().primaryKey(),
  body: text().notNull(),
  mime: text().notNull(),
});

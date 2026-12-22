import { db } from "@/db";
import { sessions, accounts } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";
import { cookies } from "next/headers";
export async function current() {
  const id = (await cookies()).get("orvyn")?.value;
  if (!id) return;
  const [row] = await db
    .select()
    .from(sessions)
    .innerJoin(accounts, eq(sessions.uid, accounts.id))
    .where(and(eq(sessions.id, id), gt(sessions.expires, Date.now())));
  return row?.accounts;
}

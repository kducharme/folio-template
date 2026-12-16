"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";

import { getVisitor } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";

/* A visitor's control over what the agent keeps about them. Each action acts
   only on the signed-in visitor's own rows. */

async function me() {
  const visitor = await getVisitor();
  if (!visitor) throw new Error("Not signed in");
  return visitor;
}

export async function forgetMemory(id: string) {
  const v = await me();
  const db = await getDb();
  await db.delete(schema.memories).where(and(eq(schema.memories.id, id), eq(schema.memories.visitorId, v.id)));
  await db.insert(schema.events).values({ visitorId: v.id, type: "memory_forgotten", data: { id } });
  revalidatePath("/agent/memory");
}

export async function forgetEverything() {
  const v = await me();
  const db = await getDb();
  await db.delete(schema.memories).where(eq(schema.memories.visitorId, v.id));
  await db.insert(schema.events).values({ visitorId: v.id, type: "memory_forgotten", data: { all: true } });
  revalidatePath("/agent/memory");
}

export async function setOffRecord(offRecord: boolean) {
  const v = await me();
  const db = await getDb();
  await db.update(schema.visitors).set({ offRecord }).where(eq(schema.visitors.id, v.id));
  await db.insert(schema.events).values({ visitorId: v.id, type: "off_record", data: { offRecord } });
  revalidatePath("/agent/memory");
}

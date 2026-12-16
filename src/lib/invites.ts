import "server-only";

import { randomInt, scryptSync } from "node:crypto";
import { and, count, eq, gt, inArray, isNull, max, min, or, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";

/* Personal invites. A password is three words and two digits
   ("maple-ridge-otter-42"), easy to read out or retype, about 32 bits from a
   ~370-word list: far beyond online guessing, and slow to brute-force offline
   because of scrypt. Only a hash is stored: scrypt with a fixed, app-wide salt.
   Every password is random and unique, so a per-row salt buys nothing, and a
   deterministic hash lets sign-in find the invite with one indexed lookup
   instead of trying every row. It doesn't depend on any secret, so rotating
   SESSION_SECRET never breaks an invite. */

const WORDS = `acorn alder alpine amber anchor antler apple arbor arch arctic aspen atlas autumn badger balsam bamboo banjo barley basin bay beacon bear beaver bee bell berry birch bison blaze bloom bluff boulder bramble breeze brook buckeye buffalo bunting butte cabin cactus caddis camp canoe canyon cardinal caribou cascade cedar chalk chamois chestnut chickadee chinook cinder cirque citrus clay cliff clover coast cobalt col comet compass condor coral cork cosmos cougar cove coyote crane crater creek crest crow current cypress daisy dawn delta desert dew dipper dove drift dune eagle echo eddy egret elk ember fable falcon fawn fern ferry fiddle field finch fir fjord flint flora fog forest fox frost gale garnet gazelle geyser ginger glacier glade glen goat gorge granite grouse grove gulch gull harbor hare harvest hawk hazel heath heron hickory hill hollow honey horizon husky ibex iris island ivy jade jay juniper kayak kelp kestrel kettle kite knoll lagoon lake lantern larch lark laurel lava ledge lichen lily linden lion lupine lynx magpie maple marble marsh marten meadow mesa mica mink mint mist moose moraine moss moth mountain mule nectar needle nettle north nutmeg oak oasis ocean ochre olive orca orchid osprey otter owl oxbow pacific paddle palm pass pebble pelican peak pepper petal pika pine pinyon plain plover plum polar pond poplar poppy prairie puffin quail quarry quartz rain range rapid raven reed reef ridge river robin rock rowan rush sage salmon sand sandpiper savanna scree sequoia shale shore sierra silt slate snow solstice sorrel sparrow spruce squall star stone storm stream summit sun swallow swift sycamore tahoe talus tamarack tarn teal thicket thistle thrush thunder tide timber topaz trail trout tulip tundra twig valley vine violet vista wander warbler water wave willow wind wolf wren yarrow yucca zephyr acre ash aurora bank barn bayou bend blossom bog breaker brush cairn cape cliffside cloud cobble copper crag dale dell dusk elm fen flume foothill gully haven hazelnut highland inlet isle jasper knot leaf loam lodge mallard mango mesquite midge mire nest notch oriole outpost palisade pampas pathway pinecone plateau prism rapids rill rookery saddle sedge shoal skyline sloop sound spring steppe surf swale tarragon thyme torrent trillium upland vale wetland wildflower woodland zinnia`
  .split(/\s+/)
  .filter((w) => /^[a-z]+$/.test(w));

const SALT = Buffer.from("portfolio-invite-v1");

/** Lowercase, words joined by single hyphens: "Maple Ridge  otter 42" and
 *  "maple-ridge-otter-42" are the same password. */
export function normalizePassword(input: string) {
  return input.trim().toLowerCase().split(/[\s\-_.]+/).filter(Boolean).join("-");
}

export function hashInvitePassword(input: string) {
  return `scrypt1:${scryptSync(normalizePassword(input), SALT, 32).toString("base64url")}`;
}

export function makeInvitePassword() {
  const pick = () => WORDS[randomInt(WORDS.length)];
  const words = new Set<string>();
  while (words.size < 3) words.add(pick());
  return `${[...words].join("-")}-${String(randomInt(100)).padStart(2, "0")}`;
}

/** Looks like an invite password (three or more words and a number), so
 *  sign-in only pays for scrypt when it might match. */
export function looksLikeInvite(input: string) {
  return /^[a-z]+(-[a-z]+){2,}-\d{2}$/.test(normalizePassword(input));
}

const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

/** A personal link's slug: 20 random characters (about 99 bits), so a link
 *  can't be guessed and says nothing about who it's for. Links from before
 *  ("linear-k7qm") keep working. */
export function makeInviteSlug() {
  return Array.from({ length: 20 }, () => SLUG_CHARS[randomInt(SLUG_CHARS.length)]).join("");
}

export const SITE_URL =
  process.env.SITE_URL?.replace(/\/$/, "") ||
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";
export const personalUrl = (slug: string | null) => (slug ? `${SITE_URL}/i/${slug}` : null);

export async function createInvite(input: {
  name: string;
  company?: string | null;
  email?: string | null;
  note?: string | null;
  role?: string | null;
  jobPostingUrl?: string | null;
  companyUrl?: string | null;
  interviewers?: { name: string; role?: string; linkedinUrl?: string }[] | null;
  expiresAt?: Date | null;
}) {
  const db = await getDb();
  const name = input.name.trim();
  const company = input.company?.trim() || null;
  /* A collision is vanishingly rare; the unique hash and slug catch it, so retry. */
  for (let attempt = 0; attempt < 4; attempt++) {
    const password = makeInvitePassword();
    const rows = await db
      .insert(schema.invites)
      .values({
        passwordHash: hashInvitePassword(password),
        slug: makeInviteSlug(),
        name,
        company,
        email: input.email?.trim().toLowerCase() || null,
        note: input.note?.trim() || null,
        role: input.role?.trim() || null,
        jobPostingUrl: input.jobPostingUrl?.trim() || null,
        companyUrl: input.companyUrl?.trim() || null,
        interviewers: input.interviewers?.length ? input.interviewers : null,
        expiresAt: input.expiresAt ?? null,
      })
      .onConflictDoNothing()
      .returning();
    if (rows[0]) return { invite: rows[0], password };
  }
  throw new Error("Couldn't generate a unique invite password");
}

export async function setInviteTeaser(id: string, teaser: unknown) {
  const db = await getDb();
  await db.update(schema.invites).set({ teaser }).where(eq(schema.invites.id, id));
}

export async function getInvite(id: string) {
  const db = await getDb();
  const [row] = await db.select().from(schema.invites).where(eq(schema.invites.id, id)).limit(1);
  return row ?? null;
}

/** The active invite behind a personal link, counting the open. Null for
 *  an unknown, revoked or expired link (the page falls back to generic). */
export async function openInviteLink(slug: string) {
  const db = await getDb();
  const [row] = await db
    .update(schema.invites)
    .set({ linkOpens: sql`${schema.invites.linkOpens} + 1`, linkOpenedAt: new Date() })
    .where(
      and(
        eq(schema.invites.slug, slug),
        isNull(schema.invites.revokedAt),
        or(isNull(schema.invites.expiresAt), gt(schema.invites.expiresAt, new Date())),
      ),
    )
    .returning();
  return row ?? null;
}

/** The active (not revoked, not expired) invite this password belongs to. */
export async function findActiveInvite(input: string) {
  if (!looksLikeInvite(input)) return null;
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.invites)
    .where(
      and(
        eq(schema.invites.passwordHash, hashInvitePassword(input)),
        isNull(schema.invites.revokedAt),
        or(isNull(schema.invites.expiresAt), gt(schema.invites.expiresAt, new Date())),
      ),
    )
    .limit(1);
  return row ?? null;
}

export type InviteStatus = "active" | "revoked" | "expired";

export function inviteStatus(invite: { revokedAt: Date | null; expiresAt: Date | null }, now = new Date()): InviteStatus {
  if (invite.revokedAt) return "revoked";
  if (invite.expiresAt && invite.expiresAt <= now) return "expired";
  return "active";
}

/** Invite ids whose visitors are the designer himself, left out of reports. */
export function ownerInviteIds(): Set<string> {
  return new Set(
    (process.env.OWNER_INVITE_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/** Every invite with its usage, newest first. Never includes the hash. */
export async function listInvites() {
  const db = await getDb();
  const [rows, usage] = await Promise.all([
    db.select().from(schema.invites).orderBy(sql`${schema.invites.createdAt} desc`),
    db
      .select({
        inviteId: schema.sessions.inviteId,
        firstLogin: min(schema.sessions.createdAt),
        lastSeen: max(schema.sessions.lastSeen),
        totalVisits: count(),
      })
      .from(schema.sessions)
      .where(sql`${schema.sessions.inviteId} is not null`)
      .groupBy(schema.sessions.inviteId),
  ]);
  const byInvite = new Map(usage.map((u) => [u.inviteId, u]));
  const owners = ownerInviteIds();
  return rows.map((r) => {
    const u = byInvite.get(r.id);
    return {
      inviteId: r.id,
      name: r.name,
      company: r.company,
      email: r.email,
      note: r.note,
      role: r.role,
      link: personalUrl(r.slug),
      hasTeaser: r.teaser != null,
      linkOpens: r.linkOpens,
      linkOpenedAt: r.linkOpenedAt?.toISOString() ?? null,
      status: inviteStatus(r),
      isOwner: owners.has(r.id),
      /** The demo account (lib/demo), left out of reports like the owner's own. */
      isDemo: r.demo,
      createdAt: r.createdAt.toISOString(),
      expiresAt: r.expiresAt?.toISOString() ?? null,
      revokedAt: r.revokedAt?.toISOString() ?? null,
      firstLogin: u?.firstLogin ? new Date(u.firstLogin).toISOString() : null,
      lastSeen: u?.lastSeen ? new Date(u.lastSeen).toISOString() : null,
      totalVisits: Number(u?.totalVisits ?? 0),
    };
  });
}

/** Revokes an invite and ends every session signed in with it. Returns null
 *  when there's no such invite. */
export async function revokeInvite(id: string) {
  const db = await getDb();
  const now = new Date();
  const [invite] = await db.select().from(schema.invites).where(eq(schema.invites.id, id)).limit(1);
  if (!invite) return null;
  if (!invite.revokedAt) {
    await db.update(schema.invites).set({ revokedAt: now }).where(eq(schema.invites.id, id));
  }
  /* Sessions started with the invite, plus any other session of a visitor
     tied to it: revoking means this person is out. */
  const tied = await db
    .select({ id: schema.visitors.id })
    .from(schema.visitors)
    .where(eq(schema.visitors.inviteId, id));
  const visitorIds = tied.map((v) => v.id);
  const ended = await db
    .update(schema.sessions)
    .set({ endedAt: now })
    .where(
      and(
        isNull(schema.sessions.endedAt),
        visitorIds.length
          ? or(eq(schema.sessions.inviteId, id), inArray(schema.sessions.visitorId, visitorIds))
          : eq(schema.sessions.inviteId, id),
      ),
    )
    .returning({ id: schema.sessions.id });
  return { inviteId: id, revokedAt: (invite.revokedAt ?? now).toISOString(), sessionsEnded: ended.length };
}

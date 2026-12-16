import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

/* Everything a visitor does is stored, so the agent can remember them and the designer
   can read it back in /admin. Ids are uuids except chat messages, which keep
   the id the chat client generated so a message is one row however many times
   it is saved. */

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Trackable passwords: one per company or person the designer shares the portfolio
 *  with ("Linear"), so every sign-in says which share it came from. Stored in
 *  plain text on purpose: they're share links, and the designer needs to look them up
 *  again to re-send. */
/** Passwords chosen on the first visit, when the deploy didn't set them
 *  as environment variables. One row, id "owner". */
export const siteSettings = pgTable("site_settings", {
  id: text("id").primaryKey().default("owner"),
  portfolioPasswordHash: text("portfolio_password_hash"),
  adminPasswordHash: text("admin_password_hash"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accessCodes = pgTable("access_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  label: text("label").notNull(),
  note: text("note"),
  createdAt: created(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
});

/** Personal invites for the owner's assistant to hand out (POST /api/agent/invites):
 *  one per person, with a readable password that's shown once and stored
 *  only as a hash (lib/invites). Every sign-in with one ties the visitor
 *  and session back to the invite, so activity reports name the person. */
export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  passwordHash: text("password_hash").notNull().unique(),
  name: text("name").notNull(),
  company: text("company"),
  email: text("email"),
  note: text("note"),
  /** The role they're hiring for, when the designer knows it. */
  role: text("role"),
  /** Inputs for the visitor-context research (lib/visitor-context). */
  jobPostingUrl: text("job_posting_url"),
  companyUrl: text("company_url"),
  /** [{ name, role?, linkedinUrl? }]: professional research only. */
  interviewers: jsonb("interviewers"),
  /** Their personal link, /for/<slug>: a sign-in page addressed to them. */
  slug: text("slug").unique(),
  /** The teaser that page plays: a welcome and questions written for this
   *  person, answered from the designer's content (lib/invite-teaser). Null = the
   *  generic preview. */
  teaser: jsonb("teaser"),
  /** The first turn, written ahead of time from the approved research
   *  (lib/agent/prepared-welcome): { messages: UIMessage[] }. Seeded into
   *  their thread at sign-in, so the personalized welcome is there at once. */
  preparedWelcome: jsonb("prepared_welcome"),
  preparedAt: timestamp("prepared_at", { withTimezone: true }),
  /** The demo account the designer tests with: left out of analytics and reports,
   *  and resettable from /admin (lib/inbox). */
  demo: boolean("demo").notNull().default(false),
  /** The job and the person this invite is about (the job tracker). */
  jobId: uuid("job_id").references((): AnyPgColumn => jobs.id, { onDelete: "set null" }),
  contactId: uuid("contact_id").references((): AnyPgColumn => contacts.id, { onDelete: "set null" }),
  /** How the lead came in: referral | recruiter | cold | assistant_sourced | access_request. */
  source: text("source"),
  /** The research package the owner's assistant prepared (lib/research): private
   *  context for the agent and the plan for their inbox. Null = none yet. */
  research: jsonb("research"),
  researchAt: timestamp("research_at", { withTimezone: true }),
  linkOpens: integer("link_opens").notNull().default(0),
  linkOpenedAt: timestamp("link_opened_at", { withTimezone: true }),
  createdAt: created(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const visitors = pgTable(
  "visitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email"),
    company: text("company"),
    /** The visitor's restyle_view choices (see lib/theme.ts). */
    theme: jsonb("theme"),
    /** The access code they first signed in with. */
    accessCodeId: uuid("access_code_id").references(() => accessCodes.id, { onDelete: "set null" }),
    /** The invite this person signs in with, when they have one. */
    inviteId: uuid("invite_id").references(() => invites.id, { onDelete: "set null" }),
    /** Set by the designer in /admin: a blocked visitor can't sign in or chat. */
    blockedAt: timestamp("blocked_at", { withTimezone: true }),
    /** The visitor turned memory off: nothing new is remembered about them. */
    offRecord: boolean("off_record").notNull().default(false),
    /** When every item in their inbox was done (lib/inbox). */
    inboxZeroAt: timestamp("inbox_zero_at", { withTimezone: true }),
    firstSeen: timestamp("first_seen", { withTimezone: true }).notNull().defaultNow(),
    lastSeen: timestamp("last_seen", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("visitors_email_idx").on(t.email), index("visitors_invite_idx").on(t.inviteId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    userAgent: text("user_agent"),
    /** Raw IPs from before 2026-10-25 only; new sessions store ipHash. */
    ip: text("ip"),
    /** A keyed hash of the IP (lib/request-ip): enough to group a network,
     *  never the address itself. */
    ipHash: text("ip_hash"),
    /** "Desktop · macOS · Chrome", from the user agent at sign-in. */
    device: text("device"),
    /** Where the visitor came from before signing in (host and path). */
    referrer: text("referrer"),
    /** Two-letter country from Vercel's x-vercel-ip-country. */
    country: text("country"),
    accessCodeId: uuid("access_code_id").references(() => accessCodes.id, { onDelete: "set null" }),
    inviteId: uuid("invite_id").references(() => invites.id, { onDelete: "set null" }),
    createdAt: created(),
    lastSeen: timestamp("last_seen", { withTimezone: true }).notNull().defaultNow(),
    /** Set when the session is ended from outside (its invite revoked); the
     *  cookie stops working on the next request. */
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [
    index("sessions_visitor_idx").on(t.visitorId),
    index("sessions_ip_idx").on(t.ip),
    index("sessions_invite_idx").on(t.inviteId),
    index("sessions_created_idx").on(t.createdAt),
  ],
);

export const pageViews = pgTable(
  "page_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "set null" }),
    path: text("path").notNull(),
    /** Project slug when the page belongs to one. */
    project: text("project"),
    enteredAt: timestamp("entered_at", { withTimezone: true }).notNull().defaultNow(),
    /** Visible time on the page, in ms; null until the visitor leaves. */
    durationMs: integer("duration_ms"),
  },
  (t) => [index("page_views_visitor_idx").on(t.visitorId, t.enteredAt), index("page_views_entered_idx").on(t.enteredAt)],
);

export const chatThreads = pgTable(
  "chat_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    /** The inbox item this conversation belongs to: one thread per item. */
    inboxItemId: uuid("inbox_item_id")
      .unique()
      .references((): AnyPgColumn => inboxItems.id, { onDelete: "cascade" }),
    createdAt: created(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chat_threads_visitor_idx").on(t.visitorId)],
);

/** A visitor's inbox (lib/inbox): three items written for them (introduction,
 *  why the designer for their company, reach out), plus items the agent adds as they
 *  show interest. Each opens its own chat thread. */
export const inboxItems = pgTable(
  "inbox_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    /** welcome | why | reach-out, or an added topic (lib/inbox TOPICS). */
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    preview: text("preview").notNull(),
    /** default | added */
    kind: text("kind").notNull().default("default"),
    /** unread | open | done | dismissed */
    status: text("status").notNull().default("unread"),
    position: integer("position").notNull(),
    /** Why it was added (an added item). */
    reason: text("reason"),
    /** What the item should cover, from the research package's inbox plan:
     *  a brief for the agent's opening, never shown as is. */
    body: text("body"),
    /** default | agent | admin */
    source: text("source").notNull().default("default"),
    createdAt: created(),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("inbox_items_visitor_slug_idx").on(t.visitorId, t.slug), index("inbox_items_visitor_idx").on(t.visitorId, t.position)],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: text("id").primaryKey(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    /** The message's plain text, for transcripts and the agent's memory. */
    content: text("content").notNull().default(""),
    /** The full UI message parts: text, tool calls, and the blocks they rendered. */
    parts: jsonb("parts").notNull(),
    /** Where the visitor was when they sent it ("Viewing …"). */
    viewing: text("viewing"),
    /** The answer's receipt data (model, latency, tokens, cache), for the
     *  "How I answered" row. */
    metadata: jsonb("metadata"),
    createdAt: created(),
  },
  (t) => [index("chat_messages_thread_idx").on(t.threadId, t.createdAt), index("chat_messages_created_idx").on(t.createdAt)],
);

/** What each question was about, categorized after the answer streams, so
 *  the designer can see what people ask, what the agent couldn't answer, and adapt
 *  the content and prompt. One row per visitor message. */
export const chatInsights = pgTable(
  "chat_insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: text("message_id")
      .notNull()
      .unique()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    intent: text("intent").notNull(),
    topics: jsonb("topics").notNull(),
    projects: jsonb("projects").notNull(),
    /** False when the agent had to say it didn't have the answer. */
    answered: boolean("answered").notNull(),
    /** What was missing, in a sentence, when not answered. */
    gap: text("gap"),
    viewing: text("viewing"),
    createdAt: created(),
  },
  (t) => [index("chat_insights_visitor_idx").on(t.visitorId), index("chat_insights_intent_idx").on(t.intent)],
);

/** What the agent chose to remember, via its `remember` tool: facts about
 *  the visitor (role, what they're hiring for), what they're interested in,
 *  and gaps in the designer's content. Read back into that visitor's later turns;
 *  gaps and interests surface in /admin. */
export const memories = pgTable(
  "memories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    note: text("note").notNull(),
    createdAt: created(),
  },
  (t) => [index("memories_visitor_idx").on(t.visitorId)],
);

/** One row per answer: what it cost and what it did, for receipts, /admin
 *  and evals. */
export const agentRuns = pgTable(
  "agent_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: text("message_id"),
    visitorId: uuid("visitor_id").references(() => visitors.id, { onDelete: "cascade" }),
    backend: text("backend").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    cacheReadTokens: integer("cache_read_tokens"),
    latencyMs: integer("latency_ms"),
    tools: jsonb("tools").notNull().default([]),
    createdAt: created(),
  },
  (t) => [index("agent_runs_created_idx").on(t.createdAt)],
);

/** What the agent might learn from many conversations, proposed by a
 *  background job and never applied until the designer approves it. */
export const learningProposals = pgTable("learning_proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  evidence: jsonb("evidence").notNull().default([]),
  status: text("status").notNull().default("pending"),
  createdAt: created(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

/** Approved learnings: read into every conversation and listed publicly as
 *  the agent's changelog. */
export const agentLearnings = pgTable("agent_learnings", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").references(() => learningProposals.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  instruction: text("instruction").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
});

/** Case-study views a visitor asked the agent to compose ("+" on a project). */
export const caseViews = pgTable(
  "case_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    project: text("project").notNull(),
    prompt: text("prompt").notNull(),
    title: text("title").notNull(),
    blocks: jsonb("blocks").notNull(),
    createdAt: created(),
  },
  (t) => [index("case_views_visitor_idx").on(t.visitorId, t.project)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitors.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "set null" }),
    type: text("type").notNull(),
    path: text("path"),
    data: jsonb("data"),
    createdAt: created(),
  },
  (t) => [index("events_visitor_idx").on(t.visitorId, t.createdAt), index("events_created_idx").on(t.createdAt)],
);

/** What a background research job learned about an invite's company, role
 *  and people, mapped onto the designer's content (lib/visitor-context). Versioned:
 *  a regenerate writes the next version; the agent reads the latest one
 *  that's approved (or ready, under AUTO_APPROVE_CONTEXT). */
export const visitorContexts = pgTable(
  "visitor_contexts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    inviteId: uuid("invite_id")
      .notNull()
      .references(() => invites.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    /** queued · researching · ready · approved · rejected · failed */
    status: text("status").notNull().default("queued"),
    /** What the research was given: role, URLs, interviewers, notes, feedback. */
    inputs: jsonb("inputs").notNull(),
    /** Raw findings, each with its source URL and a confidence. */
    research: jsonb("research"),
    /** The visitor context the agent reads. */
    doc: jsonb("doc"),
    /** Findings kept vs dropped, sources retrieved, and whether it's thin. */
    quality: jsonb("quality"),
    /** Tokens, searches, fetches and dollars. */
    cost: jsonb("cost"),
    runId: text("run_id"),
    error: text("error"),
    createdAt: created(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (t) => [index("visitor_contexts_invite_idx").on(t.inviteId, t.version)],
);

/* ── The job tracker: companies, jobs and the people at them ─────────────── */

/** One row per company, whatever case it's typed in (nameKey). */
export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** lower(trim(name)): how a company is matched when it comes in again. */
  nameKey: text("name_key").notNull().unique(),
  website: text("website"),
  careersUrl: text("careers_url"),
  stage: text("stage"),
  funding: text("funding"),
  hq: text("hq"),
  remotePolicy: text("remote_policy"),
  notes: text("notes"),
  createdAt: created(),
});

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    title: text("title"),
    url: text("url"),
    /** The posting's raw text, as the assistant sent it. */
    description: text("description"),
    /** referral | recruiter | cold | assistant_sourced | access_request, or a board (linkedin, ashby). */
    source: text("source"),
    referrer: text("referrer"),
    location: text("location"),
    remote: boolean("remote"),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    compRange: text("comp_range"),
    equityNote: text("equity_note"),
    level: text("level"),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    /** interested · preparing · applied · recruiter_screen · interviewing ·
     *  work_trial · offer · rejected · withdrawn · ghosted */
    status: text("status").notNull().default("interested"),
    /** 1 (highest) to 3. */
    priority: integer("priority").notNull().default(2),
    fitNotes: text("fit_notes"),
    /** the designer's angle: what to emphasize with them. */
    notes: text("notes"),
    createdAt: created(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("jobs_company_idx").on(t.companyId), index("jobs_status_idx").on(t.status, t.updatedAt)],
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    /** recruiter · hiring_manager · interviewer · referral · lead */
    kind: text("kind"),
    title: text("title"),
    email: text("email"),
    linkedinUrl: text("linkedin_url"),
    urls: jsonb("urls"),
    notes: text("notes"),
    createdAt: created(),
  },
  (t) => [index("contacts_email_idx").on(t.email), index("contacts_linkedin_idx").on(t.linkedinUrl)],
);

export const jobContacts = pgTable(
  "job_contacts",
  {
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.jobId, t.contactId] })],
);

/** Someone asking to see the portfolio, from the Request Access page. the designer
 *  approves or denies (in /admin or through the API); approving creates
 *  their invite. The app never emails them: the owner's assistant does. */
export const accessRequests = pgTable(
  "access_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    company: text("company"),
    role: text("role"),
    linkedin: text("linkedin"),
    /** "What are you hiring for?" */
    message: text("message"),
    /** pending · approved · denied */
    status: text("status").notNull().default("pending"),
    /** A keyed hash of the requester's IP, for the rate limit. */
    ipHash: text("ip_hash"),
    createdAt: created(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    inviteId: uuid("invite_id").references(() => invites.id, { onDelete: "set null" }),
  },
  (t) => [index("access_requests_status_idx").on(t.status, t.createdAt), index("access_requests_ip_idx").on(t.ipHash, t.createdAt)],
);

/** Every sign-in attempt, for the rate limit per link and network. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipHash: text("ip_hash"),
    /** The personal link it came from, if any. */
    slug: text("slug"),
    ok: boolean("ok").notNull(),
    createdAt: created(),
  },
  (t) => [index("login_attempts_ip_idx").on(t.ipHash, t.createdAt), index("login_attempts_slug_idx").on(t.slug, t.createdAt)],
);

/** Calls to the private machine API (/api/agent/*), for its rate limit. */
export const apiRequests = pgTable(
  "api_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    route: text("route").notNull(),
    /** False when the bearer token was missing or wrong. */
    ok: boolean("ok").notNull(),
    ipHash: text("ip_hash"),
    createdAt: created(),
  },
  (t) => [index("api_requests_created_idx").on(t.createdAt)],
);

export type Visitor = typeof visitors.$inferSelect;
export type PageView = typeof pageViews.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type EventRow = typeof events.$inferSelect;
export type AccessCode = typeof accessCodes.$inferSelect;
export type Invite = typeof invites.$inferSelect;
export type VisitorContextRow = typeof visitorContexts.$inferSelect;
export type ChatInsight = typeof chatInsights.$inferSelect;
export type Memory = typeof memories.$inferSelect;
export type AgentRun = typeof agentRuns.$inferSelect;
export type LearningProposal = typeof learningProposals.$inferSelect;
export type AgentLearning = typeof agentLearnings.$inferSelect;
export type CaseView = typeof caseViews.$inferSelect;
export type InboxItemRow = typeof inboxItems.$inferSelect;
export type Company = typeof companies.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type AccessRequest = typeof accessRequests.$inferSelect;

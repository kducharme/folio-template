import { authorize, json } from "@/lib/machine-api";

/* GET /api/agent/docs
   Documentation for the invites API schema, including the new plan and
   agentInstructions fields. Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await authorize(request, "GET /api/agent/docs");
  if (denied) return denied;

  return json({
    version: "2.0",
    updated: "2026-11-03",
    endpoints: {
      "POST /api/agent/invites": {
        description: "Create a personal invite with optional research package including plan and agent instructions",
        authentication: "Bearer REPORT_API_TOKEN",
        requestBody: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 120 },
            email: { type: "string", format: "email", optional: true },
            company: { type: "string", maxLength: 160, optional: true },
            role: { type: "string", maxLength: 160, optional: true },
            jobUrl: { type: "string", format: "url", maxLength: 2000, optional: true },
            jobDescription: { type: "string", maxLength: 50000, optional: true },
            compRange: { type: "string", maxLength: 120, optional: true },
            notes: { type: "string", maxLength: 4000, optional: true },
            linkedin: { type: "string", format: "url", maxLength: 500, optional: true },
            companyUrl: { type: "string", format: "url", maxLength: 2000, optional: true },
            companyLogoUrl: { type: "string", format: "url", maxLength: 2000, optional: true, description: "Company logo URL (SVG preferred) for display on invite sign-in page next to the portfolio mark" },
            source: {
              type: "string",
              enum: ["referral", "recruiter", "cold", "assistant_sourced", "access_request"],
              optional: true,
            },
            accessRequestId: { type: "string", format: "uuid", optional: true },
            expiresAt: { type: "string", format: "iso-date", optional: true },
            research: {
              type: "object",
              optional: true,
              properties: {
                roleSummary: { type: "string", maxLength: 3000, optional: true },
                company: { type: "string", maxLength: 3000, optional: true },
                audience: {
                  type: "array",
                  maxItems: 30,
                  items: {
                    type: "object",
                    required: ["finding", "sourceUrl", "confidence"],
                    properties: {
                      finding: { type: "string", minLength: 1, maxLength: 600 },
                      sourceUrl: { type: "string", format: "url", maxLength: 2000 },
                      confidence: { type: "number", minimum: 0, maximum: 1 },
                    },
                  },
                  optional: true,
                },
                emphasis: {
                  type: "array",
                  maxItems: 12,
                  items: { type: "string", minLength: 1, maxLength: 300 },
                  optional: true,
                },
                avoid: {
                  type: "array",
                  maxItems: 12,
                  items: { type: "string", minLength: 1, maxLength: 300 },
                  optional: true,
                },
                tone: { type: "string", maxLength: 300, optional: true },
                plan: {
                  type: "array",
                  minItems: 1,
                  maxItems: 12,
                  description:
                    "Required when research is sent. Steps written after comparing the whole portfolio to the role. Count and order come from that assessment, not a fixed four. Each step needs a rationale.",
                  items: {
                    type: "object",
                    required: ["id", "title", "goal", "rationale"],
                    properties: {
                      id: {
                        type: "string",
                        minLength: 1,
                        maxLength: 80,
                        description: "Stable id for this step",
                      },
                      title: {
                        type: "string",
                        minLength: 1,
                        maxLength: 120,
                        description: "Short title the visitor reads in the plan panel. Name the evidence, not a slot like Agent work or Close.",
                      },
                      goal: {
                        type: "string",
                        minLength: 1,
                        maxLength: 500,
                        description: "One or two sentences the visitor may see on the current step",
                      },
                      rationale: {
                        type: "string",
                        minLength: 1,
                        maxLength: 500,
                        description: "Why this step is here, for the chat agent. The visitor does not see it.",
                      },
                      projectSlugs: {
                        type: "array",
                        maxItems: 10,
                        items: { type: "string" },
                        optional: true,
                        description: "Case-study slugs that are the evidence for this step",
                      },
                    },
                  },
                },
                agentInstructions: {
                  type: "string",
                  maxLength: 2000,
                  description:
                    "NEW: Custom instructions for the agent's tone and emphasis for this specific invite. Injected into the visitor agent's system prompt.",
                  optional: true,
                },
                inbox: {
                  type: "array",
                  maxItems: 1,
                  description: "Accepted for older packages and not shown. Visitors get one continuous chat guided by plan.",
                  items: {
                    type: "object",
                    required: ["title", "preview"],
                    properties: {
                      title: { type: "string", minLength: 1, maxLength: 80 },
                      preview: { type: "string", minLength: 1, maxLength: 240 },
                      body: { type: "string", maxLength: 4000, optional: true },
                    },
                  },
                  optional: true,
                },
              },
            },
          },
        },
        response: {
          status: 201,
          body: {
            inviteId: "uuid",
            magicUrl: "One-click link. The password is in the fragment (#k=). Share this.",
            url: "Personal page without the key. They type the password.",
            password: "Readable password (shown only once)",
            slug: "Link slug",
            visitorId: "uuid",
            expiresAt: "ISO date or null",
          },
        },
      },
      "PATCH /api/agent/invites/[id]/research": {
        description: "Update research package for an existing invite (merge mode by default keeps existing fields, only updating what's sent)",
        authentication: "Bearer REPORT_API_TOKEN",
        requestBody: {
          type: "object",
          required: ["research"],
          properties: {
            research: {
              type: "object",
              description: "Research package fields to update. In merge mode (default), sent fields replace existing ones; audience, emphasis, and avoid add to existing values. In replace mode, entire package is replaced.",
              properties: {
                roleSummary: { type: "string", maxLength: 3000, optional: true },
                company: { type: "string", maxLength: 3000, optional: true },
                companyLogoUrl: { 
                  type: "string", 
                  format: "url", 
                  maxLength: 2000, 
                  optional: true,
                  description: "Company logo URL (SVG preferred) for display on invite sign-in page next to the portfolio mark"
                },
                audience: {
                  type: "array",
                  maxItems: 30,
                  items: {
                    type: "object",
                    required: ["finding", "sourceUrl", "confidence"],
                    properties: {
                      finding: { type: "string", minLength: 1, maxLength: 600 },
                      sourceUrl: { type: "string", format: "url", maxLength: 2000 },
                      confidence: { type: "number", minimum: 0, maximum: 1 },
                    },
                  },
                  optional: true,
                },
                emphasis: {
                  type: "array",
                  maxItems: 12,
                  items: { type: "string", minLength: 1, maxLength: 300 },
                  optional: true,
                },
                avoid: {
                  type: "array",
                  maxItems: 12,
                  items: { type: "string", minLength: 1, maxLength: 300 },
                  optional: true,
                },
                tone: { type: "string", maxLength: 300, optional: true },
                plan: {
                  type: "array",
                  minItems: 1,
                  maxItems: 12,
                  items: {
                    type: "object",
                    required: ["id", "title", "goal"],
                    properties: {
                      id: { type: "string", minLength: 1, maxLength: 80 },
                      title: { type: "string", minLength: 1, maxLength: 120 },
                      goal: { type: "string", minLength: 1, maxLength: 500 },
                      projectSlugs: {
                        type: "array",
                        maxItems: 10,
                        items: { type: "string" },
                        optional: true,
                      },
                    },
                  },
                  optional: true,
                },
                agentInstructions: {
                  type: "string",
                  maxLength: 2000,
                  optional: true,
                },
                inbox: {
                  type: "array",
                  maxItems: 1,
                  items: {
                    type: "object",
                    required: ["title", "preview"],
                    properties: {
                      title: { type: "string", minLength: 1, maxLength: 80 },
                      preview: { type: "string", minLength: 1, maxLength: 240 },
                      body: { type: "string", maxLength: 4000, optional: true },
                    },
                  },
                  optional: true,
                },
              },
            },
            mode: {
              type: "string",
              enum: ["merge", "replace"],
              default: "merge",
              description: "merge: sent fields update existing ones; replace: entire package is replaced",
              optional: true,
            },
            regenerateInbox: {
              type: "boolean",
              default: false,
              description: "Kept for older callers. The visitor chat is one continuous thread, not a list of items.",
              optional: true,
            },
          },
        },
      },
    },
    examples: {
      withPlan: {
        name: "Jane Smith",
        email: "jane@example.com",
        company: "Acme Corp",
        role: "Senior Product Designer",
        research: {
          roleSummary:
            "Senior Product Designer role focused on AI-powered products, looking for someone with platform design experience and a track record of zero-to-one work.",
          company: "Acme Corp builds workflow automation tools for enterprises.",
          emphasis: [
            "Platform design and zero-to-one experience",
            "Agent products and AI-powered features",
            "Working with engineering teams",
          ],
          tone: "Professional but warm, focus on concrete examples",
          plan: [
            {
              id: "assistant",
              title: "Northstar Assistant",
              goal: "The guided coworker: it proposes a task, shows its work, and asks for review.",
              rationale: "The role is an AI product. This is the case study that matches. It earns its own step.",
              projectSlugs: ["northstar-assistant"],
            },
            {
              id: "note",
              title: "A note back",
              goal: "Ask them to email. No scheduling link.",
              rationale: "End on the posting's next step. Email is the ask. No second case study earned a step.",
            },
          ],
          agentInstructions:
            "Emphasize platform thinking and zero-to-one work. Lead with the featured case studies in the content. Focus on collaboration with engineering. Keep it conversational but show depth through specific examples.",
        },
      },
      plainInvite: {
        name: "John Doe",
        email: "john@startup.com",
        company: "Startup Inc",
        role: "Product Designer",
      },
    },
    backwardCompatibility:
      "Every visitor gets one continuous chat. A research package must include plan, with a rationale on every step. Omit research for a plain invite. That visitor gets a fallback plan whose titles name the case studies.",
    notes: [
      "Write the plan after assessing the portfolio against the role. Step count and order come from the evidence, not a fixed four.",
      "The rationale is for the chat agent. The visitor sees the title, and the goal on the current step.",
      "The plan guides the conversation but doesn't restrict it. The agent follows visitor questions.",
      "The last step should invite email contact. No Calendly or booking links.",
      "Plan titles show in the Personalized for you panel.",
    ],
  });
}

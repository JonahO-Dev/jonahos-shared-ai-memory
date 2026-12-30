// Optional tools for a separate recruiting CRM. The Worker checks the sign-in and the
// permission, then asks the CRM through a private binding. No CRM record is kept here.
import { z } from "zod";

const crmDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Date as YYYY-MM-DD");
const crmWords = (max, about) =>
  z.string().trim().min(1).max(max).describe(about);
const crmWhere = {
  firm: crmWords(120, "Firm name"),
  role: crmWords(
    160,
    "Role title, such as Software Engineering Intern or Investment Banking Analyst",
  ),
  office: crmWords(80, "City of the role"),
  team: crmWords(120, "Group, such as Platform or Restructuring"),
  division: crmWords(120, "Division, if it is stated apart from the group"),
  requisition: crmWords(80, "Requisition number, exactly as stated"),
  cycle: crmWords(80, "Recruiting year or cycle, such as Fall 2027"),
};
const crmSome = (o) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.optional()]));
const crmSource = crmWords(
  200,
  "Where this came from, such as this chat and the date",
);
const crmSaves = ["crm_log", "crm_answer"];
const crmSet = {
  crm_today: [
    "Recruiting items that need attention include top priorities with reasons, roles worth applying to, the next 14 days with overlaps, replies and promises due, introductions worth asking for, and open questions. Use it for any question about the user’s recruiting day, week, deadlines or interviews.",
    {},
  ],
  crm_questions: [
    "The open questions only the user can settle, urgent ones first, then a few routine ones. Small and quick. Pass since and day from the last answer to hear only whether anything is new. Ask one or two in the user’s own chat, in plain words, with the listed choices. Never answer one for the user or assume that something planned took place.",
    {
      since: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("The revision from the last answer"),
      day: crmDay.optional().describe("The as_of day from the last answer"),
      routine: z
        .number()
        .int()
        .min(1)
        .max(30)
        .optional()
        .describe("How many routine questions to include. The default is 5"),
    },
  ],
  crm_answer: [
    "Saves the user's own answer to one open question. Use the question's id. Pass choice with the exact words of a listed choice, or later with a future date when the user wants to be asked again, or words when none of the choices fits. Offers can only be decided on the website.",
    {
      question: crmWords(200, "The question's id"),
      choice: crmWords(
        200,
        "The listed choice the user picked, word for word",
      ).optional(),
      later: crmDay.optional(),
      words: crmWords(
        1000,
        "The user’s own answer, when no choice fits",
      ).optional(),
      source: crmSource,
    },
  ],
  crm_person: [
    "Everything the CRM knows about one person, ready for a call or a message: why the relationship is rated as it is, the last chat, what to bring up, the user’s news since they spoke, advice they gave, questions already asked at that firm, promises, introductions and past contact. Use it before preparing a chat or drafting a message.",
    { name: crmWords(120, "Name, or a record number such as C0001") },
  ],
  crm_find: [
    "Looks up a firm, or lists applications. With firm: the user’s applications there with status, latest step and next date, the people the user knows, the application limit, and ways in, each marked as recorded or only possible. Without firm: the roles in a cycle, with counts by status.",
    {
      firm: crmWhere.firm.optional(),
      status: z
        .enum([
          "planned",
          "submitted",
          "assessment",
          "interview",
          "offer",
          "rejected",
          "closed",
          "joined",
        ])
        .optional()
        .describe(
          "submitted means pending. joined is for programs and events the user takes part in",
        ),
      cycle: crmWhere.cycle.optional(),
    },
  ],
  crm_applied: [
    "Whether the user already applied. Compares the requisition number, office, group, division and cycle separately. Answers yes, no, unclear or unknown_firm, and sorts every role at the firm into exact, possible, firm or different, with the reason. Treat unclear as a question for the user. Also says how many applications the firm still allows. Use it before suggesting an application.",
    {
      firm: crmWhere.firm,
      ...crmSome({
        role: crmWhere.role,
        office: crmWhere.office,
        team: crmWhere.team,
        division: crmWhere.division,
        requisition: crmWhere.requisition,
        cycle: crmWhere.cycle,
      }),
    },
  ],
  crm_log: [
    "Saves one recruiting event that the user mentions: an application step, a chat, a message the user sent, a reply the user got, a note, or a task. Status, history and undo are handled for the user. Pass every detail that was stated (requisition, office, group, cycle) and leave out anything that was not. Never fill in a detail from another record. If the details do not all fit one saved record, nothing is changed and a question is saved instead: ask the user, then pass the user’s answer to crm_answer. It can record that an offer arrived, never that the user accepted or declined one. It never contacts anyone.",
    {
      event: z.enum(["stage", "chat", "sent", "reply", "note", "task"]),
      ...crmSome({
        ...crmWhere,
        person: crmWords(
          120,
          "Person the chat, message, reply or note is about",
        ),
      }),
      stage: z
        .enum([
          "registered",
          "submitted",
          "receipt",
          "assessment",
          "case",
          "interview",
          "offer",
          "rejected",
          "withdrawn",
        ])
        .optional()
        .describe("For a stage event. case is a standalone case study"),
      round: z
        .enum(["first", "second", "final", "other"])
        .optional()
        .describe(
          "For an interview, only if it is stated. A superday is a final round",
        ),
      state: z
        .enum(["invited", "scheduled", "done", "canceled"])
        .optional()
        .describe(
          "For an interview, assessment, case study or chat. invited: no date yet. done: only if it is stated that it took place or was finished. A date in the past is not proof",
        ),
      day: crmDay
        .optional()
        .describe(
          "The date of the event, as YYYY-MM-DD. Leave it out if it is not stated",
        ),
      channel: z
        .enum(["email", "linkedin", "in_person", "phone"])
        .optional()
        .describe("For a message the user sent. The default is email"),
      route: z
        .enum(["cold", "named", "introduction", "event", "existing"])
        .optional()
        .describe(
          "For a first message, only if the user says how it came about. named: the user mentioned someone they both know",
        ),
      note_kind: z
        .enum([
          "conversation",
          "advice",
          "personal",
          "asked",
          "next",
          "general",
        ])
        .optional()
        .describe(
          "For a note about a person. conversation: only if they talked or wrote, because it counts as contact. next: something to bring up next time",
        ),
      text: crmWords(
        3000,
        "What was said, the note, the task, or a short detail about the step. Summarize. Do not paste private emails.",
      ).optional(),
      source: crmSource,
    },
  ],
};
export function crmText(grant) {
  if (!["read", "save"].includes(grant.crm)) return "";
  return (
    "The optional recruiting CRM has separate permissions. Use its tools for current application facts. " +
    (grant.crm === "save"
      ? "Log only user-confirmed events once. "
      : "CRM is read-only. ")
  );
}
export function crmTools(server, env, grant) {
  if (grant.crm !== "read" && grant.crm !== "save") return;
  for (const [tool, [description, inputSchema]] of Object.entries(crmSet)) {
    const saves = crmSaves.includes(tool);
    if (saves && grant.crm !== "save") continue;
    server.registerTool(
      tool,
      {
        description,
        inputSchema,
        annotations: {
          readOnlyHint: !saves,
          destructiveHint: false,
          openWorldHint: false,
        },
      },
      async (args) => {
        try {
          const r = await env.CRM.call(tool.slice(4), args, grant.client);
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(r.ok ? r.data : { error: r.error }),
              },
            ],
            isError: !r.ok,
          };
        } catch {
          return {
            content: [
              {
                type: "text",
                text: "The CRM did not answer. Verify the outcome before retrying.",
              },
            ],
            isError: true,
          };
        }
      },
    );
  }
}

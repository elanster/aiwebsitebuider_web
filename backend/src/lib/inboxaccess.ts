import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { websiteRole, type SessionUser } from "./auth";

/* Who may read a website's enquiries (the form inbox), and where new-message emails go.
   - A Super Admin: every inbox.
   - A Website Admin: the inbox of each website they manage, once its draft is published as that website.
   - Editors do not: the messages hold visitors' personal details.
   The alert address is the draft's `source.notifyEmail` when the owner set one, else the email given in the AI brief. */

export type InboxDraft = { id: string; name: string; websiteId: string | null; notifyEmail: string; briefEmail: string; autoReplyOn: boolean; autoReplyText: string; formThanks: string };

export async function inboxDraft(id: string): Promise<InboxDraft | undefined> {
  const D = schema.siteDrafts;
  const [d] = await db.select({
    id: D.id, name: D.name, websiteId: D.websiteId,
    notifyEmail: sql<string>`coalesce(${D.source}->>'notifyEmail', '')`,
    briefEmail: sql<string>`coalesce(${D.source}->'brief'->>'email', '')`,
    autoReplyOn: sql<boolean>`coalesce((${D.source}->'autoReply'->>'on')::boolean, false)`,
    autoReplyText: sql<string>`coalesce(${D.source}->'autoReply'->>'text', '')`,
    formThanks: sql<string>`coalesce(${D.source}->>'formThanks', '')`,
  }).from(D).where(and(eq(D.id, id), isNull(D.deletedAt)));
  return d;
}

export async function canOpenInbox(user: SessionUser, d: Pick<InboxDraft, "websiteId">): Promise<boolean> {
  if (user.role === "SUPER_ADMIN") return true;
  if (!d.websiteId) return false;
  const role = await websiteRole(user, d.websiteId);
  return role === "WEBSITE_ADMIN" || role === "SUPER_ADMIN";
}

export const alertAddress = (d: Pick<InboxDraft, "notifyEmail" | "briefEmail">) => (d.notifyEmail || d.briefEmail || "").trim();

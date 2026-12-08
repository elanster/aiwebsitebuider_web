/* Email sending, through Resend's HTTP API (no extra package). Switched on by two settings on the server:
     RESEND_API_KEY  the API key from resend.com
     EMAIL_FROM      the sender, on a domain verified in Resend, e.g. "Elanster <forms@yourdomain.com>"
   Without them nothing is sent and the caller is told why, so the screen can say "email alerts are not set up". */

export type EmailResult = { sent: true; id: string } | { sent: false; reason: string };

export const emailReady = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;

export const validEmail = (s: string) => /^[^\s@<>"]{1,64}@[^\s@<>"]+\.[a-z]{2,}$/i.test(s.trim()) && s.trim().length <= 254;

/** Sends a plain-text email. Never throws: a failure comes back as { sent: false, reason }. */
export async function sendEmail(msg: { to: string; subject: string; text: string; replyTo?: string }, fetcher: typeof fetch = fetch): Promise<EmailResult> {
  if (!emailReady()) return { sent: false, reason: "Email is not set up on the server (RESEND_API_KEY and EMAIL_FROM)." };
  if (!validEmail(msg.to)) return { sent: false, reason: "The address to notify is not a valid email address." };
  const body: Record<string, unknown> = { from: process.env.EMAIL_FROM, to: [msg.to.trim()], subject: msg.subject.replace(/[\r\n]+/g, " ").slice(0, 200), text: msg.text.slice(0, 20_000) };
  if (msg.replyTo && validEmail(msg.replyTo)) body.reply_to = msg.replyTo.trim();
  try {
    const res = await fetcher("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { sent: false, reason: `The email service answered ${res.status}.` };
    const j = await res.json().catch(() => ({})) as { id?: string };
    return { sent: true, id: j.id ?? "" };
  } catch {
    return { sent: false, reason: "The email service could not be reached." };
  }
}

export const AUTO_REPLY_DEFAULT = "Thank you for your message. We have received it and will get back to you soon.";
/** The thank-you email a visitor gets after sending a form, when the owner switched it on. Replies go to the owner. */
export function autoReplyEmail(site: string, text: string, ownerEmail: string): { subject: string; text: string; replyTo?: string } {
  const body = (text || AUTO_REPLY_DEFAULT).replace(/\r\n/g, "\n").slice(0, 2000);
  return { subject: `Thank you for your message to ${site}`.slice(0, 150), text: `${body}\n\n${site}\n`, ...(ownerEmail && validEmail(ownerEmail) ? { replyTo: ownerEmail } : {}) };
}

/** The email text for a new form message: every field, one per line, and where it came from. */
export function formMessageEmail(site: string, page: string, fields: Record<string, string>): { subject: string; text: string; replyTo?: string } {
  const who = fields.name || fields.Name || fields.email || fields.Email || "Someone";
  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n");
  const replyTo = [fields.email, fields.Email, fields["e-mail"]].find((v) => v && validEmail(v));
  return {
    subject: `New message from your website: ${who}`.slice(0, 150),
    text: `${who} sent a message through ${site}${page ? ` (page ${page})` : ""}.\n\n${lines}\n\nYou can also read it in the CMS, in this website's Enquiries.${replyTo ? "\nReply to this email to answer them directly." : ""}\n`,
    ...(replyTo ? { replyTo } : {}),
  };
}

import type { DraftFile } from "@/db/schema";
import { admin, fail, json } from "@/lib/http";
import { loadDraft } from "@/lib/draftcache";
import { formEndpoint, testMark, wireForms } from "@/lib/forminbox";

type Ctx = { params: Promise<{ id: string }> };

/** "Test forms" in the editor's Preview (FRM-06): the pages with forms, wired as they will be when published, so a message sent
    in Preview really reaches this website's Enquiries. Each form carries a signed test mark: those messages are kept marked as
    tests and send no emails. A thank-you page is left out here, since Preview cannot leave the page it shows. */
export const GET = admin<Ctx>(async (req, c) => {
  const d = await loadDraft((await c.params).id); if (!d) return fail("Not found", 404);
  const files = d.files as DraftFile[];
  const w = wireForms(files, formEndpoint(d.id, new URL(req.url).origin), { test: testMark(d.id) });
  const pages = w.files.filter((f, i) => f !== files[i]).map((f) => ({ path: f.path, content: f.content }));
  return json({ pages, wired: w.wired, accountForms: w.accountForms });
}, { superOnly: true });

/* The builder's lessons (src/lib/lessons.ts): list them, approve one so it reaches later builds, or reject one.
   npx tsx scripts/lessons.ts                 list every lesson (candidates marked "ready to approve")
   npx tsx scripts/lessons.ts approve L003     the agents get this rule from the next build on
   npx tsx scripts/lessons.ts reject L004      never used */
import { readLessons, readyToApprove, setLesson } from "../src/lib/lessons";

const [cmd, id] = process.argv.slice(2);
if (cmd === "approve" || cmd === "reject") {
  if (!id) { console.error(`Give the lesson id: npx tsx scripts/lessons.ts ${cmd} L001`); process.exit(1); }
  console.log(setLesson(id, cmd === "approve") ? `${id} ${cmd === "approve" ? "approved: later builds use it" : "rejected"}.` : `No lesson ${id}.`);
} else {
  const ls = readLessons();
  if (!ls.length) console.log("No lessons yet. They are written by the visual check of each team build.");
  for (const l of ls) {
    const state = l.approved ? "APPROVED" : l.rejected ? "rejected" : readyToApprove(l) ? "ready to approve" : "candidate";
    console.log(`${l.id}  [${state}]  ${l.kind} / ${l.slot}  seen ${l.seen}x, helped ${l.helped}x, refs: ${l.refs.join(", ")}\n      ${l.rule}`);
  }
}

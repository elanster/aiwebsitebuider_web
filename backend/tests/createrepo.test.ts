import test from "node:test";
import assert from "node:assert/strict";
import { createRepo, GitError, gitProblem, repoName } from "../src/lib/github";

// a fake GitHub: no real repository is ever created by these tests
type Call = { url: string; body: Record<string, unknown> };
function fakeGitHub(answer: (c: Call, n: number) => { status: number; json?: unknown }) {
  const calls: Call[] = []; const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const c = { url: String(url), body: JSON.parse(String(init.body ?? "{}")) }; calls.push(c);
    const a = answer(c, calls.length); return new Response(JSON.stringify(a.json ?? {}), { status: a.status });
  }) as typeof fetch;
  return { calls, done: () => { globalThis.fetch = real; } };
}
process.env.GITHUB_TOKEN = "test-token"; process.env.GITHUB_API = "https://github.invalid";

test("repository names come from the website's name", () => {
  assert.equal(repoName("Sunrise Bakery"), "sunrise-bakery");
  assert.equal(repoName("Café & Co. — Nagercoil!"), "cafe-co-nagercoil");
  assert.equal(repoName("!!!"), "website");
});

test("a private repository with a README is made under the token's account", async () => {
  delete process.env.GITHUB_OWNER; delete process.env.GITHUB_NEW_REPO_PRIVATE;
  const g = fakeGitHub(() => ({ status: 201, json: { full_name: "someone/sunrise-bakery", default_branch: "main" } }));
  try {
    assert.deepEqual(await createRepo("sunrise-bakery", "Website"), { repo: "someone/sunrise-bakery", branch: "main" });
    assert.equal(g.calls[0].url, "https://github.invalid/user/repos");
    assert.equal(g.calls[0].body.private, true); assert.equal(g.calls[0].body.auto_init, true);
  } finally { g.done(); }
});

test("a taken name gets -2, and an organisation can be the owner", async () => {
  process.env.GITHUB_OWNER = "elanster-sites";
  const g = fakeGitHub((_c, n) => (n === 1 ? { status: 422 } : { status: 201, json: { full_name: "elanster-sites/glow-2" } }));
  try {
    assert.equal((await createRepo("glow")).repo, "elanster-sites/glow-2");
    assert.equal(g.calls[0].url, "https://github.invalid/orgs/elanster-sites/repos"); assert.equal(g.calls[1].body.name, "glow-2");
  } finally { g.done(); delete process.env.GITHUB_OWNER; }
});

test("a token without permission gives a plain message", async () => {
  const g = fakeGitHub(() => ({ status: 403 }));
  try {
    await assert.rejects(createRepo("glow"), (e: unknown) => e instanceof GitError && /not allowed to create repositories/i.test(gitProblem(e).message));
  } finally { g.done(); }
});

import { createHash } from "node:crypto";

/* A very small GitHub client: read a file, and write several files as ONE commit (no force-push, ever).
   The token comes from the environment (GITHUB_TOKEN) and is never logged, stored or put in an error message. */

const api = () => (process.env.GITHUB_API || "https://api.github.com").replace(/\/+$/, "");
export const hasToken = () => !!process.env.GITHUB_TOKEN;
export const validRepo = (r: string) => /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(r);
export const validBranch = (b: string) => /^[A-Za-z0-9_./-]{1,100}$/.test(b) && !b.includes("..") && !b.startsWith("/") && !b.endsWith("/");

export class GitError extends Error { constructor(msg: string, public status = 0) { super(msg); } }

/** What a GitHub failure means for the person publishing, in plain words, with what to do next. Never the raw GitHub reply. */
export function gitProblem(e: GitError): { message: string; status: number } {
  const m = e.message || "";
  if (/GITHUB_TOKEN is not set/i.test(m)) return { message: "Publishing to GitHub is not set up on this CMS yet. Ask the person who manages the CMS to add a GitHub access token.", status: 503 };
  if (/not allowed to create repositories/i.test(m)) return { message: "The CMS's GitHub access token is not allowed to create repositories. Ask the person who manages the CMS to give it that permission, or type the name of an empty repository you made yourself.", status: 502 };
  if (/every name tried is already taken/i.test(m)) return { message: "A repository with this website's name already exists on GitHub. Give the website another short name, or type the name of an empty repository.", status: 409 };
  if (e.status === 401) return { message: "GitHub did not accept the CMS's access token. It may have expired: ask the person who manages the CMS to renew it, then try again.", status: 502 };
  if (e.status === 403) return { message: "GitHub refused to let the CMS write to this repository. Check that the access token is allowed to change it, then try again.", status: 502 };
  if (e.status === 404) return { message: "The GitHub repository was not found. Check its name (owner/name) and that the CMS's access token can see it.", status: 404 };
  if (e.status === 409 || e.status === 422 || /branch changed/i.test(m)) return { message: "The website's files changed on GitHub while publishing. Nothing was lost: please try again.", status: 409 };
  return { message: "GitHub could not be reached just now. Nothing was changed: please try again in a minute.", status: 502 };
}

async function call(path: string, init: RequestInit & { raw?: boolean } = {}) {
  const token = process.env.GITHUB_TOKEN; if (!token) throw new GitError("GITHUB_TOKEN is not set on the server");
  let res: Response;
  try {
    res = await fetch(api() + path, {
      ...init, cache: "no-store", signal: AbortSignal.timeout(25_000),
      headers: { Authorization: `Bearer ${token}`, Accept: init.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "elanster-cms", ...(init.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch { throw new GitError("Could not reach GitHub"); }
  return res;
}
async function fail(res: Response, what: string): Promise<never> {
  const hint = res.status === 401 ? "The GitHub token is wrong or expired" : res.status === 403 ? "The GitHub token is not allowed to do this (or a rate limit was hit)"
    : res.status === 404 ? "Repository or branch not found, or the token cannot see it" : res.status === 422 ? "GitHub refused the change" : `GitHub answered ${res.status}`;
  throw new GitError(`${what}: ${hint}`, res.status);
}

/** A repository name GitHub accepts, from a website's name ("Sunrise Bakery" → "sunrise-bakery"). */
export const repoName = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 80) || "website";

/** Creates a new repository for a website, so the person publishing never has to make one on GitHub first. It is made under
    GITHUB_OWNER when that names an organisation, otherwise under the token's own account; private unless GITHUB_NEW_REPO_PRIVATE=0.
    It starts with a README (so it has a branch to write to). A name already taken gets -2, -3… Returns "owner/name" and its branch. */
export async function createRepo(name: string, description = ""): Promise<{ repo: string; branch: string }> {
  const org = process.env.GITHUB_OWNER?.trim(); const base = repoName(name);
  for (let i = 1; i <= 6; i++) {
    const n = i === 1 ? base : `${base}-${i}`;
    const res = await call(org ? `/orgs/${encodeURIComponent(org)}/repos` : "/user/repos", { method: "POST",
      body: JSON.stringify({ name: n, description: description.slice(0, 300), private: process.env.GITHUB_NEW_REPO_PRIVATE !== "0", auto_init: true, has_issues: false, has_wiki: false, has_projects: false }) });
    if (res.ok) { const r = await res.json() as { full_name: string; default_branch?: string }; return { repo: r.full_name, branch: r.default_branch || "main" }; }
    if (res.status === 422) continue;   // the name is taken: try the next one
    if (res.status === 403 || res.status === 404) throw new GitError("Creating the repository: the GitHub token is not allowed to create repositories", res.status === 404 ? 403 : res.status);
    return fail(res, "Creating the repository");
  }
  throw new GitError("Creating the repository: every name tried is already taken", 422);
}

/** The branch of a repository just created: GitHub writes the first commit a moment after answering, so it is asked a few times. */
export async function waitForHead(repo: string, branch: string, tries = 6, waitMs = 1500) {
  for (let i = 1; ; i++) {
    try { return await getHead(repo, branch); }
    catch (e) { if (i >= tries || !(e instanceof GitError) || ![404, 409].includes(e.status)) throw e; await new Promise((r) => setTimeout(r, waitMs)); }
  }
}

/** Git's own hash of a file, so a file can be compared with what is in the repo without downloading it twice. */
export const blobSha = (b: Buffer) => createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");

export async function getHead(repo: string, branch: string) {
  const res = await call(`/repos/${repo}/git/ref/heads/${encodeURIComponent(branch).replace(/%2F/g, "/")}`);
  if (!res.ok) return fail(res, "Reading the branch");
  const ref = await res.json() as { object: { sha: string } };
  const c = await call(`/repos/${repo}/git/commits/${ref.object.sha}`);
  if (!c.ok) return fail(c, "Reading the latest commit");
  const commit = await c.json() as { tree: { sha: string } };
  return { commit: ref.object.sha, tree: commit.tree.sha };
}

/** The file's bytes at that commit, or null when it does not exist. */
export async function readFile(repo: string, path: string, ref: string): Promise<Buffer | null> {
  const res = await call(`/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${ref}`, { raw: true });
  if (res.status === 404) return null;
  if (!res.ok) return fail(res, `Reading ${path}`);
  return Buffer.from(await res.arrayBuffer());
}

export type FileChange = { path: string; content: Buffer | null };   // null = delete

/** One commit with all the changes. Fails (without force) if the branch moved meanwhile, so nothing of anyone else is overwritten. */
export async function commitFiles(repo: string, branch: string, base: { commit: string; tree: string }, files: FileChange[], message: string) {
  type Item = { path: string; mode: "100644"; type: "blob"; sha?: string | null; content?: string };
  const tree: Item[] = new Array(files.length);
  const isText = (b: Buffer) => { const s = b.toString("utf8"); return !s.includes("\uFFFD") && !b.includes(0) ? s : null; };
  let next = 0;
  const worker = async () => { for (let i = next++; i < files.length; i = next++) {
    const f = files[i];
    if (f.content === null) { tree[i] = { path: f.path, mode: "100644", type: "blob", sha: null }; continue; }
    const text = /\.(html?|xml|txt|css|js|json|svg)$/i.test(f.path) ? isText(f.content) : null;
    if (text !== null) { tree[i] = { path: f.path, mode: "100644", type: "blob", content: text }; continue; }   // no extra call for text files
    const b = await call(`/repos/${repo}/git/blobs`, { method: "POST", body: JSON.stringify({ content: f.content.toString("base64"), encoding: "base64" }) });
    if (!b.ok) return fail(b, `Uploading ${f.path}`);
    tree[i] = { path: f.path, mode: "100644", type: "blob", sha: ((await b.json()) as { sha: string }).sha };
  } };
  await Promise.all(Array.from({ length: Math.min(6, files.length) }, worker));
  const t = await call(`/repos/${repo}/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: base.tree, tree }) });
  if (!t.ok) return fail(t, "Building the commit");
  const c = await call(`/repos/${repo}/git/commits`, { method: "POST", body: JSON.stringify({ message, tree: ((await t.json()) as { sha: string }).sha, parents: [base.commit] }) });
  if (!c.ok) return fail(c, "Creating the commit");
  const sha = ((await c.json()) as { sha: string }).sha;
  const r = await call(`/repos/${repo}/git/refs/heads/${encodeURIComponent(branch).replace(/%2F/g, "/")}`, { method: "PATCH", body: JSON.stringify({ sha, force: false }) });
  if (!r.ok) { if (r.status === 422) throw new GitError("The branch changed while publishing", 422); return fail(r, "Updating the branch"); }
  return sha;
}

/** Every file in the repo at that tree (path + Git hash). */
export async function listTree(repo: string, tree: string): Promise<{ path: string; sha: string; size: number }[]> {
  const res = await call(`/repos/${repo}/git/trees/${tree}?recursive=1`);
  if (!res.ok) return fail(res, "Reading the file list");
  const j = await res.json() as { tree: { path: string; type: string; sha: string; size?: number }[]; truncated?: boolean };
  return j.tree.filter((t) => t.type === "blob").map((t) => ({ path: t.path, sha: t.sha, size: t.size ?? 0 }));
}

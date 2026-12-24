import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import run from "../sponsor/api/run.mjs";
const code = randomUUID(),
  key = randomUUID(),
  origin = "https://example.org";
Object.assign(process.env, {
  PROJECT_OPENROUTER_KEY: key,
  PROJECT_PASS: code,
  PROJECT_LIMIT_USD: "5",
  GITZEC_ORIGIN: origin,
  PROJECT_REPO: "example/project",
  PROJECT_ISSUES: "7,9",
});
let hits = 0;
let data = { limit: 4, limit_remaining: 2, include_byok_in_limit: true };
global.fetch = async (url, options) => {
  assert.equal(options.headers.Authorization, "Bearer " + key);
  if (url.endsWith("/key")) return Response.json({ data });
  hits++;
  const req = JSON.parse(options.body);
  assert.equal(req.max_tokens, 1800);
  assert.equal(req.messages[1].role, "user");
  return Response.json({
    model: req.model,
    choices: [{ message: { content: "ok" } }],
    usage: { total_tokens: 1 },
  });
};
async function test(status, change = {}, access = code) {
  const body = {
    model: "openai/gpt-5.4-mini",
    repo: "example/project",
    issue: 7,
    prompt: "You are the Reviewer for a public software issue. Test",
    ...change,
  };
  const result = await run(
    {
      headers: {
        origin,
        authorization: "Bearer " + access,
        "content-type": "application/json",
      },
      method: "POST",
      body,
    },
    {
      setHeader() {},
      status(n) {
        assert.equal(n, status);
        return this;
      },
      json(data) {
        return data;
      },
    },
  );
  assert(!JSON.stringify(result).includes(key));
}
await test(401, {}, "wrong");
await test(403, { repo: "other/repo" });
await test(403, { issue: 1 });
await test(400, { model: "unknown" });
await test(413, {
  prompt: "You are the Scout for a public software issue." + "a".repeat(43000),
});
await test(200);
for (const extra of [
  { limit: null },
  { limit: 50 },
  { limit_remaining: 0 },
  { limit_reset: "daily" },
  { include_byok_in_limit: false },
]) {
  const prior = data;
  data = { ...data, ...extra };
  await test(402);
  data = prior;
}
assert.equal(hits, 1);
console.log(
  "Sponsor isolation, key limits and allowlist passed. No charged requests.",
);

import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
assert.equal(process.env.RHH_APP_MODE, "staging");
assert.equal(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://xjecnuebalmmblowmtks.supabase.co",
);
const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  },
);
const live = process.argv.includes("--live");
const localOrigin = "http://127.0.0.1:3230";
const serverSecrets = [
  process.env.GEOAPIFY_API_KEY,
  process.env.RHH_LOCATION_GATEWAY_KEY,
].filter(Boolean);
function checkNoSecrets(text) {
  for (const secret of serverSecrets)
    if (text.includes(secret))
      throw new Error("Server secret found in response.");
}
if (live && serverSecrets.length !== 2)
  throw new Error(
    "Configure both server-only location keys before live testing.",
  );
let checks = 0;
const publicResult = await client.rpc("rhh_directory_search", { filters: {} });
assert.equal(
  publicResult.error,
  null,
  "Public RPC should be usable anonymously",
);
assert(Array.isArray(publicResult.data.profiles));
assert(publicResult.data.profiles.length <= 6);
checks++;
assert.doesNotMatch(
  JSON.stringify(publicResult.data),
  /owner_id|ownerId|internalNotes|moderation_note|sb_secret_|objectPath/,
);
checks++;
for (const filters of [
  { sort: "nearest" },
  { radius: 9 },
  { page: 0 },
  { latitude: 90, longitude: 180 },
  { place: "00000000-0000-4000-8000-000000000001" },
]) {
  assert((await client.rpc("rhh_directory_search", { filters })).error);
  checks++;
}
assert(
  (await client.rpc("rhh_member_location", { payload: { action: "get" } }))
    .error,
);
checks++;
assert(
  (
    await client.rpc("rhh_member_location", {
      payload: { action: "save", place: null, version: 1, ownerId: "forged" },
    })
  ).error,
);
checks++;
assert(
  (
    await client.rpc("rhh_geocoding", {
      gateway: "forged",
      operation: "begin",
      payload: {},
    })
  ).error,
);
checks++;
console.log(
  `PASS: ${checks} real anonymous hosted checks, public total ${publicResult.data.total}; no provider request, location/ownership write or test identity created.`,
);
for (const path of [
  "/",
  "/directory",
  "/directory?location=00501",
  "/directory?latitude=91&longitude=181",
]) {
  const r = await fetch("http://127.0.0.1:3230" + path);
  assert.equal(r.status, 200);
  const text = await r.text();
  checkNoSecrets(text);
  assert.doesNotMatch(
    text,
    /sb_secret_|GEOAPIFY_API_KEY|RHH_LOCATION_GATEWAY_KEY|rhh_private\.geocode/,
  );
}
const denied = await fetch("http://127.0.0.1:3230/api/member/location");
assert.equal(denied.status, 401);
assert.match(denied.headers.get("cache-control"), /private.*no-store/);
async function lookup(query, origin = localOrigin) {
  const response = await fetch(localOrigin + "/api/locations", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(30000),
  });
  assert.match(response.headers.get("cache-control"), /private.*no-store/);
  const text = await response.text();
  checkNoSecrets(text);
  return { status: response.status, body: JSON.parse(text) };
}
if (live) {
  const city = await lookup("Boston, MA");
  assert.equal(city.status, 200);
  assert(
    city.body.places.some(
      (p) => p.city === "Boston" && p.state === "MA" && p.kind === "city",
    ),
  );
  const zip = await lookup("02108");
  assert.equal(zip.status, 200);
  const place = zip.body.places.find(
    (p) => p.zip === "02108" && p.state === "MA" && p.kind === "postcode",
  );
  assert(
    place,
    "Expected the leading-zero ZIP to resolve to a saved candidate.",
  );
  assert.deepEqual(
    await lookup("02108"),
    zip,
    "Repeat lookup should reuse the saved candidates and IDs.",
  );
  const ambiguous = await lookup("Springfield");
  assert.equal(ambiguous.status, 200);
  assert(new Set(ambiguous.body.places.map((p) => p.state)).size > 1);
  assert.equal(
    (await lookup("Boston, MA", "https://untrusted.invalid")).status,
    403,
  );
  const search = await client.rpc("rhh_directory_search", {
    filters: { place: place.id, radius: 25, sort: "nearest" },
  });
  assert.equal(search.error, null);
  assert.equal(search.data.origin.id, place.id);
  console.log(
    "PASS: six live checks for city, leading-zero ZIP, repeat lookup, multiple city matches, origin protection and saved-center radius search.",
  );
} else {
  const missing = await lookup("00501");
  assert.equal(missing.status, 503);
  assert.match(missing.body.error, /not available yet/);
}
const worker = await fetch("http://127.0.0.1:3230/api/map-worker");
assert.equal(worker.status, 200);
assert.match(worker.headers.get("content-type"), /javascript/);
console.log(
  `PASS: ${live ? "six" : "seven"} anonymous local website/private-cache/worker checks.`,
);

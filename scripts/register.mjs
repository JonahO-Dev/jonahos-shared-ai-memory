// Manual Gemini fallback. This is an explicit remote action, never part of CI.
import { createInterface } from "node:readline/promises";
const tty = createInterface({ input: process.stdin, output: process.stdout });
try {
  const raw = (
    await tty.question("Your own deployed Worker origin (https, no path): ")
  ).trim();
  const u = new URL(raw);
  if (u.protocol !== "https:" || u.origin !== raw.replace(/\/$/, ""))
    throw Error("Enter only your own HTTPS origin.");
  const redirect = (await tty.question("Exact Gemini redirect URI: ")).trim();
  if (
    !/^https:\/\/oauth-redirect\.googleusercontent\.com\/[ra]\/[A-Za-z0-9._~-]+$/.test(
      redirect,
    )
  )
    throw Error(
      "Unsupported Gemini callback. Check the current provider documentation.",
    );
  const answer = await tty.question(
    "Register a Gemini OAuth client at " +
      u.origin +
      "? Type register to continue: ",
  );
  if (answer !== "register") throw Error("No request made.");
  const r = await fetch(u.origin + "/register", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: "Gemini",
      redirect_uris: [redirect],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  });
  if (!r.ok) throw Error("Registration failed (HTTP " + r.status + ").");
  const { client_id, client_secret } = await r.json();
  if (!client_id || !client_secret)
    throw Error(
      "Registration did not provide both values. Do not substitute the owner key.",
    );
  console.log("Private values for Gemini only. Clear your terminal after use.");
  console.log("Client ID", client_id);
  console.log("Client secret", client_secret);
} finally {
  tty.close();
}

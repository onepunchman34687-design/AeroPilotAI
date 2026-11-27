import "dotenv/config";

const BASE = "http://127.0.0.1:5000";
const question = process.argv[2] ?? "Which flights are delayed right now?";

const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "ops@aeropilot.ai", password: "Ops@123" }),
});
const auth = await login.json();
if (!auth.token) {
  console.log("LOGIN FAILED", JSON.stringify(auth).slice(0, 300));
  process.exit(1);
}

const started = Date.now();
const res = await fetch(`${BASE}/api/chat`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
  body: JSON.stringify({ message: question }),
});
console.log("status:", res.status, res.headers.get("content-type"), "| question:", question);

const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
const seen = { start: 0, status: [], tokenChunks: 0, action: 0, done: 0, error: 0 };
let text = "";
let pendingId = "";

while (true) {
  const { value, done } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  const frames = buffer.split("\n\n");
  buffer = frames.pop() ?? "";
  for (const frame of frames) {
    const line = frame.trim();
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (payload === "[DONE]") continue;
    let event;
    try {
      event = JSON.parse(payload);
    } catch {
      console.log("unparsed frame:", payload.slice(0, 120));
      continue;
    }
    if (event.type === "start") seen.start += 1;
    else if (event.type === "status") seen.status.push(event.tool);
    else if (event.type === "token") {
      seen.tokenChunks += 1;
      text += event.text;
    } else if (event.type === "action") {
      seen.action += 1;
      pendingId = event.action.id;
      console.log("ACTION CARD:", event.action.tool, "|", event.action.summary);
    } else if (event.type === "done") seen.done += 1;
    else if (event.type === "error") {
      seen.error += 1;
      console.log("ERROR EVENT:", event.message.slice(0, 500));
    }
  }
}

console.log("events:", JSON.stringify(seen), "| ms:", Date.now() - started);
console.log("--- reply ---");
console.log(text.trim() || "(empty)");

if (pendingId && process.env.REJECT_ACTION) {
  const rejected = await fetch(`${BASE}/api/chat/actions/${pendingId}/reject`, {
    method: "POST",
    headers: { Authorization: `Bearer ${auth.token}` },
  });
  console.log("reject ->", rejected.status, (await rejected.text()).slice(0, 200));
}

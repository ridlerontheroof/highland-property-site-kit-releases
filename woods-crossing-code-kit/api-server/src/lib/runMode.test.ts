import "../test/env";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { once } from "node:events";
import { it } from "node:test";

const { appfolioWritesAllowed, liveRun, listingsBase, mailRoute } = await import("./runMode");
const { sendRawEmail } = await import("./mailer");
const published = { REPLIT_DEPLOYMENT: "1", NODE_ENV: "production" };

it("only a published, production, non-preview site is live", () => {
  assert.equal(liveRun(published), true);
  for (const change of [{ REPLIT_DEPLOYMENT: undefined }, { NODE_ENV: "development" }, { SITE_MODE: "preview" }, { KIT_ACCEPTANCE_MODE: "1" }, { KIT_TEST_RUN: "1" }]) {
    assert.equal(liveRun({ ...published, ...change }), false, JSON.stringify(change));
  }
});

it("guard: a preview or test run holds mail and writes, and only a stand-in on this computer is honoured", async () => {
  delete process.env.MAIL_STANDIN_SMTP;
  await assert.rejects(sendRawEmail("Subject: x\r\n\r\nx", "a@example.invalid"), /Email is held/);
  assert.deepEqual(mailRoute({ MAIL_STANDIN_SMTP: "smtp.gmail.com:465" }), { kind: "held" });
  assert.deepEqual(mailRoute({ MAIL_STANDIN_SMTP: "127.0.0.1:2525" }), { kind: "stand-in", host: "127.0.0.1", port: 2525 });
  assert.equal(appfolioWritesAllowed({ APPFOLIO_STANDIN: "http://example.com:80" }), false);
  assert.equal(listingsBase("acme", { APPFOLIO_STANDIN: "http://127.0.0.1:8" }), "http://127.0.0.1:8/listings");
  assert.equal(listingsBase("acme", { ...published, APPFOLIO_STANDIN: "http://127.0.0.1:8" }), "https://acme.appfolio.com/listings");
});

it("sends to a mail stand-in on this computer", async () => {
  const received: string[] = [];
  const stand = createServer((socket) => {
    let data = false;
    socket.write("220 stand-in\r\n");
    socket.on("data", (chunk) => {
      const text = chunk.toString();
      if (data) { received.push(text); if (text.includes("\r\n.\r\n")) { data = false; socket.write("250 ok\r\n"); } return; }
      if (text.startsWith("DATA")) { data = true; socket.write("354 go\r\n"); } else if (text.startsWith("QUIT")) socket.end("221 bye\r\n"); else socket.write("250 ok\r\n");
    });
  }).listen(0, "127.0.0.1");
  await once(stand, "listening");
  process.env.MAIL_STANDIN_SMTP = `127.0.0.1:${(stand.address() as { port: number }).port}`;
  try {
    await sendRawEmail("Subject: stand-in check\r\n\r\nhello", "a@example.invalid");
    assert.match(received.join(""), /stand-in check/);
  } finally {
    stand.close();
  }
});

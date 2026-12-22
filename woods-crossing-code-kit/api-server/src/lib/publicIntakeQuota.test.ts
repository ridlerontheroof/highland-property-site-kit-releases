import "../test/env";
import assert from "node:assert/strict";
import { it } from "node:test";
import { configureDatabaseForTests } from "@workspace/db";
import type { Request, Response } from "express";

const { admitPublicIntake } = await import("./publicIntakeQuota");

/** Postgres returns no row when the counter is already at its limit. */
async function admit(rows: object[] | Error) {
  const queries: string[] = [];
  configureDatabaseForTests({
    query: async (query: { text: string }) => {
      queries.push(query.text);
      if (rows instanceof Error) throw rows;
      return { rows, rowCount: rows.length };
    },
  } as unknown as Parameters<typeof configureDatabaseForTests>[0]);
  const sent = { status: 200, body: null as unknown, retryAfter: 0 };
  const res = {
    set(_name: string, value: string) { sent.retryAfter = Number(value); return res; },
    status(code: number) { sent.status = code; return res; },
    json(body: unknown) { sent.body = body; return res; },
  };
  const log = { warn() {}, error() {} };
  const admitted = await admitPublicIntake({ log } as unknown as Request, res as unknown as Response, "booking");
  return { admitted, queries, ...sent };
}

it("lets a request through with one atomic count", async () => {
  const { admitted, queries } = await admit([{ count: 1 }]);
  assert.equal(admitted, true);
  assert.equal(queries.length, 1);
  assert.match(queries[0], /ON CONFLICT/);
});

it("refuses a request over the daily limit and says when to come back", async () => {
  const { admitted, status, body, retryAfter } = await admit([]);
  assert.equal(admitted, false);
  assert.equal(status, 429);
  assert.deepEqual(body, { error: "intake_quota_reached" });
  assert.ok(retryAfter > 0 && retryAfter <= 86_400);
});

it("refuses the request when the shared counter cannot be read", async () => {
  const { admitted, status, body } = await admit(new Error("database down"));
  assert.equal(admitted, false);
  assert.equal(status, 503);
  assert.deepEqual(body, { error: "intake_quota_unavailable" });
});

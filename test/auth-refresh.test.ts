import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { AccountPool } from "../src/auth.js";

test("concurrent account selection refreshes one credential exactly once", async () => {
  const root = mkdtempSync(join(tmpdir(), "cursor2api-auth-"));
  const file = join(root, "accounts.json");
  writeFileSync(
    file,
    JSON.stringify([
      {
        label: "acceptance",
        accessToken: "expired-access",
        refreshToken: "refresh-token",
        expiresAt: "2000-01-01T00:00:00.000Z",
      },
    ]),
    { mode: 0o600 },
  );
  let refreshes = 0;
  const pool = new AccountPool(file, () => {}, undefined, async () => {
    refreshes += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { accessToken: "fresh-access", refreshToken: "fresh-refresh" };
  });

  try {
    const accounts = await Promise.all(Array.from({ length: 8 }, () => pool.next()));
    assert.equal(refreshes, 1);
    assert.deepEqual(new Set(accounts.map((account) => account.accessToken)), new Set(["fresh-access"]));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

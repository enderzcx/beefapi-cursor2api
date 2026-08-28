import assert from "node:assert/strict";
import test from "node:test";

import type { Config } from "../src/config.js";
import { buildTurnInput } from "../src/openai/translate.js";

const config = {
  systemAsHistory: true,
} as Config;

test("system and developer instructions stay out of ordinary conversation history", () => {
  const input = buildTurnInput(
    {
      messages: [
        { role: "system", content: "system contract" },
        { role: "developer", content: "developer contract" },
        { role: "user", content: "active request" },
      ],
    },
    config,
  );

  assert.deepEqual(input.systemRules, ["system contract", "developer contract"]);
  assert.deepEqual(input.rootMessages, []);
  assert.equal(input.userText, "active request");
});

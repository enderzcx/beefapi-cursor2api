import assert from "node:assert/strict";
import * as http2 from "node:http2";
import test from "node:test";

import type { Config } from "../src/config.js";
import { AgentServerMessage } from "../src/cursor/proto.js";
import { runTurn } from "../src/cursor/session.js";

function connectFrame(payload: Uint8Array, flag = 0): Buffer {
  const header = Buffer.alloc(5);
  header[0] = flag;
  header.writeUInt32BE(payload.length, 1);
  return Buffer.concat([header, Buffer.from(payload)]);
}

function config(baseUrl: string): Config {
  return {
    host: "127.0.0.1",
    port: 0,
    apiKey: undefined,
    cursorBaseUrl: baseUrl,
    proxyUrl: undefined,
    clientVersion: "test-client",
    allowedNativeTools: ["mcp_tool_call"],
    modelPrefix: "cursor-",
    authFile: "unused.json",
    requestTimeoutMs: 2_000,
    systemAsHistory: true,
    continuationPrompt: "Continue.",
    logRequests: false,
  };
}

test("a Connect error after turnEnded remains a failed turn", async () => {
  const upstream = http2.createServer();
  upstream.on("stream", (stream) => {
    stream.respond({ ":status": 200, "content-type": "application/connect+proto" });
    stream.once("data", () => {
      const turnEnded = AgentServerMessage.encode(
        AgentServerMessage.create({ interactionUpdate: { turnEnded: {} } }),
      ).finish();
      stream.write(connectFrame(turnEnded));
      const trailer = Buffer.from(
        JSON.stringify({ error: { code: "internal", message: "late terminal failure" } }),
      );
      setTimeout(() => stream.end(connectFrame(trailer, 0x02)), 5);
    });
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  const address = upstream.address();
  assert(address && typeof address === "object");

  try {
    const events = [];
    for await (const event of runTurn({
      token: "test-token",
      model: "test-model",
      rootMessages: [],
      systemRules: [],
      userText: "hello",
      tools: [],
      config: config(`http://127.0.0.1:${address.port}`),
    })) {
      events.push(event);
    }
    assert.deepEqual(events.at(-1), {
      type: "done",
      reason: "error",
      error: "internal: late terminal failure",
    });
  } finally {
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  }
});

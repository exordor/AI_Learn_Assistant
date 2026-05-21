import assert from "node:assert/strict";
import test from "node:test";

import { createModelConfig, OpenAICompatibleChatClient } from "../src/learn/model-client.js";

test("requires AI_API_KEY for real model calls", () => {
  assert.throws(
    () => createModelConfig({ env: { AI_BASE_URL: "http://localhost:9999" } }),
    /AI_API_KEY/
  );
});

test("uses OpenAI-compatible chat completions format", async () => {
  const calls = [];
  const client = new OpenAICompatibleChatClient({
    config: {
      baseUrl: "http://model.local/v1",
      apiKey: "secret",
      chatModel: "glm-5v-turbo"
    },
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        statusText: "OK",
        async json() {
          return { choices: [{ message: { content: "回答\n\n补充说明：无" } }] };
        }
      };
    }
  });

  const answer = await client.complete([{ role: "user", content: "hello" }]);

  assert.equal(answer, "回答\n\n补充说明：无");
  assert.equal(calls[0].url, "http://model.local/v1/chat/completions");
  assert.equal(calls[0].options.headers.authorization, "Bearer secret");
  assert.equal(JSON.parse(calls[0].options.body).model, "glm-5v-turbo");
});

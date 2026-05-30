const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_CHAT_MODEL = "glm-5v-turbo";

// Legacy optional model client. The default exporter, MCP server, CLI, and
// dashboard do not require or initiate model calls.
export function createModelConfig({ env = process.env } = {}) {
  const apiKey = env.AI_API_KEY || "";
  if (!apiKey.trim()) {
    throw new Error("AI_API_KEY is required for AI answers. Set AI_API_KEY before calling /api/ask.");
  }

  return {
    baseUrl: normalizeBaseUrl(env.AI_BASE_URL || DEFAULT_BASE_URL),
    apiKey,
    chatModel: env.AI_CHAT_MODEL || DEFAULT_CHAT_MODEL
  };
}

export class OpenAICompatibleChatClient {
  constructor({ config, fetchImpl = globalThis.fetch }) {
    if (!config) throw new Error("OpenAICompatibleChatClient requires config");
    if (!fetchImpl) throw new Error("OpenAICompatibleChatClient requires fetch");
    this.config = {
      ...config,
      baseUrl: normalizeBaseUrl(config.baseUrl)
    };
    this.fetch = fetchImpl;
  }

  async complete(messages) {
    const response = await this.fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.chatModel,
        messages,
        temperature: 0.2
      })
    });

    if (!response.ok) {
      throw new Error(`Chat completion failed with ${response.status} ${response.statusText}`);
    }

    const json = await response.json();
    const content = json?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      throw new Error("Chat completion response did not include choices[0].message.content");
    }
    return content;
  }
}

function normalizeBaseUrl(value) {
  return String(value || DEFAULT_BASE_URL).replace(/\/+$/g, "");
}

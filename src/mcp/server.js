import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { createLearningContext } from "../learn/context-tools.js";

export async function createLearningMcpServer(options = {}) {
  const context = await createLearningContext({ migrate: false, ...options });
  const server = new McpServer({
    name: "ai-learn-assistant",
    version: "0.1.0"
  });

  registerJsonTool(
    server,
    "book_info",
    {
      title: "Book Info",
      description: "Return metadata, storage paths, chapter list, and package counts for the active exported book.",
      inputSchema: {}
    },
    async () => context.bookInfo()
  );

  registerJsonTool(
    server,
    "search_chunks",
    {
      title: "Search Chunks",
      description: "Run local keyword retrieval over chunks.jsonl and return citation-ready chunks plus evidence quality.",
      inputSchema: {
        query: z.string().describe("Keyword query to search within the active book package."),
        limit: z.number().int().positive().max(50).optional().describe("Maximum number of chunks to return. Default: 8.")
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false
      }
    },
    async (args) => context.searchChunks(args)
  );

  registerJsonTool(
    server,
    "get_chunk",
    {
      title: "Get Chunk",
      description: "Fetch one full source chunk by chunk_id or by chapter/chunk index.",
      inputSchema: {
        chunk_id: z.string().optional().describe("Stable chunk id from chunks.jsonl or search_chunks."),
        id: z.string().optional().describe("Alias for chunk_id."),
        chapter_id: z.string().optional().describe("Optional chapter id for chunk_index lookup."),
        chapter_index: z.number().int().optional().describe("Optional chapter index for chunk_index lookup."),
        chunk_index: z.number().int().optional().describe("Chunk index to look up when chunk_id is not supplied.")
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false
      }
    },
    async (args) => context.getChunk(args)
  );

  registerJsonTool(
    server,
    "get_chapter",
    {
      title: "Get Chapter",
      description: "Fetch one Markdown chapter from the exported package by chapter id, index, or path.",
      inputSchema: {
        chapter_id: z.string().optional().describe("Chapter id from manifest.json."),
        id: z.string().optional().describe("Alias for chapter_id."),
        chapter_index: z.number().int().optional().describe("Chapter index from manifest.json."),
        index: z.number().int().optional().describe("Alias for chapter_index."),
        path: z.string().optional().describe("Chapter path from manifest.json.")
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false
      }
    },
    async (args) => context.getChapter(args)
  );

  registerJsonTool(
    server,
    "assess_evidence",
    {
      title: "Assess Evidence",
      description: "Assess whether selected or retrieved chunks provide strong, partial, or insufficient support for a query.",
      inputSchema: {
        query: z.string().describe("Question or claim to evaluate against local chunks."),
        limit: z.number().int().positive().max(50).optional().describe("Search limit when chunk_ids/citations are omitted."),
        chunk_ids: z.array(z.string()).optional().describe("Optional explicit chunk ids to assess."),
        citations: z.array(z.record(z.string(), z.any())).optional().describe("Optional citation objects returned by search_chunks.")
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: false
      }
    },
    async (args) => context.assessEvidence(args)
  );

  registerJsonTool(
    server,
    "create_study_session",
    {
      title: "Create Study Session",
      description: "Create a local study session and optional retrieval context file under studies/<book-id>/sessions.",
      inputSchema: {
        title: z.string().optional().describe("Human-readable session title."),
        goal: z.string().optional().describe("Study goal written by the user or Codex."),
        query: z.string().optional().describe("Optional retrieval query to seed the session context."),
        limit: z.number().int().positive().max(50).optional().describe("Chunk search limit when query is supplied."),
        chunk_ids: z.array(z.string()).optional().describe("Optional explicit chunk ids to pin to the session.")
      },
      annotations: {
        readOnlyHint: false,
        openWorldHint: false
      }
    },
    async (args) => context.createStudySession(args)
  );

  registerJsonTool(
    server,
    "create_lab_workspace",
    {
      title: "Create Lab Workspace",
      description: "Create an empty local lab workspace under studies/<book-id>/labs for Codex-written exercises or experiments.",
      inputSchema: {
        title: z.string().optional().describe("Lab title."),
        session_id: z.string().optional().describe("Optional related study session id."),
        description: z.string().optional().describe("Optional user/Codex-authored lab description.")
      },
      annotations: {
        readOnlyHint: false,
        openWorldHint: false
      }
    },
    async (args) => context.createLabWorkspace(args)
  );

  registerJsonTool(
    server,
    "record_learning_note",
    {
      title: "Record Learning Note",
      description: "Persist a user/Codex-authored note under studies/<book-id>/notes without generating or interpreting content.",
      inputSchema: {
        title: z.string().optional().describe("Note title."),
        body: z.string().describe("Note body supplied by the caller."),
        session_id: z.string().optional().describe("Optional related study session id."),
        chunk_ids: z.array(z.string()).optional().describe("Chunk ids cited by this note.")
      },
      annotations: {
        readOnlyHint: false,
        openWorldHint: false
      }
    },
    async (args) => context.recordLearningNote(args)
  );

  registerJsonTool(
    server,
    "list_sessions",
    {
      title: "List Sessions",
      description: "List persisted study sessions, notes, and labs for the active book.",
      inputSchema: {}
    },
    async () => context.listSessions()
  );

  return {
    server,
    context
  };
}

export function parseMcpArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--book") {
      options.bookDir = args[++index];
    } else if (arg === "--export-dir") {
      options.exportDir = args[++index];
    } else if (arg === "--studies-dir") {
      options.studiesDir = args[++index];
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function registerJsonTool(server, name, config, handler) {
  server.registerTool(name, config, async (args) => {
    const result = await handler(args || {});
    return {
      structuredContent: result,
      content: [
        {
          type: "text",
          text: `${JSON.stringify(result, null, 2)}\n`
        }
      ]
    };
  });
}

async function main() {
  const options = parseMcpArgs(process.argv.slice(2));
  if (options.help) {
    process.stderr.write(`Usage:
  npm run mcp -- --book <book-dir> [--export-dir <dir>] [--studies-dir studies]

Runs the AI_Learn_Assistant MCP server over stdio. Codex calls this server for
local book retrieval, evidence assessment, and study workspace storage.
`);
    return;
  }

  const { server, context } = await createLearningMcpServer(options);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(`AI_Learn_Assistant MCP server running for ${context.bookPackage.bookDir}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    process.stderr.write(`${error.stack || error.message}\n`);
    process.exit(1);
  });
}

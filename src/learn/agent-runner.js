import { spawn } from "node:child_process";

// Legacy optional helper. The default learning flow does not call Claude Code;
// Codex should use MCP tools and reason over returned chunks itself.
export function buildClaudeCommand({ model = "glm-5v-turbo" } = {}) {
  return ["claude", "-p", "--model", model, "--output-format", "json"];
}

export async function runClaudeCode({ prompt, command }) {
  const [executable, ...args] = command;
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      stdio: ["pipe", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      reject(new Error(`Unable to run Claude Code: ${error.message}`));
    });
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(`Claude Code exited with ${code}: ${stderr.trim() || stdout.trim()}`));
      }
    });
    child.stdin.end(prompt);
  });
}

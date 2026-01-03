import { glob } from "glob";
import { readFile, stat, access } from "fs/promises";
import { basename, dirname } from "path";
import { homedir } from "os";
import type { Session, JsonlEntry, SessionMessage } from "./types";

const PROJECTS_DIR = `${homedir()}/.claude/projects`;

import { existsSync } from "fs";

/**
 * Decode Claude's encoded project path back to the real filesystem path.
 * Claude encodes paths by replacing / with - and _ with -
 * We recursively try combinations to find a path that exists.
 */
function decodeProjectPath(encoded: string): string {
  // Remove leading dash
  const withoutLeading = encoded.startsWith("-") ? encoded.slice(1) : encoded;
  const parts = withoutLeading.split("-");

  // Try to find a valid path by testing combinations
  const decoded = findValidPath(parts, 0, "/");
  return decoded || "/" + parts.join("/"); // Fallback to simple replacement
}

/**
 * Recursively find a valid filesystem path from encoded parts.
 */
function findValidPath(parts: string[], startIdx: number, currentPath: string): string | null {
  if (startIdx >= parts.length) {
    return currentPath;
  }

  // Try combining multiple parts with different separators
  // Start with longest combinations first
  for (let endIdx = parts.length; endIdx > startIdx; endIdx--) {
    const segment = parts.slice(startIdx, endIdx);

    // Try different join characters: underscore, hyphen, or as-is (single part)
    const variations: string[] = [];

    if (segment.length === 1) {
      variations.push(segment[0]!);
    } else {
      // Try underscore (for usernames like correa_s)
      variations.push(segment.join("_"));
      // Try hyphen (for folder names like claude-helpers)
      variations.push(segment.join("-"));
    }

    for (const variation of variations) {
      const testPath = currentPath + (currentPath === "/" ? "" : "/") + variation;

      // If this is the full path or a valid intermediate directory, continue
      if (endIdx === parts.length) {
        // Final segment - check if full path exists
        if (existsSync(testPath)) {
          return testPath;
        }
      } else {
        // Intermediate segment - check if directory exists
        if (existsSync(testPath)) {
          const result = findValidPath(parts, endIdx, testPath);
          if (result) return result;
        }
      }
    }
  }

  return null;
}

export async function getSessions(options: {
  limit?: number;
  days?: number;
  project?: string;
} = {}): Promise<Session[]> {
  const { limit = 50, days, project } = options;

  const pattern = project
    ? `${PROJECTS_DIR}/*${project}*/*.jsonl`
    : `${PROJECTS_DIR}/**/*.jsonl`;

  const files = await glob(pattern, {
    ignore: ["**/agent-*.jsonl"],
  });

  const sessions: Session[] = [];

  for (const filePath of files) {
    try {
      const stats = await stat(filePath);
      const modifiedAt = stats.mtime;

      // Filter by days if specified
      if (days) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        if (modifiedAt < cutoff) continue;
      }

      const content = await readFile(filePath, "utf-8");
      const lines = content.trim().split("\n");

      let firstMessage = "";
      let messageCount = 0;
      let sessionId = basename(filePath, ".jsonl");

      for (const line of lines) {
        try {
          const entry: JsonlEntry = JSON.parse(line);

          if (entry.sessionId) {
            sessionId = entry.sessionId;
          }

          if (entry.type === "user" && entry.message?.content) {
            messageCount++;
            if (!firstMessage) {
              const content = entry.message.content;
              if (typeof content === "string") {
                firstMessage = content.slice(0, 120);
              } else if (Array.isArray(content)) {
                const text = content.find(
                  (c) => c.type === "text" || typeof c === "string"
                );
                if (text) {
                  firstMessage = (
                    typeof text === "string" ? text : text.text || ""
                  ).slice(0, 120);
                }
              }
            }
          }
        } catch {
          // Skip malformed lines
        }
      }

      if (!firstMessage) continue;

      const projectDir = basename(dirname(filePath));
      // Convert encoded path back to real filesystem path
      // Claude encodes paths by replacing / with - and _ with -
      // e.g., "-Users-correa_s-Documents-myproject" -> "/Users/correa_s/Documents/myproject"
      // We need to try different combinations since - could be / or _ or literal -
      const originalDir = decodeProjectPath(projectDir);
      const projectPath = originalDir.replace(/^\/Users\/[^/]+\//, "~/");

      sessions.push({
        id: sessionId,
        project: projectPath.split("/").pop() || projectDir,
        projectPath,
        originalDir: normalizedDir,
        filePath,
        firstMessage,
        messageCount,
        modifiedAt,
      });
    } catch {
      // Skip inaccessible files
    }
  }

  // Sort by modification time, newest first
  sessions.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());

  return sessions.slice(0, limit);
}

export async function getSessionMessages(
  session: Session
): Promise<SessionMessage[]> {
  const content = await readFile(session.filePath, "utf-8");
  const lines = content.trim().split("\n");
  const messages: SessionMessage[] = [];

  for (const line of lines) {
    try {
      const entry: JsonlEntry = JSON.parse(line);

      if (
        (entry.type === "user" || entry.type === "assistant") &&
        entry.message?.content
      ) {
        const content = entry.message.content;
        let text = "";

        if (typeof content === "string") {
          text = content;
        } else if (Array.isArray(content)) {
          const textContent = content.find(
            (c) => c.type === "text" || typeof c === "string"
          );
          if (textContent) {
            text = typeof textContent === "string" ? textContent : textContent.text || "";
          }
        }

        if (text) {
          messages.push({
            type: entry.type as "user" | "assistant",
            content: text,
            timestamp: entry.timestamp,
          });
        }
      }
    } catch {
      // Skip malformed lines
    }
  }

  return messages;
}

export async function extractAllUserMessages(options: {
  days?: number;
} = {}): Promise<Array<{ session: Session; content: string }>> {
  const sessions = await getSessions({ limit: 1000, days: options.days });
  const results: Array<{ session: Session; content: string }> = [];

  for (const session of sessions) {
    const messages = await getSessionMessages(session);
    for (const msg of messages) {
      if (msg.type === "user") {
        results.push({ session, content: msg.content });
      }
    }
  }

  return results;
}

export async function extractAllMessages(options: {
  days?: number;
  project?: string;
  searchType?: "user" | "assistant" | "both";
} = {}): Promise<Array<{ session: Session; content: string; type: "user" | "assistant" }>> {
  const { searchType = "both", days, project } = options;
  const sessions = await getSessions({ limit: 1000, days, project });
  const results: Array<{ session: Session; content: string; type: "user" | "assistant" }> = [];

  for (const session of sessions) {
    const messages = await getSessionMessages(session);
    for (const msg of messages) {
      if (searchType === "both" || msg.type === searchType) {
        results.push({ session, content: msg.content, type: msg.type });
      }
    }
  }

  return results;
}

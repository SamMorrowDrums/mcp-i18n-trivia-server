#!/usr/bin/env node

import { parseCliOptions, HELP_TEXT } from "./config.js";
import { startHttpServer } from "./http.js";
import { createTriviaServer } from "./server.js";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

function reportError(error: Error): void {
  console.error(`[mcp-i18n-trivia-server] ${error.message}`);
}

function errorFrom(reason: unknown): Error {
  return reason instanceof Error ? reason : new Error(String(reason));
}

export async function main(
  args: readonly string[] = process.argv.slice(2),
  environment: Readonly<NodeJS.ProcessEnv> = process.env,
): Promise<void> {
  const options = parseCliOptions(args, environment);

  if (options.showHelp) {
    process.stdout.write(HELP_TEXT);
    return;
  }

  if (options.transport === "stdio") {
    const handle = serveStdio(createTriviaServer, { onerror: reportError });
    console.error("[mcp-i18n-trivia-server] serving over stdio");
    let closing = false;

    const close = () => {
      if (closing) {
        return;
      }
      closing = true;
      void handle.close().catch((reason: unknown) => {
        reportError(errorFrom(reason));
        process.exitCode = 1;
      });
    };
    process.once("SIGINT", close);
    process.once("SIGTERM", close);
    return;
  }

  const running = await startHttpServer({
    host: options.host,
    port: options.port,
    onError: reportError,
  });
  console.error(`[mcp-i18n-trivia-server] listening on ${running.url.href}`);

  const close = () => {
    void running.close().catch((reason: unknown) => {
      reportError(errorFrom(reason));
      process.exitCode = 1;
    });
  };
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
}

void main().catch((reason: unknown) => {
  reportError(errorFrom(reason));
  process.exitCode = 1;
});

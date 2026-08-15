import {
  hostHeaderValidation,
  originValidation,
  toNodeHandler,
  type NodeIncomingMessageLike,
} from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createServer, type Server as NodeHttpServer } from "node:http";

import { createTriviaServer } from "./server.js";

export interface HttpServerOptions {
  readonly host: string;
  readonly port: number;
  readonly onError?: (error: Error) => void;
}

export interface RunningHttpServer {
  readonly url: URL;
  close: () => Promise<void>;
}

function errorFrom(reason: unknown): Error {
  return reason instanceof Error ? reason : new Error(String(reason));
}

function allowedHostnames(host: string): string[] {
  const configuredHost = host === "::1" ? "[::1]" : host;
  const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"];

  return loopbackHosts.includes(configuredHost)
    ? loopbackHosts
    : [...loopbackHosts, configuredHost];
}

async function listen(
  server: NodeHttpServer,
  port: number,
  host: string,
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      reject(error);
    };

    server.once("error", onError);
    server.listen(port, host, () => {
      server.off("error", onError);
      resolve();
    });
  });
}

async function closeServer(server: NodeHttpServer): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    });
  });
}

export async function startHttpServer(
  options: HttpServerOptions,
): Promise<RunningHttpServer> {
  const reportError = options.onError ?? (() => undefined);
  const mcpHandler = createMcpHandler(createTriviaServer, {
    onerror: reportError,
  });
  const nodeHandler = toNodeHandler(mcpHandler, { onerror: reportError });
  const allowedHosts = allowedHostnames(options.host);
  const validateHost = hostHeaderValidation(allowedHosts);
  const validateOrigin = originValidation(allowedHosts);

  const server = createServer((request, response) => {
    if (request.url?.split("?", 1)[0] !== "/mcp") {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    if (
      !validateHost(request, response) ||
      !validateOrigin(request, response)
    ) {
      return;
    }

    // The SDK adapter's optional `method` is narrower under exact optional types
    // than Node's `IncomingMessage`, although the runtime shapes are compatible.
    void nodeHandler(request as NodeIncomingMessageLike, response).catch(
      (reason: unknown) => {
        reportError(errorFrom(reason));
      },
    );
  });

  try {
    await listen(server, options.port, options.host);
  } catch (reason) {
    await mcpHandler.close();
    throw errorFrom(reason);
  }

  const address = server.address();
  if (address === null || typeof address === "string") {
    await Promise.all([mcpHandler.close(), closeServer(server)]);
    throw new Error("HTTP server did not expose a TCP address.");
  }

  const port = address.port;
  const urlHost = options.host.includes(":")
    ? `[${options.host}]`
    : options.host;
  let closed = false;

  return {
    url: new URL(`http://${urlHost}:${String(port)}/mcp`),
    close: async () => {
      if (closed) {
        return;
      }
      closed = true;
      await Promise.all([mcpHandler.close(), closeServer(server)]);
    },
  };
}

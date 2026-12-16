import {
  Client,
  CONTENT_LANGUAGE_META,
  InMemoryTransport,
} from "@modelcontextprotocol/client";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { describe, expect, it } from "vitest";

import { createTriviaServer, TOOL_NAME } from "../src/server.js";
import { UI_TRANSLATIONS } from "../src/trivia.js";

describe("stdio entry point", () => {
  it("negotiates the modern era and auto-fulfills MRTR", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const handle = serveStdio(createTriviaServer, {
      transport: serverTransport,
    });
    const client = new Client(
      { name: "trivia-stdio-test-client", version: "1.0.0" },
      {
        capabilities: { elicitation: { form: {} } },
        versionNegotiation: { mode: "auto" },
      },
    );

    try {
      client.setRequestHandler("elicitation/create", () => ({
        action: "accept",
        content: {
          question_1: "canberra",
          question_2: "zero_celsius",
          question_3: "year_1989",
        },
      }));

      await client.connect(clientTransport);
      const result = await client.callTool(
        { name: TOOL_NAME, arguments: {} },
        { acceptLanguage: "de-AT, de;q=0.9" },
      );

      expect(result.structuredContent).toEqual({
        score: 3,
        total: 3,
        language: "de",
        comment: UI_TRANSLATIONS.de.feedback.perfect,
      });
      expect(result._meta?.[CONTENT_LANGUAGE_META]).toBe("de");
    } finally {
      await client.close();
      await handle.close();
    }
  });
});

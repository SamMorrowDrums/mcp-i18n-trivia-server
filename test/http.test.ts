import {
  Client,
  CONTENT_LANGUAGE_META,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";

import { startHttpServer } from "../src/http.js";
import { TOOL_NAME } from "../src/server.js";
import { UI_TRANSLATIONS } from "../src/trivia.js";

describe("Streamable HTTP mode", () => {
  it("serves an auto-fulfilled localized quiz over /mcp", async () => {
    const server = await startHttpServer({
      host: "127.0.0.1",
      port: 0,
    });
    const client = new Client(
      { name: "trivia-http-test-client", version: "1.0.0" },
      {
        capabilities: { elicitation: { form: {} } },
        versionNegotiation: { mode: "auto" },
      },
    );

    try {
      client.setRequestHandler("elicitation/create", (request) => {
        expect(request.params.message).toBe(UI_TRANSLATIONS.fr.quizMessage);
        return {
          action: "accept",
          content: {
            question_1: "canberra",
            question_2: "zero_celsius",
            question_3: "year_1989",
          },
        };
      });

      await client.connect(new StreamableHTTPClientTransport(server.url));
      const result = await client.callTool(
        { name: TOOL_NAME, arguments: {} },
        { acceptLanguage: "fr-CA, fr;q=0.9" },
      );

      expect(result.structuredContent).toEqual({
        score: 3,
        total: 3,
        language: "fr",
        comment: UI_TRANSLATIONS.fr.feedback.perfect,
      });
      expect(result._meta?.[CONTENT_LANGUAGE_META]).toBe("fr");
    } finally {
      await client.close();
      await server.close();
    }
  });
});

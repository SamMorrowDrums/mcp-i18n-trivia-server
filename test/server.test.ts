import {
  Client,
  CONTENT_LANGUAGE_META,
  isInputRequiredResult,
  StreamableHTTPClientTransport,
  withInputRequired,
  type InputResponses,
} from "@modelcontextprotocol/client";
import { afterEach, describe, expect, it } from "vitest";
import * as z from "zod/v4";

import { startHttpServer } from "../src/http.js";
import { QUIZ_INPUT_REQUEST_KEY, TOOL_NAME } from "../src/server.js";
import { UI_TRANSLATIONS, type QuizAnswers } from "../src/trivia.js";

const CompleteToolResultSchema = z.looseObject({
  content: z.array(z.unknown()).optional(),
  structuredContent: z.record(z.string(), z.unknown()).optional(),
  isError: z.boolean().optional(),
  _meta: z.record(z.string(), z.unknown()).optional(),
});
const ManualToolResultSchema = withInputRequired(CompleteToolResultSchema);

interface Harness {
  readonly client: Client;
  readonly responses: ObservedResponse[];
  close: () => Promise<void>;
}

interface ObservedResponse {
  readonly body: string;
  readonly contentLanguage: string | null;
}

const openHarnesses: Harness[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function wireResult(response: ObservedResponse): Record<string, unknown> {
  const message: unknown = JSON.parse(response.body);
  if (!isRecord(message) || !isRecord(message["result"])) {
    throw new Error("Expected a JSON-RPC result response.");
  }

  return message["result"];
}

function isInputRequiredResponse(response: ObservedResponse): boolean {
  return wireResult(response)["resultType"] === "input_required";
}

function wireContentLanguage(response: ObservedResponse): unknown {
  const meta = wireResult(response)["_meta"];
  return isRecord(meta) ? meta[CONTENT_LANGUAGE_META] : undefined;
}

async function createHarness(autoFulfill: boolean): Promise<Harness> {
  const server = await startHttpServer({ host: "127.0.0.1", port: 0 });
  const responses: ObservedResponse[] = [];
  const client = new Client(
    { name: "trivia-test-client", version: "1.0.0" },
    {
      capabilities: { elicitation: { form: {} } },
      inputRequired: { autoFulfill },
      versionNegotiation: { mode: "auto" },
    },
  );
  const transport = new StreamableHTTPClientTransport(server.url, {
    fetch: async (input, init) => {
      const response = await fetch(input, init);
      const contentType = response.headers.get("content-type");
      if (contentType?.includes("application/json") === true) {
        responses.push({
          body: await response.clone().text(),
          contentLanguage: response.headers.get("content-language"),
        });
      }
      return response;
    },
  });
  await client.connect(transport);

  const harness = {
    client,
    responses,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
  openHarnesses.push(harness);
  return harness;
}

afterEach(async () => {
  await Promise.all(openHarnesses.splice(0).map((harness) => harness.close()));
});

async function manualCall(
  client: Client,
  arguments_: Record<string, unknown>,
  acceptLanguage?: string,
  inputResponses?: InputResponses,
) {
  const params: Record<string, unknown> = {
    name: TOOL_NAME,
    arguments: arguments_,
  };
  if (inputResponses !== undefined) {
    params["inputResponses"] = inputResponses;
  }

  const options =
    acceptLanguage === undefined
      ? { allowInputRequired: true as const }
      : { allowInputRequired: true as const, acceptLanguage };

  return client.request(
    { method: "tools/call", params },
    ManualToolResultSchema,
    options,
  );
}

function acceptedAnswers(answers: QuizAnswers): InputResponses {
  return {
    [QUIZ_INPUT_REQUEST_KEY]: {
      action: "accept",
      content: {
        question_1: answers.question_1,
        question_2: answers.question_2,
        question_3: answers.question_3,
      },
    },
  };
}

describe("play_trivia MRTR flow", () => {
  it("publishes a stable tool name and optional explicit language enum", async () => {
    const { client } = await createHarness(false);
    const listed = await client.listTools();
    const tool = listed.tools.find((candidate) => candidate.name === TOOL_NAME);

    expect(tool).toMatchObject({
      name: "play_trivia",
      title: "Play trivia",
      inputSchema: {
        type: "object",
        properties: {
          language: {
            type: "string",
            enum: ["en", "fr", "de"],
          },
        },
      },
    });
    expect(tool?.inputSchema.required).toBeUndefined();
  });

  it("returns one localized three-question elicitation with stable keys and tokens", async () => {
    const { client, responses } = await createHarness(false);
    const result = await manualCall(client, {}, "fr-CA, fr;q=0.9");

    expect(isInputRequiredResult(result)).toBe(true);
    if (!isInputRequiredResult(result)) {
      throw new Error("Expected an input-required result.");
    }

    expect(result._meta?.[CONTENT_LANGUAGE_META]).toBe("fr");
    const wireResponse = responses.find(isInputRequiredResponse);
    expect(wireResponse?.contentLanguage).toBe("fr");
    expect(wireResponse && wireContentLanguage(wireResponse)).toBe("fr");
    const request = result.inputRequests?.[QUIZ_INPUT_REQUEST_KEY];
    expect(request?.method).toBe("elicitation/create");
    if (request?.method !== "elicitation/create") {
      throw new Error("Expected a form elicitation.");
    }
    if (!("requestedSchema" in request.params)) {
      throw new Error("Expected a form-mode elicitation.");
    }

    expect(request.params.message).toBe(UI_TRANSLATIONS.fr.quizMessage);
    expect(request.params.requestedSchema).toMatchObject({
      type: "object",
      title: UI_TRANSLATIONS.fr.formTitle,
      description: UI_TRANSLATIONS.fr.formDescription,
      required: ["question_1", "question_2", "question_3"],
      properties: {
        question_1: {
          title: "Question 1",
          description: "Quelle est la capitale de l'Australie ?",
          oneOf: [
            { const: "canberra", title: "Canberra" },
            { const: "sydney", title: "Sydney" },
            { const: "melbourne", title: "Melbourne" },
          ],
        },
        question_2: {
          oneOf: [
            { const: "zero_celsius", title: "0 °C" },
            { const: "ten_celsius", title: "10 °C" },
            { const: "minus_ten_celsius", title: "−10 °C" },
          ],
        },
        question_3: {
          oneOf: [
            { const: "year_1989", title: "1989" },
            { const: "year_1961", title: "1961" },
            { const: "year_1991", title: "1991" },
          ],
        },
      },
    });
  });

  it.each([
    {
      label: "perfect",
      answers: {
        question_1: "canberra",
        question_2: "zero_celsius",
        question_3: "year_1989",
      } satisfies QuizAnswers,
      score: 3,
      comment: UI_TRANSLATIONS.de.feedback.perfect,
    },
    {
      label: "partial",
      answers: {
        question_1: "canberra",
        question_2: "ten_celsius",
        question_3: "year_1989",
      } satisfies QuizAnswers,
      score: 2,
      comment: UI_TRANSLATIONS.de.feedback.good,
    },
    {
      label: "zero",
      answers: {
        question_1: "sydney",
        question_2: "ten_celsius",
        question_3: "year_1991",
      } satisfies QuizAnswers,
      score: 0,
      comment: UI_TRANSLATIONS.de.feedback.practice,
    },
  ])(
    "returns a localized $label score",
    async ({ answers, score, comment }) => {
      const { client } = await createHarness(false);
      const result = await manualCall(
        client,
        { language: "de" },
        "fr",
        acceptedAnswers(answers),
      );

      expect(isInputRequiredResult(result)).toBe(false);
      if (isInputRequiredResult(result)) {
        throw new Error("Expected a completed tool result.");
      }

      expect(result.structuredContent).toEqual({
        score,
        total: 3,
        language: "de",
        comment,
      });
      expect(result._meta?.[CONTENT_LANGUAGE_META]).toBe("de");
      expect(result.content).toEqual([
        {
          type: "text",
          text: UI_TRANSLATIONS.de.formatResult(score, 3, comment),
        },
      ]);
    },
  );

  it.each([
    ["decline", UI_TRANSLATIONS.fr.declined],
    ["cancel", UI_TRANSLATIONS.fr.cancelled],
  ] as const)(
    "handles an explicitly %s elicitation",
    async (action, message) => {
      const { client } = await createHarness(false);
      const result = await manualCall(client, {}, "fr", {
        [QUIZ_INPUT_REQUEST_KEY]: { action },
      });

      expect(result).toMatchObject({
        isError: true,
        content: [{ type: "text", text: message }],
        _meta: { [CONTENT_LANGUAGE_META]: "fr" },
      });
    },
  );

  it("rejects invalid accepted content without re-eliciting", async () => {
    const { client } = await createHarness(false);
    const result = await manualCall(client, {}, "en", {
      [QUIZ_INPUT_REQUEST_KEY]: {
        action: "accept",
        content: {
          question_1: "invalid_token",
          question_2: "zero_celsius",
          question_3: "year_1989",
        },
      },
    });

    expect(isInputRequiredResult(result)).toBe(false);
    expect(result).toMatchObject({
      isError: true,
      content: [{ type: "text", text: UI_TRANSLATIONS.en.invalidResponse }],
      _meta: { [CONTENT_LANGUAGE_META]: "en" },
    });
  });

  it("does not leak language preferences between requests", async () => {
    const { client, responses } = await createHarness(false);

    const french = await manualCall(client, {}, "fr");
    const german = await manualCall(client, {}, "de-AT");
    const omitted = await manualCall(client, {});

    expect([
      french._meta?.[CONTENT_LANGUAGE_META],
      german._meta?.[CONTENT_LANGUAGE_META],
      omitted._meta?.[CONTENT_LANGUAGE_META],
    ]).toEqual(["fr", "de", "en"]);

    const inputRequiredResponses = responses.filter(isInputRequiredResponse);
    expect(
      inputRequiredResponses.slice(-3).map((response) => ({
        header: response.contentLanguage,
        canonicalMeta: wireContentLanguage(response),
      })),
    ).toEqual([
      { header: "fr", canonicalMeta: "fr" },
      { header: "de", canonicalMeta: "de" },
      { header: "en", canonicalMeta: "en" },
    ]);
  });

  it("fails schema validation for an unsupported explicit language", async () => {
    const { client } = await createHarness(true);

    const result = await client.callTool({
      name: TOOL_NAME,
      arguments: { language: "es" },
    });

    expect(result.isError).toBe(true);
    const content = result.content[0];
    expect(content?.type).toBe("text");
    if (content?.type !== "text") {
      throw new Error("Expected a text validation error.");
    }
    expect(content.text).toContain(
      'Invalid option: expected one of "en"|"fr"|"de"',
    );
  });

  it("auto-fulfills a real client elicitation and retries the call", async () => {
    const { client } = await createHarness(true);
    let elicitationCount = 0;

    client.setRequestHandler("elicitation/create", (request) => {
      elicitationCount += 1;
      expect(request.params.message).toBe(UI_TRANSLATIONS.de.quizMessage);
      return {
        action: "accept",
        content: {
          question_1: "canberra",
          question_2: "zero_celsius",
          question_3: "year_1989",
        },
      };
    });

    const result = await client.callTool(
      { name: TOOL_NAME, arguments: {} },
      { acceptLanguage: "de-AT, de;q=0.9" },
    );

    expect(elicitationCount).toBe(1);
    expect(result.structuredContent).toEqual({
      score: 3,
      total: 3,
      language: "de",
      comment: UI_TRANSLATIONS.de.feedback.perfect,
    });
    expect(result._meta?.[CONTENT_LANGUAGE_META]).toBe("de");
  });
});

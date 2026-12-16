import {
  acceptedContent,
  CONTENT_LANGUAGE_META,
  inputRequired,
  inputResponse,
  McpServer,
  type CallToolResult,
  type InputRequiredResult,
} from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import { selectLanguage } from "./language.js";
import {
  feedbackForScore,
  QUESTION_BANK,
  QUIZ_QUESTION_KEYS,
  scoreQuiz,
  SUPPORTED_LANGUAGES,
  UI_TRANSLATIONS,
  type Language,
  type QuizAnswers,
} from "./trivia.js";

export const SERVER_NAME = "mcp-i18n-trivia-server";
export const SERVER_VERSION = "0.1.0";
export const TOOL_NAME = "play_trivia";
export const QUIZ_INPUT_REQUEST_KEY = "quiz_answers";

const ToolInputSchema = z
  .object({
    language: z
      .enum(SUPPORTED_LANGUAGES)
      .optional()
      .describe(
        "Optional quiz content language. Overrides the request acceptLanguage preference.",
      ),
  })
  .strict();

const QuizAnswersSchema = z
  .object({
    question_1: z.enum(QUESTION_BANK.question_1.choices),
    question_2: z.enum(QUESTION_BANK.question_2.choices),
    question_3: z.enum(QUESTION_BANK.question_3.choices),
  })
  .strict();

const ToolOutputSchema = z
  .object({
    score: z.number().int().min(0).max(QUIZ_QUESTION_KEYS.length),
    total: z.literal(QUIZ_QUESTION_KEYS.length),
    language: z.enum(SUPPORTED_LANGUAGES),
    comment: z.string(),
  })
  .strict();

function createQuizElicitation(language: Language) {
  const copy = UI_TRANSLATIONS[language];

  return inputRequired.elicit({
    message: copy.quizMessage,
    requestedSchema: {
      type: "object",
      title: copy.formTitle,
      description: copy.formDescription,
      properties: {
        question_1: {
          type: "string",
          title: copy.questionTitles.question_1,
          description: copy.questionDescriptions.question_1,
          oneOf: [
            {
              const: "canberra",
              title:
                QUESTION_BANK.question_1.translations[language].choices
                  .canberra,
            },
            {
              const: "sydney",
              title:
                QUESTION_BANK.question_1.translations[language].choices.sydney,
            },
            {
              const: "melbourne",
              title:
                QUESTION_BANK.question_1.translations[language].choices
                  .melbourne,
            },
          ],
        },
        question_2: {
          type: "string",
          title: copy.questionTitles.question_2,
          description: copy.questionDescriptions.question_2,
          oneOf: [
            {
              const: "zero_celsius",
              title:
                QUESTION_BANK.question_2.translations[language].choices
                  .zero_celsius,
            },
            {
              const: "ten_celsius",
              title:
                QUESTION_BANK.question_2.translations[language].choices
                  .ten_celsius,
            },
            {
              const: "minus_ten_celsius",
              title:
                QUESTION_BANK.question_2.translations[language].choices
                  .minus_ten_celsius,
            },
          ],
        },
        question_3: {
          type: "string",
          title: copy.questionTitles.question_3,
          description: copy.questionDescriptions.question_3,
          oneOf: [
            {
              const: "year_1989",
              title:
                QUESTION_BANK.question_3.translations[language].choices
                  .year_1989,
            },
            {
              const: "year_1961",
              title:
                QUESTION_BANK.question_3.translations[language].choices
                  .year_1961,
            },
            {
              const: "year_1991",
              title:
                QUESTION_BANK.question_3.translations[language].choices
                  .year_1991,
            },
          ],
        },
      },
      required: ["question_1", "question_2", "question_3"],
    },
  });
}

function localizedError(language: Language, text: string): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text }],
    _meta: { [CONTENT_LANGUAGE_META]: language },
  };
}

function scoreResult(language: Language, answers: QuizAnswers): CallToolResult {
  const score = scoreQuiz(answers);
  const total = QUIZ_QUESTION_KEYS.length;
  const comment = feedbackForScore(language, score);
  const structuredContent = { score, total, language, comment };

  return {
    content: [
      {
        type: "text",
        text: UI_TRANSLATIONS[language].formatResult(score, total, comment),
      },
    ],
    structuredContent,
    _meta: { [CONTENT_LANGUAGE_META]: language },
  };
}

export function createTriviaServer(): McpServer {
  const server = new McpServer(
    {
      name: SERVER_NAME,
      title: "Internationalized trivia server",
      version: SERVER_VERSION,
    },
    { capabilities: { tools: {} } },
  );

  server.registerTool(
    TOOL_NAME,
    {
      title: "Play trivia",
      description:
        "Play a three-question trivia quiz in English, French, or German.",
      inputSchema: ToolInputSchema,
      outputSchema: ToolOutputSchema,
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    (
      { language: explicitLanguage },
      context,
    ): CallToolResult | InputRequiredResult => {
      const language = selectLanguage(explicitLanguage, context.mcpReq._meta);
      const response = inputResponse(
        context.mcpReq.inputResponses,
        QUIZ_INPUT_REQUEST_KEY,
      );

      if (response.kind === "missing") {
        return {
          ...inputRequired({
            inputRequests: {
              [QUIZ_INPUT_REQUEST_KEY]: createQuizElicitation(language),
            },
          }),
          _meta: { [CONTENT_LANGUAGE_META]: language },
        };
      }

      if (response.kind !== "elicit") {
        return localizedError(
          language,
          UI_TRANSLATIONS[language].invalidResponse,
        );
      }

      if (response.action === "decline") {
        return localizedError(language, UI_TRANSLATIONS[language].declined);
      }

      if (response.action === "cancel") {
        return localizedError(language, UI_TRANSLATIONS[language].cancelled);
      }

      const answers = acceptedContent(
        context.mcpReq.inputResponses,
        QUIZ_INPUT_REQUEST_KEY,
        QuizAnswersSchema,
      );

      return answers === undefined
        ? localizedError(language, UI_TRANSLATIONS[language].invalidResponse)
        : scoreResult(language, answers);
    },
  );

  return server;
}

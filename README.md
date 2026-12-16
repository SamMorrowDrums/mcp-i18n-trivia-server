# mcp-i18n-trivia-server

Multilingual MCP trivia server demonstrating SEP-2792 language negotiation and
MRTR elicitation

This repository is a production-quality reference server for [SEP-2792:
Per-Request User Language Preference][sep-2792]. It demonstrates request-scoped
natural-language negotiation, explicit content-language selection, and a modern
multi-round-trip (MRTR) form flow while keeping every machine identifier stable.

SEP-2792 and the supporting TypeScript SDK work are still drafts. This example
is intentionally pinned to the exact reviewed revisions:

- SEP-2792 commit [`ce12e6468aff16b889d32fe5eef64c3ea2857b21`][sep-2792]
- TypeScript SDK PR [modelcontextprotocol/typescript-sdk#2158][sdk-pr], head
  commit [`0ca56beb09527583950f44f6c00753e46f790b94`][sdk-commit]

## What it demonstrates

- **Three supported languages:** English (`en`, the server default), French
  (`fr`), and German (`de`).
- **RFC-compatible negotiation:** the SDK's `getAcceptLanguage()` and
  `negotiateLanguage()` helpers handle weighted ranges, wildcards, and RFC 4647
  lookup. For example, `fr-CA` selects `fr` and `de-AT` selects `de`.
- **Safe fallback:** malformed, absent, or unsupported preferences use English
  without failing the tool call.
- **Explicit override:** the optional `language` tool argument takes precedence
  over the request's `acceptLanguage` preference.
- **One MRTR round trip:** the first `play_trivia` call returns one
  `input_required` result containing an `elicitation/create` form with three
  required questions.
- **Validated retry:** the retry is read with `inputResponse()` and
  `acceptedContent(..., schema)`, then scored deterministically.
- **Language reporting:** both the input-required leg and the completed result
  carry `_meta["io.modelcontextprotocol/contentLanguage"]` with the language
  actually used. Streamable HTTP mirrors it into `Content-Language`.
- **No server-side quiz state:** questions are fixed, answer tokens are stable,
  and no connection, session, or in-memory user state is retained.
- **Two transports:** stdio is the default; Streamable HTTP is available at
  `/mcp`.

## Stable tool contract

The machine-facing tool name is always `play_trivia`.

| Input      | Type                   | Required | Meaning                                        |
| ---------- | ---------------------- | -------- | ---------------------------------------------- |
| `language` | `"en" \| "fr" \| "de"` | No       | Explicit quiz language; overrides negotiation. |

The form uses stable keys `question_1`, `question_2`, and `question_3`. Answer
values such as `canberra`, `zero_celsius`, and `year_1989` are also stable. Only
human-readable messages, property titles/descriptions, and choice titles are
localized.

An accepted retry returns human-readable text and this structured shape:

```json
{
  "score": 3,
  "total": 3,
  "language": "fr",
  "comment": "Sans faute — excellent travail !"
}
```

Declined and cancelled elicitations return explicit localized tool errors
without recording a score. Accepted content with missing fields or unknown
tokens also returns a localized validation error. An unsupported explicit
`language` value fails the tool's input schema; it is never coerced.

## Language selection

`acceptLanguage` is request context, not server state:

```ts
await client.callTool(
  { name: "play_trivia", arguments: {} },
  { acceptLanguage: "fr-CA, fr;q=0.9, en;q=0.5" },
);
```

The call above uses French. This call uses German regardless of the request
preference:

```ts
await client.callTool(
  { name: "play_trivia", arguments: { language: "de" } },
  { acceptLanguage: "fr" },
);
```

A client may change or omit `acceptLanguage` on every independent request. The
server never reuses a previous preference.

## MRTR flow

1. The client calls `play_trivia`, optionally with `language`, and may attach an
   `acceptLanguage` request option.
2. The server selects the content language and returns `input_required`.
3. Its single `quiz_answers` input request contains a localized
   `elicitation/create` form with three required, single-select fields.
4. The client renders the form and retries the original tool call with stable
   answer tokens in `inputResponses.quiz_answers`.
5. The server distinguishes `accept`, `decline`, and `cancel`, validates
   accepted content with Zod, and returns the localized score.

Current SDK clients auto-fulfill this flow when they register an elicitation
handler:

```ts
client.setRequestHandler("elicitation/create", async (request) => {
  // A real host renders request.params.requestedSchema for the user.
  return {
    action: "accept",
    content: {
      question_1: "canberra",
      question_2: "zero_celsius",
      question_3: "year_1989",
    },
  };
});
```

## Install and build

Requirements:

- Node.js 20 or newer
- npm

```bash
git clone https://github.com/SamMorrowDrums/mcp-i18n-trivia-server.git
cd mcp-i18n-trivia-server
npm ci
npm run build
```

The package is not published to npm.

### Preview SDK dependency

The SEP-2792 API is not present in the currently published
`@modelcontextprotocol/server@2.0.0`. Runtime and test dependencies are pinned
to immutable full-commit pkg.pr.new URLs in `package.json`, with resolved
tarball integrity data in `package-lock.json`:

```bash
npm install --save-exact \
  https://pkg.pr.new/modelcontextprotocol/typescript-sdk/@modelcontextprotocol/server@0ca56beb09527583950f44f6c00753e46f790b94
```

The HTTP adapter and test client are pinned to the same commit. Replace these
preview dependencies with released packages only after the SDK PR lands in an
official release.

## Run

### Stdio (default)

```bash
npm start
```

Example MCP client configuration after building:

```json
{
  "mcpServers": {
    "i18n-trivia": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-i18n-trivia-server/dist/cli.js"]
    }
  }
}
```

All diagnostics go to stderr so stdout remains reserved for MCP messages.

### Streamable HTTP

```bash
npm start -- --http
```

The default endpoint is `http://127.0.0.1:3000/mcp`. Configure it with flags or
environment variables:

```bash
PORT=8080 npm start -- --http
HOST=localhost PORT=8080 npm start -- --http
npm start -- --http --host localhost --port 8080
```

The HTTP entry point uses `createMcpHandler()` and the official
`@modelcontextprotocol/node` adapter with Host and Origin validation. The bind
host also becomes an allowed Host/Origin hostname; prefer a concrete DNS name
instead of a wildcard address for non-local deployments.

## Architecture

| File              | Responsibility                                                    |
| ----------------- | ----------------------------------------------------------------- |
| `src/server.ts`   | `McpServer`, stable tool contract, MRTR form, retry, and scoring. |
| `src/language.ts` | Request-scoped selection via the SEP-2792 SDK helpers.            |
| `src/trivia.ts`   | Typed questions, stable tokens, and complete translations.        |
| `src/http.ts`     | Stateless per-request Streamable HTTP handler and Node adapter.   |
| `src/cli.ts`      | Stdio/HTTP executable and lifecycle handling.                     |

The implementation directly uses these PR #2158 APIs from
`@modelcontextprotocol/server`:

- `getAcceptLanguage()` and `negotiateLanguage()`
- `CONTENT_LANGUAGE_META`
- `McpServer.registerTool()`
- `inputRequired()` and `inputRequired.elicit()`
- `inputResponse()` and schema-aware `acceptedContent()`
- `CallToolResult` and `InputRequiredResult`
- `createMcpHandler()` and `serveStdio()`

`McpServer.registerTool()` currently stores discovery `title` and `description`
at registration time, so this example uses stable English discovery metadata.
The SDK's low-level `Server` can localize `tools/list` per request, but this
repository deliberately avoids a brittle custom list handler: the reference
focus is negotiated elicitation and result content with stable identifiers.

## Development

```bash
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
npm run check
npm audit --omit=dev
```

The test suite covers:

- direct, regional, weighted, wildcard, unsupported, malformed, and absent
  language preferences;
- explicit language precedence and schema rejection of invalid values;
- localized input-required forms with stable keys and answer tokens;
- perfect, partial, and zero scores;
- declined, cancelled, and invalid elicitation responses;
- language changes and omission across consecutive requests;
- a real SDK client auto-fulfillment flow through the stdio entry; and
- a real Streamable HTTP client/server integration.

CI runs install, production audit, formatting, lint, strict type checking,
tests, and build on Node.js 20, 22, and 24.

## Add a language

1. Add its BCP 47 tag to `SUPPORTED_LANGUAGES` in `src/trivia.ts`.
2. Add question translations and choice display titles for every question.
3. Add all UI copy and feedback tiers to `UI_TRANSLATIONS`.
4. Add direct and regional language-selection tests for the tag.
5. Run `npm run check`.

The typed translation records intentionally make missing content a compile-time
error.

## Add or change a question

Keep the machine key and answer tokens language-neutral. Update the typed
question bank, `QuizAnswers`, the accepted-content schema, elicitation schema,
scoring, and tests together. Questions must be original, factual, timeless, and
based on public-domain/common knowledge rather than a proprietary quiz bank.

## License

[MIT](LICENSE)

[sdk-commit]:
  https://github.com/modelcontextprotocol/typescript-sdk/tree/0ca56beb09527583950f44f6c00753e46f790b94
[sdk-pr]: https://github.com/modelcontextprotocol/typescript-sdk/pull/2158
[sep-2792]:
  https://github.com/modelcontextprotocol/modelcontextprotocol/blob/ce12e6468aff16b889d32fe5eef64c3ea2857b21/seps/2792-i18n-language-negotiation.md

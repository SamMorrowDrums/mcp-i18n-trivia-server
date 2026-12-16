# Contributing

Thank you for helping improve this SEP-2792 reference server.

## Development setup

Use Node.js 20 or newer and npm:

```bash
npm ci
npm run check
```

`npm run check` verifies formatting, lint rules, strict TypeScript types, tests,
and the production build.

## Content and protocol changes

- Keep MCP method names, tool names, field keys, answer tokens, language tags,
  and other machine-interpreted identifiers stable and untranslated.
- Add localized display text for every supported language.
- Keep questions original, factual, timeless, and based on common knowledge.
- Add tests for language negotiation, MRTR behavior, and stable identifiers when
  changing protocol-facing behavior.
- Preserve request-scoped language selection; never store a user's language on a
  connection or in process-global state.

## Pull requests

Keep changes focused and explain any protocol or SDK assumptions. Run
`npm run check` and `npm audit --omit=dev` before opening a pull request.

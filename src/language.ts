import {
  getAcceptLanguage,
  negotiateLanguage,
} from "@modelcontextprotocol/server";

import {
  DEFAULT_LANGUAGE,
  type Language,
  SUPPORTED_LANGUAGES,
} from "./trivia.js";

export function isSupportedLanguage(value: string): value is Language {
  return value === "en" || value === "fr" || value === "de";
}

export function selectLanguage(
  explicitLanguage: Language | undefined,
  requestMeta: Readonly<Record<string, unknown>> | undefined,
): Language {
  if (explicitLanguage !== undefined) {
    return explicitLanguage;
  }

  const acceptLanguage = getAcceptLanguage(
    requestMeta === undefined ? undefined : { _meta: requestMeta },
  );
  const selected = negotiateLanguage(
    acceptLanguage,
    SUPPORTED_LANGUAGES,
    DEFAULT_LANGUAGE,
  );

  return isSupportedLanguage(selected) ? selected : DEFAULT_LANGUAGE;
}

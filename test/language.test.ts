import { ACCEPT_LANGUAGE_META } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vitest";

import { selectLanguage } from "../src/language.js";

function requestMeta(acceptLanguage: string): Record<string, unknown> {
  return { [ACCEPT_LANGUAGE_META]: acceptLanguage };
}

describe("selectLanguage", () => {
  it.each([
    ["en", "en"],
    ["fr", "fr"],
    ["de", "de"],
    ["fr-CA", "fr"],
    ["de-AT", "de"],
  ])("selects %s as %s", (acceptLanguage, expected) => {
    expect(selectLanguage(undefined, requestMeta(acceptLanguage))).toBe(
      expected,
    );
  });

  it("honors weights", () => {
    expect(
      selectLanguage(undefined, requestMeta("de;q=0.4, fr;q=0.9, en;q=0.2")),
    ).toBe("fr");
  });

  it("uses the server default for wildcard, unsupported, malformed, and absent preferences", () => {
    expect(selectLanguage(undefined, requestMeta("es, *;q=0.5"))).toBe("en");
    expect(selectLanguage(undefined, requestMeta("ja"))).toBe("en");
    expect(selectLanguage(undefined, requestMeta("not a language;;;"))).toBe(
      "en",
    );
    expect(selectLanguage(undefined, undefined)).toBe("en");
  });

  it("gives an explicit supported language precedence", () => {
    expect(selectLanguage("de", requestMeta("fr"))).toBe("de");
  });
});

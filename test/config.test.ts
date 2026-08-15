import { describe, expect, it } from "vitest";

import { parseCliOptions } from "../src/config.js";

describe("parseCliOptions", () => {
  it("defaults to stdio", () => {
    expect(parseCliOptions([], {})).toEqual({
      showHelp: false,
      transport: "stdio",
    });
  });

  it("configures HTTP from flags and environment", () => {
    expect(
      parseCliOptions(["--http", "--host", "0.0.0.0"], { PORT: "4321" }),
    ).toEqual({
      showHelp: false,
      transport: "http",
      host: "0.0.0.0",
      port: 4321,
    });
  });

  it("rejects invalid ports and HTTP-only options in stdio mode", () => {
    expect(() => parseCliOptions(["--http"], { PORT: "0" })).toThrow(
      "between 1 and 65535",
    );
    expect(() => parseCliOptions(["--port", "3001"], {})).toThrow(
      "require --http",
    );
  });
});

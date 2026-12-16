const DEFAULT_HTTP_HOST = "127.0.0.1";
const DEFAULT_HTTP_PORT = 3000;

export type CliOptions =
  | {
      readonly showHelp: true;
    }
  | {
      readonly showHelp: false;
      readonly transport: "stdio";
    }
  | {
      readonly showHelp: false;
      readonly transport: "http";
      readonly host: string;
      readonly port: number;
    };

function parsePort(value: string, source: string): number {
  if (!/^\d+$/.test(value)) {
    throw new Error(`${source} must be an integer between 1 and 65535.`);
  }

  const port = Number(value);
  if (port < 1 || port > 65_535) {
    throw new Error(`${source} must be an integer between 1 and 65535.`);
  }

  return port;
}

function optionValue(
  args: readonly string[],
  index: number,
  name: string,
): string {
  const value = args[index + 1];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`${name} requires a value.`);
  }

  return value;
}

export function parseCliOptions(
  args: readonly string[],
  environment: Readonly<NodeJS.ProcessEnv> = process.env,
): CliOptions {
  let useHttp = false;
  let host = environment["HOST"] ?? DEFAULT_HTTP_HOST;
  let portValue = environment["PORT"];

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    switch (argument) {
      case "--help":
      case "-h":
        return { showHelp: true };
      case "--http":
        useHttp = true;
        break;
      case "--host":
        host = optionValue(args, index, "--host");
        index += 1;
        break;
      case "--port":
        portValue = optionValue(args, index, "--port");
        index += 1;
        break;
      default:
        throw new Error(`Unknown option: ${argument ?? ""}`);
    }
  }

  if (!useHttp) {
    if (args.includes("--host") || args.includes("--port")) {
      throw new Error("--host and --port require --http.");
    }
    return { showHelp: false, transport: "stdio" };
  }

  if (host.trim().length === 0) {
    throw new Error("HOST and --host must not be empty.");
  }

  return {
    showHelp: false,
    transport: "http",
    host,
    port:
      portValue === undefined
        ? DEFAULT_HTTP_PORT
        : parsePort(portValue, "PORT or --port"),
  };
}

export const HELP_TEXT = `mcp-i18n-trivia-server

Usage:
  mcp-i18n-trivia-server                  Start the default stdio transport
  mcp-i18n-trivia-server --http           Start Streamable HTTP

Options:
  --http             Use Streamable HTTP instead of stdio
  --host <address>   HTTP bind address (default: HOST or 127.0.0.1)
  --port <number>    HTTP port (default: PORT or 3000)
  -h, --help         Show this help
`;

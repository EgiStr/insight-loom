import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, resolve, sep } from "node:path";

const PLUGIN = "@egistr/insight-loom";
export type CliOptions = {
  cwd?: string;
  path?: string;
  global?: boolean;
  yes?: boolean;
};

type Config = Record<string, unknown>;

function configPath(options: CliOptions): string {
  if (options.path) {
    if (!isAbsolute(options.path) && options.path.split(/[\\/]/).includes(".."))
      throw new Error("config path traversal is not allowed");
    const candidate = resolve(options.cwd ?? process.cwd(), options.path);
    if (
      !candidate.endsWith(`${sep}opencode.json`) &&
      !candidate.endsWith(`${sep}opencode.jsonc`)
    )
      throw new Error("config path must be opencode.json or opencode.jsonc");
    return candidate;
  }
  if (options.global)
    return join(homedir(), ".config", "opencode", "opencode.json");
  return join(options.cwd ?? process.cwd(), "opencode.json");
}

function parseConfig(text: string): Config {
  try {
    return JSON.parse(text) as Config;
  } catch {
    throw new Error("configuration is malformed JSON");
  }
}

async function load(
  path: string,
): Promise<{ config: Config; exists: boolean }> {
  try {
    return { config: parseConfig(await readFile(path, "utf8")), exists: true };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return { config: {}, exists: false };
    throw error;
  }
}

function plugins(config: Config): unknown[] {
  if (config.plugin === undefined) return [];
  if (!Array.isArray(config.plugin))
    throw new Error("configuration plugin must be an array");
  return config.plugin;
}

export async function runCli(
  command: string,
  options: CliOptions = {},
): Promise<string> {
  const path = configPath(options);
  const loaded = await load(path);
  const current = plugins(loaded.config);
  const configured = current.includes(PLUGIN);
  if (command === "status")
    return `${configured ? "configured" : "not configured"}: ${path}`;
  if (command === "doctor") {
    return `ok: ${path}\nconfig: ${loaded.exists ? "readable" : "missing"}\nplugin: ${configured ? "configured" : "not configured"}`;
  }
  if (command === "init") {
    if (options.global !== true && options.path === undefined) {
      // Project is the safe default; global changes always require --global.
    }
    if (!configured) {
      const updated = { ...loaded.config, plugin: [...current, PLUGIN] };
      await writeFile(path, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
    }
    return `${configured ? "already configured" : "configured"}: ${path}`;
  }
  if (command === "uninstall") {
    if (!options.yes) throw new Error("uninstall requires --yes confirmation");
    if (configured) {
      const remaining = current.filter((entry) => entry !== PLUGIN);
      const updated = { ...loaded.config, plugin: remaining };
      await writeFile(path, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
    }
    return `${configured ? "removed" : "not configured"}: ${path}`;
  }
  throw new Error(`unknown command: ${command}`);
}

function parseArgs(argv: string[]): { command: string; options: CliOptions } {
  const [command = "help", ...args] = argv;
  const options: CliOptions = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--global") options.global = true;
    else if (arg === "--yes") options.yes = true;
    else if (arg === "--path") options.path = args[++i];
    else throw new Error(`unknown option: ${arg}`);
  }
  if (options.global && options.path)
    throw new Error("use either --global or --path, not both");
  return { command, options };
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  try {
    const { command, options } = parseArgs(argv);
    if (command === "help") {
      console.log(
        "Usage: insight-loom <init|status|doctor|uninstall> [--global|--path FILE] [--yes]",
      );
      return;
    }
    console.log(await runCli(command, options));
  } catch (error) {
    console.error(`error: ${(error as Error).message}`);
    process.exitCode = 1;
  }
}

const invokedByNode = Boolean(
  process.argv[1] &&
  (process.argv[1].endsWith(".js") || process.argv[1].endsWith(".mjs")),
);
if (invokedByNode) void main();

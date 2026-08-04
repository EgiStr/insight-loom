export type Plugin = Record<string, (event: any) => unknown>;
export interface NormalizedIdleEvent {
  type?: unknown;
  session?: unknown;
  worktree?: unknown;
  [key: string]: unknown;
}

/** Isolated compatibility adapter: OpenCode releases may change exact hook typings. */
export function normalizeIdleEvent(event: unknown): NormalizedIdleEvent {
  if (event && typeof event === "object") {
    const { type, session, worktree, ...rest } = event as Record<
      string,
      unknown
    >;
    return { type, session, worktree, ...rest };
  }
  return {};
}

export function registerPlugin(plugin: Plugin): Plugin {
  return plugin;
}

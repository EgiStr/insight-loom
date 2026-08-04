export type Plugin = Record<string, (event: any) => unknown>;
export interface NormalizedIdleEvent {
  type?: unknown;
  session?: unknown;
  worktree?: unknown;
  [key: string]: unknown;
}
/** Isolated compatibility adapter: OpenCode releases may change exact hook typings. */
export declare function normalizeIdleEvent(event: unknown): NormalizedIdleEvent;
export declare function registerPlugin(plugin: Plugin): Plugin;

/** Isolated compatibility adapter: OpenCode releases may change exact hook typings. */
export function normalizeIdleEvent(event) {
  if (event && typeof event === "object") {
    const { type, session, worktree, ...rest } = event;
    return { type, session, worktree, ...rest };
  }
  return {};
}
export function registerPlugin(plugin) {
  return plugin;
}

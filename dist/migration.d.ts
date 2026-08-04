export interface MigrationConfig {
  enabled?: boolean;
}
export interface MigrationItem {
  sourcePath: string;
  destinationPath: string;
  bodyPreserved: boolean;
  warning: string;
  approvalClaimed: false;
}
export interface MigrationReport {
  migrated: MigrationItem[];
  skipped: string[];
}
export declare function migrateLegacyDrafts(
  worktree: string,
  config?: MigrationConfig,
): Promise<MigrationReport>;
export declare function rollbackLifecycle(worktree: string): Promise<{
  disabled: boolean;
  path: string;
}>;

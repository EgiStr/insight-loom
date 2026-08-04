import { type LineageReference, type SubsystemStatus } from "./contracts.js";
export interface MemoryEntry {
  entryId?: string;
  id?: string;
  operationId?: string;
  sourceIds?: string[];
  backedBy: LineageReference[] | string[];
  kind: string;
  text: string;
  contentHash?: string;
  createdAt: string;
  updatedAt: string;
  persistenceStatus?: SubsystemStatus;
}
export interface MemoryConfig {
  maxEntries?: number;
  maxEntrySize?: number;
  maxAgeDays?: number;
  crossProject?: boolean;
  optIn?: boolean;
}
export declare function memoryEntryHash(
  entry: Omit<MemoryEntry, "contentHash">,
): string;
export declare function boundMemory(
  entries: MemoryEntry[],
  config?: MemoryConfig,
  now?: Date,
): {
  text: string;
  backedBy: LineageReference[] | string[];
  entryId?: string;
  id?: string;
  operationId?: string;
  sourceIds?: string[];
  kind: string;
  contentHash?: string;
  createdAt: string;
  updatedAt: string;
  persistenceStatus?: SubsystemStatus;
}[];
export declare function exportMemory(
  entries: MemoryEntry[],
  optIn?: boolean,
  config?: MemoryConfig,
): {
  text: string;
  backedBy: LineageReference[] | string[];
  entryId?: string;
  id?: string;
  operationId?: string;
  sourceIds?: string[];
  kind: string;
  contentHash?: string;
  createdAt: string;
  updatedAt: string;
  persistenceStatus?: SubsystemStatus;
}[];
export declare function memoryRoot(worktree: string): string;
export declare function loadMemory(
  worktree: string,
  config?: MemoryConfig,
): Promise<
  {
    text: string;
    backedBy: LineageReference[] | string[];
    entryId?: string;
    id?: string;
    operationId?: string;
    sourceIds?: string[];
    kind: string;
    contentHash?: string;
    createdAt: string;
    updatedAt: string;
    persistenceStatus?: SubsystemStatus;
  }[]
>;
export declare function persistMemory(
  worktree: string,
  entries: MemoryEntry[],
  config?: MemoryConfig,
): Promise<{
  path: string;
  persistenceStatus: SubsystemStatus;
} | null>;

import type { LedgerEntry, TaskLink, QueryFilter } from './types.js';

export interface LedgerStore {
  addEntry(entry: LedgerEntry): Promise<LedgerEntry>;
  getEntry(id: string): Promise<LedgerEntry | undefined>;
  listEntries(filter?: QueryFilter): Promise<LedgerEntry[]>;
  updateEntry(id: string, patch: Partial<Omit<LedgerEntry, 'id' | 'createdAt'>>): Promise<LedgerEntry>;
  deleteEntry(id: string): Promise<boolean>;
  addLink(link: TaskLink): Promise<TaskLink>;
  getLinksForEntry(entryId: string): Promise<TaskLink[]>;
  getLinksForTarget(targetId: string, targetType?: TaskLink['targetType']): Promise<TaskLink[]>;
  deleteLink(id: string): Promise<boolean>;
  listLinks(): Promise<TaskLink[]>;
}

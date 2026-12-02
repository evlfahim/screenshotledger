import { randomUUID } from 'node:crypto';
import type { TaskLink, LinkType } from './types.js';
import type { LedgerStore } from './store.js';

export interface LinkInput {
  entryId: string;
  targetId: string;
  targetType: LinkType;
  label?: string;
  id?: string;
  createdAt?: string;
}

export async function linkEntry(store: LedgerStore, input: LinkInput): Promise<TaskLink> {
  const entry = await store.getEntry(input.entryId);
  if (!entry) throw new Error(`Entry not found: ${input.entryId}`);
  const link: TaskLink = {
    id: input.id ?? randomUUID(),
    entryId: input.entryId,
    targetId: input.targetId,
    targetType: input.targetType,
    label: input.label,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
  return store.addLink(link);
}

export async function linkEntryToNote(store: LedgerStore, entryId: string, noteId: string, label?: string): Promise<TaskLink> {
  return linkEntry(store, { entryId, targetId: noteId, targetType: 'note', label });
}

export async function linkEntryToTask(store: LedgerStore, entryId: string, taskId: string, label?: string): Promise<TaskLink> {
  return linkEntry(store, { entryId, targetId: taskId, targetType: 'task', label });
}

export async function unlink(store: LedgerStore, linkId: string): Promise<boolean> {
  return store.deleteLink(linkId);
}

export async function getLinksForEntry(store: LedgerStore, entryId: string): Promise<TaskLink[]> {
  return store.getLinksForEntry(entryId);
}

export async function getLinksForTarget(store: LedgerStore, targetId: string, targetType?: LinkType): Promise<TaskLink[]> {
  return store.getLinksForTarget(targetId, targetType);
}

/** Bidirectional index over links: entryId -> links and targetId -> links. */
export class LinkIndex {
  private byEntry = new Map<string, TaskLink[]>();
  private byTarget = new Map<string, TaskLink[]>();

  constructor(links: TaskLink[] = []) {
    for (const l of links) this.add(l);
  }

  add(link: TaskLink): void {
    if (!this.byEntry.has(link.entryId)) this.byEntry.set(link.entryId, []);
    this.byEntry.get(link.entryId)!.push(link);
    const key = `${link.targetType}:${link.targetId}`;
    if (!this.byTarget.has(key)) this.byTarget.set(key, []);
    this.byTarget.get(key)!.push(link);
  }

  remove(linkId: string): boolean {
    let removed = false;
    for (const [k, arr] of [...this.byEntry]) {
      const next = arr.filter(l => l.id !== linkId);
      if (next.length !== arr.length) { this.byEntry.set(k, next); removed = true; }
    }
    for (const [k, arr] of [...this.byTarget]) {
      const next = arr.filter(l => l.id !== linkId);
      if (next.length !== arr.length) { this.byTarget.set(k, next); removed = true; }
    }
    return removed;
  }

  forEntry(entryId: string): TaskLink[] {
    return [...(this.byEntry.get(entryId) ?? [])];
  }

  forTarget(targetId: string, targetType?: LinkType): TaskLink[] {
    if (targetType) return [...(this.byTarget.get(`${targetType}:${targetId}`) ?? [])];
    const out: TaskLink[] = [];
    for (const [k, arr] of this.byTarget) {
      if (k.endsWith(`:${targetId}`)) out.push(...arr);
    }
    return out;
  }

  get size(): number {
    return this.byEntry.size ? [...this.byEntry.values()].reduce((n, a) => n + a.length, 0) : 0;
  }

  static async fromStore(store: LedgerStore): Promise<LinkIndex> {
    return new LinkIndex(await store.listLinks());
  }
}

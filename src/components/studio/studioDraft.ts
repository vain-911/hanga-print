import { nanoid } from "nanoid";
import type { PrintSide } from "./previewModel";

export type DraftOptions = {
  color: string;
  size: string | null;
  quantity: number;
  side: PrintSide;
  mode: "edit" | "preview";
};

export type DraftData = DraftOptions & {
  sides: { side: PrintSide; canvas: { objects: Record<string, unknown>[] } }[];
};

type DraftRecord = { revision: string; fileCount: number; data: DraftData };
export class DraftConflict extends Error {}

function completed(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Draft transaction aborted"));
  });
}

function fileRange(key: string) {
  return IDBKeyRange.bound([key, 0], [key, 10]);
}

export async function openStudioDraft(key: string) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("hangaprint-studio-drafts", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("drafts");
      request.result.createObjectStore("files");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.onversionchange = () => db.close();
  try {
    const read = db.transaction(["drafts", "files"]);
    const recordRequest = read.objectStore("drafts").get(key);
    const fileRequest = read.objectStore("files").getAll(fileRange(key));
    await completed(read);
    const record = recordRequest.result as DraftRecord | undefined;
    const files = fileRequest.result as File[];
    if (files.length !== (record?.fileCount ?? 0)) throw new Error("Incomplete draft uploads");
    let revision = record?.revision;

    // IndexedDB serializes these transactions across tabs. Each transaction checks
    // the revision it will replace and commits its metadata and new files together.
    async function write(data: DraftData | null, uploads: File[]) {
      const transaction = db.transaction(["drafts", "files"], "readwrite");
      const done = completed(transaction);
      const drafts = transaction.objectStore("drafts");
      const originals = transaction.objectStore("files");
      const request = drafts.get(key);
      const nextRevision = data ? nanoid() : undefined;
      let conflict = false;
      request.onsuccess = () => {
        const current = request.result as DraftRecord | undefined;
        if (current?.revision !== revision) {
          conflict = true;
          transaction.abort();
          return;
        }
        if (data) {
          for (let i = current?.fileCount ?? 0; i < uploads.length; i++) originals.put(uploads[i], [key, i]);
          drafts.put({ revision: nextRevision, fileCount: uploads.length, data }, key);
        } else {
          drafts.delete(key);
          originals.delete(fileRange(key));
        }
      };
      try {
        await done;
      } catch (error) {
        if (conflict) throw new DraftConflict("This draft changed in another tab.");
        throw error;
      }
      revision = nextRevision;
    }

    return {
      data: record?.data, files,
      save: (data: DraftData, uploads: File[]) => write(data, uploads),
      clear: () => write(null, []),
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

export type DraftStatus = "idle" | "restored" | "saving" | "saved" | "failed" | "unavailable" | "conflict";

export class StudioAutosave {
  private timer?: ReturnType<typeof setTimeout>;
  private pending = false;
  private stopped = false;
  private sequence = 0;
  private lastSnapshot: string;

  constructor(
    private store: Awaited<ReturnType<typeof openStudioDraft>>,
    private snapshot: () => DraftData,
    private uploads: () => File[],
    private report: (status: DraftStatus) => void,
  ) {
    this.lastSnapshot = JSON.stringify(snapshot());
  }

  changed(duringGesture = false) {
    if (this.stopped) return;
    this.pending = true;
    if (duringGesture) {
      this.timer ??= setTimeout(() => this.flush(), 250);
    } else {
      // Several Fabric events can describe one edit. Submit it within this
      // event loop turn, after all layers have their final values.
      queueMicrotask(() => this.flush());
    }
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.pending || this.stopped) return;
    this.pending = false;
    const data = this.snapshot();
    const signature = JSON.stringify(data);
    if (signature === this.lastSnapshot) return;
    this.lastSnapshot = signature;
    const sequence = ++this.sequence;
    this.report("saving");
    this.store.save(data, this.uploads().slice()).then(() => {
      if (!this.stopped && sequence === this.sequence) this.report("saved");
    }).catch(error => {
      if (this.stopped || sequence !== this.sequence) return;
      this.lastSnapshot = "";
      if (error instanceof DraftConflict) {
        this.stopped = true;
        this.report("conflict");
      } else {
        this.pending = true;
        this.report("failed");
      }
    });
  }

  async clear() {
    this.stopped = true;
    clearTimeout(this.timer);
    try {
      await this.store.clear();
    } catch (error) {
      this.stopped = error instanceof DraftConflict;
      this.report(this.stopped ? "conflict" : "failed");
      throw error;
    }
  }

  close() {
    this.flush();
    this.stopped = true;
    this.store.close();
  }
}

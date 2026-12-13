"use client";

/**
 * Recordings live in this browser's IndexedDB, one per conversation, keyed by its id.
 * Nothing is uploaded for storage; audio only leaves the device for transcription.
 */
const DB_NAME = "glinted-audio";
const STORE = "audio";

export interface AudioRecord {
  id: string;
  blob: Blob;
  createdAt: number;
  /** The length of the recording itself (all voices, pauses included). */
  durationSec: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  dbPromise.catch(() => (dbPromise = null));
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = d.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

const subs = new Set<() => void>();
/** Lets open pages notice when audio is deleted (from Settings, say). */
export function onAudioChange(fn: () => void) {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}
const changed = () => subs.forEach((f) => f());

export async function putAudio(rec: AudioRecord): Promise<boolean> {
  try {
    await run("readwrite", (s) => s.put(rec));
    changed();
    return true;
  } catch {
    return false;
  }
}

export async function getAudio(id: string): Promise<AudioRecord | null> {
  try {
    return ((await run<AudioRecord>("readonly", (s) => s.get(id))) as AudioRecord | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function deleteAudio(id: string) {
  try {
    await run("readwrite", (s) => s.delete(id));
    changed();
  } catch {
    /* nothing stored, or storage unavailable */
  }
}

export async function clearAudio() {
  try {
    await run("readwrite", (s) => s.clear());
    changed();
  } catch {
    /* ignore */
  }
}

/**
 * Removes recordings whose conversation is gone (deleted in another tab, or the page
 * closed during the undo window), and ones older than the auto-delete setting.
 */
export async function pruneAudio(keepIds: Set<string>, maxAgeDays: number) {
  try {
    const d = await db();
    const cutoff = maxAgeDays > 0 ? Date.now() - maxAgeDays * 86_400_000 : 0;
    let removed = 0;
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction(STORE, "readwrite");
      const req = tx.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) return;
        const rec = cur.value as AudioRecord;
        // "__" ids are app data, like your voice sample, not conversation recordings.
        if (!rec.id.startsWith("__") && (!keepIds.has(rec.id) || (cutoff && rec.createdAt < cutoff))) {
          cur.delete();
          removed++;
        }
        cur.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (removed) changed();
    return removed;
  } catch {
    return 0;
  }
}

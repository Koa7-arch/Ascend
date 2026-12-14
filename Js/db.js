// ASCEND — IndexedDB layer with versioned, non-destructive migrations.

export const DB_NAME = 'ascend';
export const SCHEMA_VERSION = 1;

export const STORES = [
  'meta', 'profile', 'settings', 'campaigns', 'phases', 'domains', 'baselines', 'goals', 'milestones',
  'habits', 'habitLogs', 'tasks', 'commitments', 'dailyRecords', 'journalEntries', 'reviews', 'achievements',
  'measurements', 'exercises', 'workouts', 'workoutSets', 'nutritionLogs', 'sleepLogs', 'recoveryLogs',
  'workLogs', 'paychecks', 'equipment', 'technicalNotes', 'competencies', 'financialAccounts', 'transactions',
  'budgets', 'financialGoals', 'courses', 'modules', 'lessons', 'assessments', 'flashcards', 'flashcardReviews',
  'learningSessions', 'knowledgeNotes', 'projects', 'projectTasks', 'relationshipRecords', 'communicationLogs',
  'attachments',
];

const INDEXES = {
  dailyRecords: ['date'], journalEntries: ['date', 'category'], goals: ['domain', 'status'], tasks: ['status', 'dueDate'],
  transactions: ['date'], workLogs: ['date'], measurements: ['date'], learningSessions: ['date'], communicationLogs: ['date'],
  phases: ['campaignId'], baselines: ['domain'], technicalNotes: ['date'], commitments: ['status'],
};

/**
 * Migrations: key = target version. Each runs inside the upgrade transaction.
 * Rules: only ever ADD stores/indexes or transform records in place. Never clear user stores.
 */
const MIGRATIONS = {
  1: (db, tx) => {
    for (const name of STORES) {
      const store = db.objectStoreNames.contains(name) ? tx.objectStore(name) : db.createObjectStore(name, { keyPath: 'id' });
      for (const idx of INDEXES[name] || []) if (!store.indexNames.contains(idx)) store.createIndex(idx, idx, { unique: false });
    }
  },
};

let dbPromise = null;
export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) { reject(new Error('This browser does not support IndexedDB, which ASCEND needs to store your records.')); return; }
    const req = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    req.onupgradeneeded = (e) => {
      const db = req.result, tx = req.transaction;
      try {
        for (let v = (e.oldVersion || 0) + 1; v <= SCHEMA_VERSION; v++) MIGRATIONS[v]?.(db, tx);
      } catch (err) { console.error('Migration failed', err); tx.abort(); reject(new Error('Database migration failed: ' + err.message)); }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); location.reload(); };
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('Could not open the database.'));
    req.onblocked = () => reject(new Error('Database upgrade is blocked by another open ASCEND tab. Close other tabs and reload.'));
  });
  return dbPromise;
}

function wrap(req) {
  return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
}
function done(tx) {
  return new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Transaction aborted')); });
}

export function uid(prefix = 'r') {
  const r = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  return `${prefix}-${r}`;
}

function notify(store) { self.dispatchEvent?.(new CustomEvent('ascend:data', { detail: { store } })); }

export async function get(store, id) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).get(id));
}
export async function getAll(store) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).getAll());
}
export async function byIndex(store, index, query) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).index(index).getAll(query));
}
export async function range(store, index, from, to) {
  const r = IDBKeyRange.bound(from, to);
  return byIndex(store, index, r);
}
export async function count(store) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).count());
}
function stamp(store, rec, keep, now) {
  const r = { ...rec };
  if (!r.id) r.id = uid(store.slice(0, 4));
  r.createdAt = r.createdAt || now;
  r.modifiedAt = keep && r.modifiedAt ? r.modifiedAt : now;
  r.schemaVersion = r.schemaVersion || SCHEMA_VERSION;
  return r;
}
/** Insert or update with standard record metadata. */
export async function put(store, rec, { keepTimestamps = false } = {}) {
  if (!rec || typeof rec !== 'object') throw new Error('Invalid record');
  const r = stamp(store, rec, keepTimestamps, new Date().toISOString());
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(r);
  await done(tx);
  notify(store);
  return r;
}
export async function bulkPut(store, recs, opts = {}) {
  if (!recs.length) return 0;
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  const now = new Date().toISOString();
  for (const rec of recs) os.put(stamp(store, rec, opts.keepTimestamps, now));
  await done(tx);
  notify(store);
  return recs.length;
}
export async function del(store, id) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  await done(tx);
  notify(store);
}
export async function clearStore(store) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).clear();
  await done(tx);
  notify(store);
}
export async function dumpAll() {
  const db = await openDB();
  const tx = db.transaction(STORES);
  const out = {};
  await Promise.all(STORES.map(async (s) => { out[s] = await wrap(tx.objectStore(s).getAll()); }));
  return out;
}

/* Separate tiny database for the protective snapshot taken before a destructive restore. */
export function safetyDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open('ascend-safety', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('snapshots', { keyPath: 'id' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
export async function saveSafetySnapshot(backupObj) {
  const db = await safetyDB();
  const tx = db.transaction('snapshots', 'readwrite');
  tx.objectStore('snapshots').put({ id: 'last', savedAt: new Date().toISOString(), backup: backupObj });
  await done(tx);
}
export async function loadSafetySnapshot() {
  const db = await safetyDB();
  return wrap(db.transaction('snapshots').objectStore('snapshots').get('last'));
}

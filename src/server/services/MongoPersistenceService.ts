import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Binary, MongoClient, type Collection } from 'mongodb';
import type { AppDatabase } from '../repositories/Database.ts';

export interface MongoSnapshotDocument {
  _id: string;
  data: Buffer | Uint8Array | Binary;
  sha256: string;
  sizeBytes: number;
  updatedAt: string;
  counts?: {
    users: number;
    sessions: number;
    contracts: number;
    milestones: number;
    auditLogs: number;
  };
}

export interface MongoSnapshotStore {
  connect(): Promise<void>;
  loadSnapshot(snapshotId: string): Promise<MongoSnapshotDocument | null>;
  saveSnapshot(doc: MongoSnapshotDocument): Promise<void>;
  close(): Promise<void>;
}

export interface MongoPersistenceStatus {
  configured: boolean;
  connected: boolean;
  dbName: string;
  collectionName: string;
  snapshotId: string;
  hydratedOnBoot: boolean;
  lastSyncedAt: string | null;
  lastSyncSizeBytes: number;
  lastSyncSha256: string | null;
  lastError: string | null;
}

export interface MongoPersistenceOptions {
  uri?: string;
  dbName?: string;
  collectionName?: string;
  snapshotId?: string;
  customStore?: MongoSnapshotStore;
}

class AtlasSnapshotStore implements MongoSnapshotStore {
  private readonly uri: string;
  private readonly dbName: string;
  private readonly collectionName: string;
  private client: MongoClient | null = null;
  private collection: Collection<MongoSnapshotDocument> | null = null;

  constructor(uri: string, dbName: string, collectionName: string) {
    this.uri = uri;
    this.dbName = dbName;
    this.collectionName = collectionName;
  }

  public async connect(): Promise<void> {
    if (this.client && this.collection) {
      return;
    }
    const client = new MongoClient(this.uri, {
      serverSelectionTimeoutMS: 10_000,
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 15_000,
      maxPoolSize: 5,
    });
    await client.connect();
    const db = client.db(this.dbName);
    await db.command({ ping: 1 });
    this.client = client;
    this.collection = db.collection<MongoSnapshotDocument>(this.collectionName);
  }

  public async loadSnapshot(snapshotId: string): Promise<MongoSnapshotDocument | null> {
    if (!this.collection) {
      await this.connect();
    }
    return (await this.collection!.findOne({ _id: snapshotId })) ?? null;
  }

  public async saveSnapshot(doc: MongoSnapshotDocument): Promise<void> {
    if (!this.collection) {
      await this.connect();
    }
    const mongoDoc: MongoSnapshotDocument = {
      ...doc,
      data: doc.data instanceof Binary ? doc.data : new Binary(Buffer.from(doc.data)),
    };
    await this.collection!.replaceOne({ _id: doc._id }, mongoDoc, { upsert: true });
  }

  public async close(): Promise<void> {
    const client = this.client;
    this.client = null;
    this.collection = null;
    if (client) {
      await client.close();
    }
  }
}

function toBuffer(raw: Buffer | Uint8Array | Binary): Buffer {
  if (Buffer.isBuffer(raw)) return raw;
  if (raw instanceof Binary) return Buffer.from(raw.buffer);
  return Buffer.from(raw);
}

function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function safeTableCount(db: AppDatabase, tableName: string): number {
  const allowedTables = new Set(['users', 'sessions', 'contracts', 'milestones', 'audit_logs']);
  if (!allowedTables.has(tableName)) return 0;
  try {
    const row = db.raw.prepare(`SELECT COUNT(*) AS cnt FROM ${tableName};`).get() as {
      cnt?: number;
    };
    return Number(row?.cnt ?? 0);
  } catch {
    return 0;
  }
}

/**
 * MongoDB Atlas Persistence Bridge for Veridex SQLite State.
 *
 * Hydrates the SQLite database file from MongoDB Atlas on server boot and flushes
 * WAL-checkpointed snapshots back to Atlas on every mutating HTTP response and on
 * graceful shutdown. Preserves 100% of existing ACID SQLite transactions while making
 * Render free-tier deployments fully durable across restarts, sleep/wake, and redeploys.
 */
export class MongoPersistenceService {
  private readonly uri: string;
  private readonly dbName: string;
  private readonly collectionName: string;
  private readonly snapshotId: string;
  private readonly store: MongoSnapshotStore | null;

  private connected = false;
  private hydratedOnBoot = false;
  private lastSyncedAt: string | null = null;
  private lastSyncSizeBytes = 0;
  private lastSyncSha256: string | null = null;
  private lastError: string | null = null;

  private syncInFlight: Promise<boolean> | null = null;
  private pendingResyncDb: AppDatabase | null = null;

  constructor(options?: MongoPersistenceOptions) {
    this.uri = (options?.uri ?? process.env.MONGODB_URI ?? '').trim();
    this.dbName = (options?.dbName ?? process.env.MONGODB_DB_NAME ?? 'veridex').trim() || 'veridex';
    this.collectionName =
      (options?.collectionName ?? process.env.MONGODB_SNAPSHOT_COLLECTION ?? 'veridex_sqlite_snapshots').trim() ||
      'veridex_sqlite_snapshots';
    this.snapshotId =
      (options?.snapshotId ?? process.env.MONGODB_SNAPSHOT_ID ?? 'primary').trim() || 'primary';

    if (options?.customStore) {
      this.store = options.customStore;
    } else if (this.uri) {
      this.store = new AtlasSnapshotStore(this.uri, this.dbName, this.collectionName);
    } else {
      this.store = null;
    }
  }

  public isEnabled(): boolean {
    return this.store !== null;
  }

  public getStatus(): MongoPersistenceStatus {
    return {
      configured: this.isEnabled(),
      connected: this.connected,
      dbName: this.dbName,
      collectionName: this.collectionName,
      snapshotId: this.snapshotId,
      hydratedOnBoot: this.hydratedOnBoot,
      lastSyncedAt: this.lastSyncedAt,
      lastSyncSizeBytes: this.lastSyncSizeBytes,
      lastSyncSha256: this.lastSyncSha256,
      lastError: this.lastError,
    };
  }

  public async connect(): Promise<boolean> {
    if (!this.store) return false;
    try {
      await this.store.connect();
      this.connected = true;
      this.lastError = null;
      return true;
    } catch (err) {
      this.connected = false;
      this.lastError = err instanceof Error ? err.message : 'MongoDB connection failed.';
      return false;
    }
  }

  /**
   * Restores the latest persisted SQLite database snapshot from MongoDB Atlas
   * into `targetDbPath` before AppDatabase opens SQLite.
   */
  public async hydrateToFile(targetDbPath: string): Promise<boolean> {
    if (!this.store || !targetDbPath || targetDbPath === ':memory:') {
      return false;
    }
    const ok = await this.connect();
    if (!ok) {
      return false;
    }

    try {
      const doc = await this.store.loadSnapshot(this.snapshotId);
      if (!doc || !doc.data) {
        return false;
      }
      const buf = toBuffer(doc.data);
      if (buf.length < 100) {
        return false;
      }

      const actualHash = sha256Hex(buf);
      if (doc.sha256 && doc.sha256 !== actualHash) {
        this.lastError = 'MongoDB snapshot checksum mismatch; skipping corrupted snapshot restore.';
        return false;
      }

      const resolvedTarget = path.resolve(targetDbPath);
      const dir = path.dirname(resolvedTarget);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Remove stale WAL/SHM sidecars before swapping the primary SQLite file
      for (const suffix of ['-wal', '-shm']) {
        const sidecar = `${resolvedTarget}${suffix}`;
        if (fs.existsSync(sidecar)) {
          try {
            fs.unlinkSync(sidecar);
          } catch {
            // Ignore cleanup failure
          }
        }
      }

      const tmpPath = `${resolvedTarget}.atlas.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, buf);
      fs.renameSync(tmpPath, resolvedTarget);

      this.hydratedOnBoot = true;
      this.lastSyncSha256 = actualHash;
      this.lastSyncSizeBytes = buf.length;
      this.lastSyncedAt = doc.updatedAt ?? new Date().toISOString();
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Failed to hydrate SQLite from MongoDB Atlas.';
      return false;
    }
  }

  /**
   * Flushes SQLite WAL into the main DB file and persists an atomic snapshot to MongoDB Atlas.
   * Serializes concurrent callers so overlapping requests never race.
   */
  public async syncFromDatabase(db: AppDatabase): Promise<boolean> {
    if (!this.store || !db.filePath || db.filePath === ':memory:') {
      return false;
    }

    if (this.syncInFlight) {
      this.pendingResyncDb = db;
      await this.syncInFlight;
      if (this.pendingResyncDb) {
        const nextDb = this.pendingResyncDb;
        this.pendingResyncDb = null;
        return this.syncFromDatabase(nextDb);
      }
      return this.connected;
    }

    const run = async (): Promise<boolean> => {
      try {
        if (!this.connected) {
          const ok = await this.connect();
          if (!ok) return false;
        }

        db.checkpointWal('TRUNCATE');
        if (!fs.existsSync(db.filePath)) {
          return false;
        }
        const buf = fs.readFileSync(db.filePath);
        if (buf.length === 0) {
          return false;
        }

        const digest = sha256Hex(buf);
        if (digest === this.lastSyncSha256) {
          return true;
        }

        const nowIso = new Date().toISOString();
        const doc: MongoSnapshotDocument = {
          _id: this.snapshotId,
          data: buf,
          sha256: digest,
          sizeBytes: buf.length,
          updatedAt: nowIso,
          counts: {
            users: safeTableCount(db, 'users'),
            sessions: safeTableCount(db, 'sessions'),
            contracts: safeTableCount(db, 'contracts'),
            milestones: safeTableCount(db, 'milestones'),
            auditLogs: safeTableCount(db, 'audit_logs'),
          },
        };

        await this.store!.saveSnapshot(doc);
        this.connected = true;
        this.lastSyncedAt = nowIso;
        this.lastSyncSizeBytes = buf.length;
        this.lastSyncSha256 = digest;
        this.lastError = null;
        return true;
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : 'Failed to sync SQLite snapshot to MongoDB Atlas.';
        return false;
      }
    };

    this.syncInFlight = run().finally(() => {
      this.syncInFlight = null;
    });

    const result = await this.syncInFlight;
    if (this.pendingResyncDb) {
      const nextDb = this.pendingResyncDb;
      this.pendingResyncDb = null;
      return this.syncFromDatabase(nextDb);
    }
    return result;
  }

  public async flushAndClose(db?: AppDatabase): Promise<void> {
    if (!this.store) return;
    try {
      if (db) {
        await this.syncFromDatabase(db);
      }
    } finally {
      try {
        await this.store.close();
      } catch {
        // Ignore close errors during shutdown
      }
      this.connected = false;
    }
  }
}

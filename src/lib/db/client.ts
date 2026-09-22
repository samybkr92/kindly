import 'server-only';
import { MongoClient, type Db } from 'mongodb';

/**
 * MongoDB connection, server-only.
 *
 * The client is cached on globalThis because Next.js dev reloads this module on
 * every edit; without the cache each reload would open a fresh connection pool
 * and exhaust the Atlas connection limit within minutes.
 */

const dbName = process.env.MONGODB_DB ?? 'kindly';

declare global {
  // eslint-disable-next-line no-var
  var __kindlyMongo: { client: MongoClient; promise: Promise<MongoClient> } | undefined;
}

/**
 * The missing-URI check lives HERE, not at module scope.
 *
 * `next build` imports the whole module graph to collect page data, so a throw
 * at module scope makes the BUILD fail whenever MONGODB_URI is absent from the
 * build environment — which is exactly what broke the first Vercel deploy. A
 * build must never depend on a live database; the failure belongs at the first
 * query instead.
 */
function connect(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Locally: copy .env.example to .env.local and add ' +
        'your Atlas connection string. On Vercel: add it under Project Settings ' +
        '> Environment Variables.'
    );
  }

  if (!global.__kindlyMongo) {
    const client = new MongoClient(uri, {
      // Atlas is a replica set, so reads and writes get real durability
      // guarantees. `majority` is what makes change streams and read-your-writes
      // behave predictably across the app.
      retryWrites: true,
      writeConcern: { w: 'majority' },
      maxPoolSize: 10,
    });
    global.__kindlyMongo = { client, promise: client.connect() };
  }
  return global.__kindlyMongo.promise;
}

export async function getDb(): Promise<Db> {
  const client = await connect();
  return client.db(dbName);
}

/** The raw client, for the Auth.js adapter and for change streams. */
export function getMongoClientPromise(): Promise<MongoClient> {
  return connect();
}

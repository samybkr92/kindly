import 'server-only';
import { MongoClient, type Db } from 'mongodb';

/**
 * MongoDB connection, server-only.
 *
 * The client is cached on globalThis because Next.js dev reloads this module on
 * every edit; without the cache each reload would open a fresh connection pool
 * and exhaust the Atlas connection limit within minutes.
 */

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB ?? 'kindly';

if (!uri) {
  throw new Error(
    'MONGODB_URI is not set. Copy .env.example to .env.local and add your ' +
      'Atlas connection string.'
  );
}

declare global {
  // eslint-disable-next-line no-var
  var __kindlyMongo: { client: MongoClient; promise: Promise<MongoClient> } | undefined;
}

function connect(): Promise<MongoClient> {
  if (!global.__kindlyMongo) {
    const client = new MongoClient(uri!, {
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

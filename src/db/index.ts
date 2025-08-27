"use server"

import { PrismaClient } from '@prisma/client'
import path from 'path'
import fs from 'fs/promises'
import { getBiblesPath, getBibleDatabasePath } from "../utils/paths";

// Returns all available SQLite files in src/bibles/sqlite
export async function getAvailableSqliteFiles(): Promise<string[]> {
  const sqliteDir = getBiblesPath();
  try {
    const files = await fs.readdir(sqliteDir);
    return files.filter(
      (file) => file.endsWith(".bbl.mybible") || file.endsWith(".db")
    );
  } catch {
    return [];
  }
}

// Returns all available database files in 'data' directory
export async function getAllDatabaseNames(): Promise<string[]> {
  const dataDir = getBiblesPath();
  try {
    const files = await fs.readdir(dataDir);
    return files
      .filter((file) => file.endsWith(".bbl.mybible"))
      .map((file) => file.replace(".bbl.mybible", ""))
      .sort();
  } catch {
    return [];
  }
}

// Create a new database file (touch)
export async function createDatabaseFile(dbName: string): Promise<void> {
  const dbPath = getBibleDatabasePath(dbName);
  await fs.writeFile(dbPath, "");
}

// Delete a database file
export async function deleteDatabaseFile(dbName: string): Promise<void> {
  const dbPath = path.join(process.cwd(), "data", `${dbName}.db`);
  try {
    await fs.unlink(dbPath);
  } catch {}
}

// Get a Prisma client for a given database name
export async function getDb(dbName: string): Promise<PrismaClient> {
  const dbPath = getBibleDatabasePath(dbName);
  console.log(`[getDb] dbName: ${dbName}`);
  console.log(`[getDb] dbPath: ${dbPath}`);
  return new PrismaClient({
    datasources: { db: { url: `file:${dbPath}` } },
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
}

// Run an async operation with a Prisma client
export async function withDb<T>(
  dbName: string,
  operation: (db: PrismaClient) => Promise<T>
): Promise<T> {
  const client = await getDb(dbName);
  console.log(`Connecting to database: ${dbName}`);
  // console.log({client});
  try {
    return await operation(client);
  } finally {
    await client.$disconnect();
  }
}

// Get stats for a database file
export async function getDatabaseStats(
  dbName: string
): Promise<{ name: string; fileSize: number; lastModified: Date | null }> {
  const dbPath = getBibleDatabasePath(dbName);
  try {
    const stats = await fs.stat(dbPath);
    return {
      name: dbName,
      fileSize: Math.round(stats.size / 1024), // KB
      lastModified: stats.mtime,
    };
  } catch {
    return {
      name: dbName,
      fileSize: 0,
      lastModified: null,
    };
  }
}
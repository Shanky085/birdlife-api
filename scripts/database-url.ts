import { existsSync } from 'node:fs';

/** `DATABASE_URL` from the environment or `.env.local`; fails when neither sets it. */
export function databaseUrl(): string {
  if (!process.env.DATABASE_URL && existsSync('.env.local')) {
    process.loadEnvFile('.env.local');
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL to the name lists database.');
  return url;
}

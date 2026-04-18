import type { Env } from "../types";

export async function getCached<T>(
  key: string,
  env: Env
): Promise<T | null> {
  try {
    const data = await env.CACHE.get(key, "json");
    return data as T | null;
  } catch {
    return null;
  }
}

export async function setCache(
  key: string,
  value: unknown,
  ttlSeconds: number,
  env: Env
): Promise<void> {
  try {
    await env.CACHE.put(key, JSON.stringify(value), {
      expirationTtl: ttlSeconds,
    });
  } catch (err) {
    console.error(`KV write error for key ${key}:`, err);
  }
}

export async function deleteCache(key: string, env: Env): Promise<void> {
  try {
    await env.CACHE.delete(key);
  } catch (err) {
    console.error(`KV delete error for key ${key}:`, err);
  }
}

// Batch get for listing pages
export async function getCachedQuotes(
  exchange: "US" | "NSE",
  env: Env
): Promise<Record<string, unknown> | null> {
  return getCached(`quotes:${exchange.toLowerCase()}`, env);
}

export async function setCachedQuotes(
  exchange: "US" | "NSE",
  data: unknown,
  env: Env
): Promise<void> {
  await setCache(`quotes:${exchange.toLowerCase()}`, data, 900, env);
}

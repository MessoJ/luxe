"use server"

import { sdk } from "@lib/config"
import { z } from "zod"
import { getAuthHeaders } from "./cookies"

const querySchema = z.string().trim().min(1).max(160)

export type SearchHistoryEntry = {
  id: string
  query: string
  created_at: string
}

async function customerHeaders() {
  const headers = await getAuthHeaders()
  if (!("authorization" in headers)) {
    throw new Error("Sign in to manage search history.")
  }
  return headers
}

export async function listSearchHistory(): Promise<SearchHistoryEntry[]> {
  const response = await sdk.client.fetch<{ entries: SearchHistoryEntry[] }>(
    "/store/search-history",
    {
      method: "GET",
      headers: await customerHeaders(),
      cache: "no-store",
    },
  )
  return response.entries
}

export async function recordSearchHistory(
  query: string,
): Promise<SearchHistoryEntry> {
  const normalizedQuery = querySchema.parse(query)
  const response = await sdk.client.fetch<{ entry: SearchHistoryEntry }>(
    "/store/search-history",
    {
      method: "POST",
      body: { query: normalizedQuery },
      headers: await customerHeaders(),
      cache: "no-store",
    },
  )
  return response.entry
}

export async function deleteSearchHistoryEntry(id: string): Promise<void> {
  const entryId = z.string().min(1).parse(id)
  await sdk.client.fetch(`/store/search-history/${encodeURIComponent(entryId)}`, {
    method: "DELETE",
    headers: await customerHeaders(),
    cache: "no-store",
  })
}

export async function clearSearchHistory(): Promise<void> {
  await sdk.client.fetch("/store/search-history", {
    method: "DELETE",
    headers: await customerHeaders(),
    cache: "no-store",
  })
}

"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/club-client";
import type {
  AdminClub,
  AdminDemand,
  AdminOverview,
  AdminRevenue,
  AdminSection,
  AdminStudent,
} from "@/lib/admin-types";

type Sections = {
  overview: AdminOverview;
  students: AdminStudent[];
  clubs: AdminClub[];
  demand: AdminDemand[];
  revenue: AdminRevenue;
};
type Entry = { data: unknown; error: string | null; status: number; at: number; loading: boolean };

const EMPTY: Entry = { data: null, error: null, status: 0, at: 0, loading: false };
/** Switching pages shows what's already loaded at once, then refreshes if it's older than this. */
const FRESH_MS = 60_000;

/* Lives only while the dashboard is open. resetAdminData() empties it on the way out. */
let cache = new Map<AdminSection, Entry>();
let generation = 0;
const listeners = new Set<() => void>();

function write(section: AdminSection, entry: Entry) {
  cache.set(section, entry);
  for (const listener of listeners) listener();
}

export async function loadAdminData(section: AdminSection, force = false) {
  const before = cache.get(section) ?? EMPTY;
  if (before.loading || (!force && before.data && Date.now() - before.at < FRESH_MS)) return;
  const started = generation;
  write(section, { ...before, loading: true });
  const res = await apiFetch<unknown>(`/api/admin/${section}`);
  if (started !== generation) return;
  write(
    section,
    res.data
      ? { data: res.data, error: null, status: res.status, at: Date.now(), loading: false }
      : { ...before, error: res.error, status: res.status, loading: false },
  );
}

export function refreshAdminData() {
  for (const section of cache.keys()) void loadAdminData(section, true);
}

export function resetAdminData() {
  generation += 1;
  cache = new Map();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAdminData<S extends AdminSection>(section: S) {
  const entry = useSyncExternalStore(
    subscribe,
    () => cache.get(section) ?? EMPTY,
    () => EMPTY,
  );
  useEffect(() => {
    void loadAdminData(section);
  }, [section]);
  const reload = useCallback(() => void loadAdminData(section, true), [section]);
  return { ...entry, data: entry.data as Sections[S] | null, reload };
}

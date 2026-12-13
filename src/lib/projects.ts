// Creating, renaming, archiving and deleting projects. These need a connection
// (everyone's project list changes), so they go straight to the server.
// The database enforces who may do each: admins create, rename and archive;
// only account owners delete.

import type { Project } from './database.types';
import { teamErrorMessage } from './data/team';
import { PHOTO_BUCKET } from './offline/outbox';
import { db } from './supabase';

function cleanName(name: string): string {
  const n = name.trim().replace(/\s+/g, ' ');
  if (!n) throw new Error('Enter a project name.');
  if (n.length > 200) throw new Error('Keep the name under 200 characters.');
  return n;
}

function fail(error: { message?: string } | null): void {
  if (error) throw new Error(teamErrorMessage(error).replace('Changes to the team', 'Changes to projects'));
}

export async function createProject(name: string): Promise<Project> {
  const { data, error } = await db().from('projects').insert({ name: cleanName(name) }).select().single();
  fail(error);
  return data!;
}

export async function renameProject(id: string, name: string): Promise<void> {
  const { error } = await db().from('projects').update({ name: cleanName(name) }).eq('id', id);
  fail(error);
}

export async function setProjectArchived(id: string, archived: boolean): Promise<void> {
  const { error } = await db().from('projects').update({ archived }).eq('id', id);
  fail(error);
}

/**
 * Delete a project with all its reports, notes, near misses and photos.
 * The database removes the rows (they cascade); the picture files are removed
 * first so none are left behind in storage.
 */
export async function deleteProject(id: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const paths: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from('photos').select('storage_path').eq('project_id', id).range(from, from + 999);
    fail(error);
    paths.push(...(data ?? []).map((p) => p.storage_path));
    if (!data || data.length < 1000) break;
  }
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db().storage.from(PHOTO_BUCKET).remove(paths.slice(i, i + 100));
    fail(error);
    onProgress?.(Math.min(i + 100, paths.length), paths.length);
  }
  const { error } = await db().from('projects').delete().eq('id', id);
  fail(error);
}

// Favorites are kept per person on each device, as in the prototype.
const favKey = (userId: string) => `crew-favorites:${userId}`;

export function loadFavorites(userId: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(favKey(userId)) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveFavorites(userId: string, ids: string[]): void {
  localStorage.setItem(favKey(userId), JSON.stringify(ids));
}

/** Favorites first, then by name. */
export function sortProjects<T extends { id: string; name: string }>(projects: T[], favorites: string[]): T[] {
  const fav = new Set(favorites);
  return [...projects].sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

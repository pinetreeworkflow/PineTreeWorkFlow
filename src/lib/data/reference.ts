import { useMemo } from 'react';
import type { Profile, Project } from '../database.types';
import { db } from '../supabase';
import { must, useCached } from './useCached';

export const DEFAULT_WORK_TYPES = ['Control', 'Boundary', 'Prelim', 'Staking', 'Grading', 'As-Built', 'UAV (Drone)', 'Truck Maintenance'];

/** Everyone on the team (for names, colors and pictures on reports). */
export function useTeam(userId: string) {
  const q = useCached('team', userId, async () => must(await db().from('profiles').select('*').order('full_name')));
  const byId = useMemo(() => new Map((q.data ?? []).map((p) => [p.id, p] as const)), [q.data]);
  return { team: q.data ?? [], byId };
}

/** The work types an account owner has set up, in their order. */
export function useWorkTypes(userId: string): string[] {
  const q = useCached('work_types', userId, async () =>
    must(await db().from('work_types').select('*').eq('active', true).order('sort_order')).map((w) => w.name),
  );
  return q.data?.length ? q.data : DEFAULT_WORK_TYPES;
}

/** All projects, archived ones included (screens filter them). */
export function useProjects(userId: string) {
  return useCached('projects-all', userId, async () => must(await db().from('projects').select('*').order('name')) as Project[]);
}

export function personName(byId: Map<string, Profile>, id: string): string {
  return byId.get(id)?.full_name ?? 'Former team member';
}

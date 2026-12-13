// Suggestions anyone can send, and the account owners' Requests inbox.

import { useEffect } from 'react';
import type { Profile, Suggestion, SuggestionStatus } from '../database.types';
import { enqueueInsert } from '../offline/outbox';
import { db, supabase } from '../supabase';
import { teamErrorMessage } from './team';
import { must, useCached } from './useCached';

export const SUGGESTION_TABS: Array<{ status: SuggestionStatus; label: string; empty: string }> = [
  { status: 'new', label: 'New', empty: 'No new suggestions.' },
  { status: 'saved', label: 'Saved for later', empty: 'Nothing saved for later.' },
  { status: 'done', label: 'Completed', empty: 'No completed changes yet.' },
  { status: 'dismissed', label: 'Trash', empty: 'The trash is empty.' },
];

/** Send a suggestion to the account owners. Saved on the device first, so it works offline. */
export async function sendSuggestion(userId: string, body: string): Promise<void> {
  const text = body.trim();
  if (!text) throw new Error('Please type a suggestion.');
  if (text.length > 5000) throw new Error('Keep it under 5,000 characters.');
  await enqueueInsert(userId, 'suggestions', { id: crypto.randomUUID(), user_id: userId, body: text, status: 'new' });
}

/** Every suggestion (account owners only; others get just their own from the server). */
export function useSuggestions(userId: string) {
  const q = useCached<Suggestion[]>('suggestions', userId, async () =>
    must(await db().from('suggestions').select('*').order('created_at', { ascending: false })),
  );
  useLive(q.reload, 'suggestions-inbox');
  return q;
}

/** Number of new suggestions, for the badge on the Requests button. */
export function useNewSuggestionCount(me: Profile): number {
  const isOwner = me.role === 'owner';
  const q = useCached<number>(isOwner ? 'suggestions-new-count' : null, me.id, async () => {
    const { count, error } = await db().from('suggestions').select('id', { count: 'exact', head: true }).eq('status', 'new');
    if (error) throw new Error(error.message);
    return count ?? 0;
  });
  useLive(isOwner ? q.reload : null, 'suggestions-badge');
  return q.data ?? 0;
}

function useLive(reload: (() => Promise<void>) | null, name: string) {
  useEffect(() => {
    if (!reload || !supabase) return;
    const client = supabase;
    const ch = client
      .channel(name)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'suggestions' }, () => void reload())
      .subscribe();
    return () => void client.removeChannel(ch);
  }, [reload, name]);
}

/** Move a suggestion between tabs. The server records who did it and when. */
export async function setSuggestionStatus(id: string, status: SuggestionStatus, completionNote?: string): Promise<void> {
  const patch: { status: SuggestionStatus; completion_note?: string } = { status };
  if (completionNote !== undefined) patch.completion_note = completionNote.trim();
  const { error } = await db().from('suggestions').update(patch).eq('id', id);
  if (error) throw new Error(teamErrorMessage(error).replace('Changes to the team', 'This'));
}

export async function deleteSuggestion(id: string): Promise<void> {
  const { error } = await db().from('suggestions').delete().eq('id', id);
  if (error) throw new Error(teamErrorMessage(error).replace('Changes to the team', 'This'));
}

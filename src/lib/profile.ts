// Your own profile: picture, password, deleting your account. These need a connection.

import { MIN_PASSWORD_LENGTH } from '../config';
import { friendlyAuthError } from '../auth/errors';
import { AVATAR_BUCKET } from './data/photoUrls';
import { forgetUser } from './offline/outbox';
import { db } from './supabase';

const offlineText = 'No connection. Try again when you have signal or Wi-Fi.';
const isNetwork = (m: string) => /failed to fetch|network|load failed/i.test(m);

/** Save a new (already cropped) profile picture and remove the old file. */
export async function setAvatar(userId: string, picture: Blob, oldPath: string | null): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const up = await db().storage.from(AVATAR_BUCKET).upload(path, picture, { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw new Error(isNetwork(up.error.message) ? offlineText : up.error.message);
  const { error } = await db().from('profiles').update({ avatar_path: path }).eq('id', userId);
  if (error) {
    await db().storage.from(AVATAR_BUCKET).remove([path]);
    throw new Error(isNetwork(error.message) ? offlineText : error.message);
  }
  if (oldPath) await db().storage.from(AVATAR_BUCKET).remove([oldPath]);
  return path;
}

export async function removeAvatar(userId: string, oldPath: string): Promise<void> {
  const { error } = await db().from('profiles').update({ avatar_path: null }).eq('id', userId);
  if (error) throw new Error(isNetwork(error.message) ? offlineText : error.message);
  await db().storage.from(AVATAR_BUCKET).remove([oldPath]);
}

export async function changePassword(password: string, repeat: string): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (password !== repeat) throw new Error('The two passwords don’t match.');
  const { error } = await db().auth.updateUser({ password });
  if (error) throw new Error(friendlyAuthError(error));
}

/**
 * Delete your account. Your reports and photos stay with the company under
 * "Former team member"; your name, email, picture and sign-in are removed.
 */
export async function deleteMyAccount(userId: string, avatarPath: string | null): Promise<void> {
  if (avatarPath) await db().storage.from(AVATAR_BUCKET).remove([avatarPath]);
  const { error } = await db().rpc('delete_my_account');
  if (error) throw new Error(isNetwork(error.message) ? offlineText : error.message);
  await forgetUser(userId);
  localStorage.removeItem(`crew-favorites:${userId}`);
  await db().auth.signOut({ scope: 'local' });
}

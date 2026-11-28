/**
 * "Save changes" on Change my info. Everything follows the account to another
 * phone: the name through the root layout (setMyName), the avatar colour and
 * the home spot with its district through the server. In demo mode it all
 * stays on this phone.
 */
import { changeHomeSpot } from '@/features/auth/onboarding';
import { backendEnabled, saveAvatar } from '@/features/community/backend';
import type { Court } from '@/features/courts/osm';
import type { DistrictId } from '@/features/districts/districts';
import { isSignedIn, type AvatarColorId } from '@/features/profile/profile';
import { getProfile, updateProfile } from '@/features/profile/store';

export type MyInfo = { name: string; district: DistrictId; avatarColor: AvatarColorId; home?: Court };

/** Nothing is lost on failure: what's on the phone is kept, and only the home spot reports it. */
export async function saveMyInfo(next: MyInfo): Promise<{ ok: true } | { ok: false; reason: 'unavailable' }> {
  const profile = getProfile();
  if (!isSignedIn(profile)) return { ok: true };

  const colorChanged = next.avatarColor !== (profile.avatarColor ?? 'violet');
  updateProfile({ name: next.name, avatarColor: next.avatarColor });
  if (colorChanged && backendEnabled) {
    saveAvatar(next.avatarColor).catch((e: unknown) => console.warn('Saving the avatar colour failed; it stays on this phone:', e));
  }

  const homeChanged = next.home !== undefined && next.home.id !== profile.homeCourtId;
  const districtChanged = next.district !== profile.district;
  if (next.home && (homeChanged || districtChanged)) {
    // The server keeps the district together with the home spot.
    return changeHomeSpot({ district: next.district, court: next.home });
  }
  if (districtChanged) updateProfile({ district: next.district });
  return { ok: true };
}

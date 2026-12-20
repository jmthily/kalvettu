/**
 * Pure entitlement checks used by API write paths.
 * Remembrance (plan id `free`) keeps only the basic memorial features.
 */

import { ForbiddenException } from '@nestjs/common';
import type { FeatureKey } from '../catalogue/product-catalogue.v2';
import type { EffectiveEntitlements } from './compose-entitlements';

export const BOOK_UPDATE_FIELDS = [
  'bookSectionOrder',
  'bookPhotoMode',
  'bookSelectedPhotoIds',
  'bookTributeMode',
  'bookTributeIds',
  'bookCoverMode',
  'bookCoverMediaId',
  'bookCoverBottomMediaId',
  'bookSamarpanam',
  'bookPanchapuranam',
  'bookSivapuranam',
  'bookMudivurai',
  'bookNanriNavilal',
  'bookConfig',
] as const;

export const PORTRAIT_DECOR_FIELDS = [
  'portraitFrameStyle',
  'portraitGarland',
  'portraitGarlandStyle',
  'portraitGesturePlacement',
  'portraitRichDecor',
  'portraitBackdrop',
] as const;

export function featureDeniedMessage(feature: FeatureKey): string {
  return `This memorial is on Remembrance and does not include ${feature}. Upgrade to use this feature.`;
}

export function assertHasFeature(
  ent: EffectiveEntitlements,
  feature: FeatureKey,
): void {
  if (!ent.features.includes(feature)) {
    throw new ForbiddenException(featureDeniedMessage(feature));
  }
}

export function hasEventTypeAccess(
  features: FeatureKey[],
  eventType?: string,
): boolean {
  if (features.includes('events')) return true;
  if (!eventType) {
    return (
      features.includes('day31Invitation') ||
      features.includes('anniversaryInvitation')
    );
  }
  if (eventType === 'day_31') return features.includes('day31Invitation');
  if (eventType === 'death_anniversary') {
    return features.includes('anniversaryInvitation');
  }
  return false;
}

export function assertEventTypeAccess(
  ent: EffectiveEntitlements,
  eventType?: string,
): void {
  if (!hasEventTypeAccess(ent.features, eventType)) {
    throw new ForbiddenException(
      featureDeniedMessage(
        eventType === 'day_31'
          ? 'day31Invitation'
          : eventType === 'death_anniversary'
            ? 'anniversaryInvitation'
            : 'events',
      ),
    );
  }
}

export function countHtmlTags(html: string, tag: string): number {
  const re = new RegExp(`<${tag}\\b`, 'gi');
  return (html.match(re) ?? []).length;
}

export function assertTributeContentAllowed(
  ent: EffectiveEntitlements,
  message: string,
): void {
  assertHasFeature(ent, 'tributesWrite');
  const images = countHtmlTags(message, 'img');
  if (images > ent.limits.tributeImages) {
    throw new ForbiddenException(
      `This memorial allows at most ${ent.limits.tributeImages} image${
        ent.limits.tributeImages === 1 ? '' : 's'
      } per tribute.`,
    );
  }
  const clips =
    countHtmlTags(message, 'audio') + countHtmlTags(message, 'video');
  if (clips > 0) {
    assertHasFeature(ent, 'tributeAudioVideo');
  }
}

export function assertTributeUploadAllowed(
  ent: EffectiveEntitlements,
  mediaType: string,
): void {
  const kind = (mediaType || '').toLowerCase();
  if (kind === 'audio' || kind === 'video') {
    assertHasFeature(ent, 'tributeAudioVideo');
    return;
  }
  if (ent.limits.tributeImages <= 0) {
    throw new ForbiddenException(
      'This memorial is on Remembrance and allows written tributes only.',
    );
  }
}

export function assertGalleryUploadAllowed(
  ent: EffectiveEntitlements,
  mediaType: string,
  currentGalleryCount: number,
): void {
  const kind = (mediaType || '').toLowerCase();
  if (kind === 'audio' || kind === 'video') {
    assertHasFeature(ent, 'tributeAudioVideo');
    return;
  }
  assertHasFeature(ent, 'photoGallery');
  if (currentGalleryCount >= ent.limits.galleryPhotos) {
    throw new ForbiddenException(
      `Gallery photo limit reached (${ent.limits.galleryPhotos}).`,
    );
  }
}

export function assertFamilyTreeCapacity(
  ent: EffectiveEntitlements,
  currentCount: number,
  additional = 1,
): void {
  if (currentCount + additional > ent.limits.familyTreeMembers) {
    throw new ForbiddenException(
      `Family tree limit reached (${ent.limits.familyTreeMembers} members).`,
    );
  }
}

export function assertExtraAdminAllowed(ent: EffectiveEntitlements): void {
  if (ent.limits.extraAdmins <= 0) {
    throw new ForbiddenException(
      'This memorial is on Remembrance and includes the owner only. Upgrade to add extra admins.',
    );
  }
}

export function definedFields(
  dto: Record<string, unknown>,
  fields: readonly string[],
): string[] {
  return fields.filter((field) => dto[field] !== undefined);
}

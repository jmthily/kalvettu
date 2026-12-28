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

/** Edit Memorial may write these bookConfig keys without the Kalvettu designer. */
export const EDIT_MEMORIAL_BOOK_CONFIG_KEYS = [
  'sectionExpanded',
  'deathNotice',
  'funeralVideos',
  'portraitBottomFlowers',
  'portraitScalePct',
] as const;

const PREMIUM_DEATH_NOTICE_KEYS = [
  'imageMediaId',
  'imageMediaIds',
  'mediaOutlet',
  'publishedDate',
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

function bookConfigRecord(
  dto: Record<string, unknown>,
): Record<string, unknown> | null {
  const cfg = dto.bookConfig;
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return null;
  return cfg as Record<string, unknown>;
}

function deathNoticeHasPremiumFields(notice: unknown): boolean {
  if (!notice || typeof notice !== 'object' || Array.isArray(notice)) {
    return false;
  }
  const record = notice as Record<string, unknown>;
  return PREMIUM_DEATH_NOTICE_KEYS.some((key) => {
    const value = record[key];
    if (value == null || value === '') return false;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  });
}

/** Gate memorial PATCH fields by package / standalone entitlements. */
export function assertMemorialUpdateFeatures(
  ent: EffectiveEntitlements,
  dto: Record<string, unknown>,
): void {
  const bookFields = definedFields(dto, BOOK_UPDATE_FIELDS);
  const cfg = bookConfigRecord(dto);
  const cfgKeys = cfg ? Object.keys(cfg) : [];
  const designerTopLevel = bookFields.filter(
    (field) => field !== 'bookSectionOrder' && field !== 'bookConfig',
  );
  const designerConfig = cfgKeys.filter(
    (key) =>
      !(EDIT_MEMORIAL_BOOK_CONFIG_KEYS as readonly string[]).includes(key),
  );
  if (designerTopLevel.length > 0 || designerConfig.length > 0) {
    assertHasFeature(ent, 'kalvettuBook');
  }
  if (cfg && 'deathNotice' in cfg) {
    const premium = ent.features.includes('deathNotice');
    const basic = premium || ent.features.includes('basicDeathNotice');
    if (!basic) {
      throw new ForbiddenException(featureDeniedMessage('basicDeathNotice'));
    }
    if (!premium && deathNoticeHasPremiumFields(cfg.deathNotice)) {
      throw new ForbiddenException(featureDeniedMessage('deathNotice'));
    }
  }
  if (cfg && Array.isArray(cfg.funeralVideos) && cfg.funeralVideos.length > 0) {
    assertHasFeature(ent, 'funeralVideos');
  }
  if (definedFields(dto, PORTRAIT_DECOR_FIELDS).length > 0) {
    assertHasFeature(ent, 'portraitDecor');
  }
}

const PREMIUM_DEATH_NOTICE_PUBLIC_KEYS = [
  'imageMediaId',
  'imageMediaIds',
  'mediaOutlet',
  'publishedDate',
] as const;

/** Hide paid memorial fields the current package does not include. */
export function redactMemorialForFeatures<T extends Record<string, unknown>>(
  memorial: T,
  features: readonly string[],
): T {
  const next: Record<string, unknown> = { ...memorial };
  if (!features.includes('portraitDecor')) {
    for (const field of PORTRAIT_DECOR_FIELDS) {
      delete next[field];
    }
  }
  const cfg = next.bookConfig;
  if (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) {
    const bookConfig = { ...(cfg as Record<string, unknown>) };
    if (!features.includes('funeralVideos')) {
      delete bookConfig.funeralVideos;
    }
    if (
      !features.includes('deathNotice') &&
      bookConfig.deathNotice &&
      typeof bookConfig.deathNotice === 'object' &&
      !Array.isArray(bookConfig.deathNotice)
    ) {
      const notice = {
        ...(bookConfig.deathNotice as Record<string, unknown>),
      };
      for (const key of PREMIUM_DEATH_NOTICE_PUBLIC_KEYS) {
        delete notice[key];
      }
      bookConfig.deathNotice = notice;
    }
    next.bookConfig = bookConfig;
  }
  return next as T;
}

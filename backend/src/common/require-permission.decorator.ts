import { SetMetadata } from '@nestjs/common';
import type { MemorialPermission } from '../types';

export const MEMORIAL_PERMISSION_KEY = 'memorial_permission';

/**
 * Restrict an admin endpoint to one page of a memorial
 * (memorial details / family tree / tributes / media).
 * No decorator = any granted access to that memorial is enough.
 */
export const RequirePermission = (permission: MemorialPermission) =>
  SetMetadata(MEMORIAL_PERMISSION_KEY, permission);

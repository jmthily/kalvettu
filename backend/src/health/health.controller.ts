import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      ok: true,
      // Bump when upload/MIME behaviour changes — use to confirm App Runner redeployed.
      // Confirm App Runner picked this up: GET /api/health → apiRevision
      apiRevision: 'care-manual-validate-v6',
      tributeAudioVideoUpload: true,
      careGestures: [
        'candle',
        'flowers',
        'prayer',
        'incense',
        'lamp',
        'leaves',
        'garland',
      ],
      careValidation: 'manual-whitelist',
    };
  }
}

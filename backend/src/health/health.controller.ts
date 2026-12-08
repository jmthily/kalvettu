import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      ok: true,
      // Bump when upload/MIME behaviour changes — use to confirm App Runner redeployed.
      apiRevision: 'portrait-size-isin-v4',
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
    };
  }
}

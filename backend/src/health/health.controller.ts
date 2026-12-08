import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      ok: true,
      // Bump when upload/MIME behaviour changes — use to confirm App Runner redeployed.
      apiRevision: 'tribute-av-upload-v2',
      tributeAudioVideoUpload: true,
    };
  }
}

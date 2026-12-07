import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const ALLOWED_TYPES: Record<string, string[]> = {
  photo: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4'],
  document: ['application/pdf', 'image/jpeg', 'image/png'],
};

@Injectable()
export class S3Service {
  private client: S3Client;
  private bucket: string;
  private maxBytes: number;

  constructor(private readonly config: ConfigService) {
    const region = this.config.get<string>('aws.region');
    // WHEN_SUPPORTED (SDK default) adds checksum query params that break
    // browser PUT uploads to presigned URLs.
    this.client = new S3Client({
      region,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    this.bucket = this.config.get<string>('s3.bucket') ?? 'kalvettu-media';
    this.maxBytes = this.config.get<number>('s3.maxUploadBytes') ?? 52428800;
  }

  /**
   * Prefer the real MIME type when the declared mediaType is missing/wrong
   * (e.g. tribute voice/video uploads that arrived as mediaType=photo).
   */
  resolveMediaType(
    declared: string | undefined,
    contentType: string,
  ): 'photo' | 'video' | 'audio' | 'document' {
    const baseType = contentType.split(';')[0].trim().toLowerCase();
    if (baseType.startsWith('audio/')) return 'audio';
    if (baseType.startsWith('video/')) return 'video';
    if (baseType.startsWith('image/')) return 'photo';
    if (baseType === 'application/pdf') return 'document';
    if (declared === 'photo' || declared === 'video' || declared === 'audio' || declared === 'document') {
      return declared;
    }
    return 'photo';
  }

  validateUpload(mediaType: string, contentType: string, size: number) {
    // Browsers may send codec params (e.g. audio/webm;codecs=opus).
    const baseType = contentType.split(';')[0].trim().toLowerCase();
    let type = mediaType;
    const allowedForDeclared = ALLOWED_TYPES[type];
    if (!allowedForDeclared?.includes(baseType)) {
      // Recover from wrong mediaType (classic bug: audio/video sent as photo).
      const detected = Object.entries(ALLOWED_TYPES).find(([, types]) =>
        types.includes(baseType),
      );
      if (detected) {
        type = detected[0];
      } else {
        throw new BadRequestException(
          `File type ${contentType} not allowed for ${mediaType}`,
        );
      }
    }
    if (size > this.maxBytes) {
      throw new BadRequestException('File exceeds maximum upload size');
    }
    return type;
  }

  buildKey(profileId: string, mediaId: string, mediaType: string, ext: string): string {
    const folder =
      mediaType === 'photo'
        ? 'photos'
        : mediaType === 'video'
          ? 'videos'
          : mediaType === 'audio'
            ? 'audio'
            : 'documents';
    return `profiles/${profileId}/${folder}/${mediaId}.${ext}`;
  }

  buildProfilePhotoKey(profileId: string, ext: string): string {
    return `profiles/${profileId}/profile-photo.${ext}`;
  }

  buildPersonPhotoKey(profileId: string, personId: string, ext: string): string {
    return `profiles/${profileId}/people/${personId}/photo.${ext}`;
  }

  buildEventPhotoKey(
    profileId: string,
    eventId: string,
    photoId: string,
    ext: string,
  ): string {
    return `profiles/${profileId}/events/${eventId}/photos/${photoId}.${ext}`;
  }

  buildTributeUploadKey(profileId: string, mediaId: string, ext: string): string {
    return `profiles/${profileId}/tribute-uploads/${mediaId}.${ext}`;
  }

  async getUploadUrl(key: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(this.client, command, { expiresIn: 900 });
  }

  async getReadUrl(key: string, expiresInSeconds = 60 * 60 * 24 * 7): Promise<string> {
    // Default 7 days so memorial visitors can replay tribute voice/video
    // without the link dying during a normal visit window.
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}

import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const ALLOWED_TYPES: Record<string, string[]> = {
  photo: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  video: [
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/ogg',
    'video/x-matroska',
    'video/mpeg',
  ],
  // Include Safari / iPhone recorder MIME variants.
  audio: [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/wave',
    'audio/x-wav',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/aac',
    'audio/x-m4a',
    'audio/m4a',
  ],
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
    let type = this.resolveMediaType(mediaType, contentType);

    // Trust MIME family when the client already declared the right kind
    // (covers newer Safari types not yet listed explicitly).
    if (type === 'audio' && baseType.startsWith('audio/')) {
      /* ok */
    } else if (type === 'video' && baseType.startsWith('video/')) {
      /* ok */
    } else if (type === 'photo' && baseType.startsWith('image/')) {
      /* ok */
    } else {
      const allowedForDeclared = ALLOWED_TYPES[type];
      if (!allowedForDeclared?.includes(baseType)) {
        // Recover from wrong mediaType (classic bug: audio/video sent as photo).
        if (baseType.startsWith('audio/')) {
          type = 'audio';
        } else if (baseType.startsWith('video/')) {
          type = 'video';
        } else if (baseType.startsWith('image/')) {
          type = 'photo';
        } else {
          const detected = (
            Object.entries(ALLOWED_TYPES) as [
              'photo' | 'video' | 'audio' | 'document',
              string[],
            ][]
          ).find(([, types]) => types.includes(baseType));
          if (detected) {
            type = detected[0];
          } else {
            throw new BadRequestException(
              `File type ${contentType || '(empty)'} not allowed for ${mediaType}`,
            );
          }
        }
      }
    }
    if (!size || size <= 0) {
      throw new BadRequestException('Recording is empty — try recording again');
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

  buildHomeVisitPhotoKey(
    profileId: string,
    visitId: string,
    photoId: string,
    ext: string,
  ): string {
    return `profiles/${profileId}/home-visits/${visitId}/photos/${photoId}.${ext}`;
  }

  buildTributeUploadKey(profileId: string, mediaId: string, ext: string): string {
    return `profiles/${profileId}/tribute-uploads/${mediaId}.${ext}`;
  }

  buildBiographyUploadKey(profileId: string, mediaId: string, ext: string): string {
    return `profiles/${profileId}/biography/${mediaId}.${ext}`;
  }

  buildBookVersionPrefix(
    memorialId: string,
    bookId: string,
    versionId: string,
  ): string {
    return `memorials/${memorialId}/books/${bookId}/versions/${versionId}`;
  }

  buildBookOriginalKey(
    memorialId: string,
    bookId: string,
    versionId: string,
  ): string {
    return `${this.buildBookVersionPrefix(memorialId, bookId, versionId)}/original.pdf`;
  }

  buildBookPageKey(
    memorialId: string,
    bookId: string,
    versionId: string,
    pageNumber: number,
  ): string {
    return `${this.buildBookVersionPrefix(memorialId, bookId, versionId)}/pages/${padPage(pageNumber)}.webp`;
  }

  buildBookThumbnailKey(
    memorialId: string,
    bookId: string,
    versionId: string,
    pageNumber: number,
  ): string {
    return `${this.buildBookVersionPrefix(memorialId, bookId, versionId)}/thumbnails/${padPage(pageNumber)}.webp`;
  }

  buildBookManifestKey(
    memorialId: string,
    bookId: string,
    versionId: string,
  ): string {
    return `${this.buildBookVersionPrefix(memorialId, bookId, versionId)}/manifest.json`;
  }

  async getUploadUrl(key: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(this.client, command, { expiresIn: 900 });
  }

  async getReadUrl(
    key: string,
    expiresInSeconds = 60 * 60 * 24 * 7,
    opts?: { inline?: boolean },
  ): Promise<string> {
    // Default 7 days so memorial visitors can replay tribute voice/video
    // without the link dying during a normal visit window.
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ...(opts?.inline ? { ResponseContentDisposition: 'inline' } : {}),
    });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async headObject(
    key: string,
  ): Promise<{ contentLength: number; contentType?: string } | null> {
    try {
      const res = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return {
        contentLength: Number(res.ContentLength ?? 0),
        contentType: res.ContentType,
      };
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } })
        .$metadata?.httpStatusCode;
      const name = (err as { name?: string }).name;
      if (status === 404 || name === 'NotFound' || name === 'NoSuchKey') {
        return null;
      }
      throw err;
    }
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!res.Body) {
      throw new BadRequestException('Stored file is empty');
    }
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async putObject(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }
}

function padPage(pageNumber: number): string {
  return String(pageNumber).padStart(3, '0');
}

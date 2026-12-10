import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Filevalidator } from './getRealMimeType';

describe('Filevalidator', () => {
  it('detects common image signatures', async () => {
    const validator = TestBed.configureTestingModule({}).inject(Filevalidator);

    await expect(validator.validateRealMimeType(
      new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'photo.jpg'))
    ).resolves.toBe('image/jpeg');

    await expect(validator.validateRealMimeType(
      new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'photo.png'))
    ).resolves.toBe('image/png');

    await expect(validator.validateRealMimeType(
      new File([new Uint8Array([0x00, 0x01, 0x02])], 'unknown.bin'))
    ).resolves.toBe('unknown');
  });

  it('detects GIF, WebP, AVIF, and video signatures', async () => {
    const validator = TestBed.configureTestingModule({}).inject(Filevalidator);

    await expect(detect([0x47, 0x49, 0x46, 0x38], 'image.gif')).resolves.toBe('image/gif');
    await expect(detect([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ], 'image.webp')).resolves.toBe('image/webp');
    await expect(detect([
      0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
    ], 'image.avif')).resolves.toBe('image/avif');
    await expect(detect([
      0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
    ], 'video.mp4')).resolves.toBe('video/mp4');
    await expect(detect([0x1a, 0x45, 0xdf, 0xa3], 'video.webm')).resolves.toBe('video/webm');
    await expect(detect([0x4f, 0x67, 0x67, 0x53], 'video.ogg')).resolves.toBe('video/ogg');

    function detect(bytes: number[], name: string) {
      return validator.validateRealMimeType(new File([new Uint8Array(bytes)], name));
    }
  });
});

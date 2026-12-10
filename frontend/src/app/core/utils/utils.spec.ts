import { describe, expect, it } from 'vitest';
import { ValidImage, VerifySize } from './utils';

describe('image utilities', () => {
  it('accepts supported image MIME types', () => {
    expect(ValidImage('image/png')).toBe(true);
    expect(ValidImage('image/jpeg')).toBe(true);
    expect(ValidImage('image/webp')).toBe(true);
    expect(ValidImage('image/gif')).toBe(true);
  });

  it('rejects unsupported MIME types', () => {
    expect(ValidImage('text/plain')).toBe(false);
  });

  it('checks file size below two megabytes', () => {
    expect(VerifySize(1_900_000)).toBe(true);
    expect(VerifySize(2_000_000)).toBe(false);
  });
});

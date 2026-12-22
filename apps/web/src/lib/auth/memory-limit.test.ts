import { describe, expect, it } from 'vitest';
import { memoryLimited } from './memory-limit';

describe('memoryLimited', () => {
  it('blocks after max attempts and recovers after the window', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(memoryLimited('ip:test', 3, t0 + i)).toBe(false);
    expect(memoryLimited('ip:test', 3, t0 + 4)).toBe(true);
    expect(memoryLimited('ip:test', 3, t0 + 11 * 60 * 1000)).toBe(false);
  });
});

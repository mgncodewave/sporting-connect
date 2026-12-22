import { describe, expect, it } from 'vitest';
import { barHeight } from './column-chart';

describe('barHeight', () => {
  it('maps values to 5 % steps and keeps small values visible', () => {
    expect(barHeight(0, 8)).toBe('h-[0%]');
    expect(barHeight(8, 8)).toBe('h-[100%]');
    expect(barHeight(4, 8)).toBe('h-[50%]');
    expect(barHeight(1, 1000)).toBe('h-[5%]');
    expect(barHeight(3, 0)).toBe('h-[0%]');
  });
});

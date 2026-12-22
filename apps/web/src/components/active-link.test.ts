import { describe, expect, it } from 'vitest';
import { isActive } from './active-link';

describe('isActive', () => {
  const base = '/app/o1';
  it('matches a section and its sub-pages', () => {
    expect(isActive('/app/o1/members', `${base}/members`)).toBe(true);
    expect(isActive('/app/o1/members/42', `${base}/members`)).toBe(true);
    expect(isActive('/app/o1/membership', `${base}/members`)).toBe(false);
  });
  it('exact matches only the page itself, plus extra prefixes', () => {
    expect(isActive('/app/o1', base, true)).toBe(true);
    expect(isActive('/app/o1/members', base, true)).toBe(false);
    expect(isActive('/app/o1/legal/resources/9', `${base}/legal`, true, [`${base}/legal/resources`])).toBe(true);
  });
});

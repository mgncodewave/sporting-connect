import { describe, expect, it } from 'vitest';
import { HELP, HELP_IDS, helpIdForPath } from './content';

describe('help content', () => {
  it('has exactly one section per help id', () => {
    expect(HELP.map((s) => s.id)).toEqual([...HELP_IDS]);
  });

  it('maps each screen to its section', () => {
    expect(helpIdForPath('/app/o1')).toBe('overview');
    expect(helpIdForPath('/app/o1/finance/fees/f1')).toBe('finance');
    expect(helpIdForPath('/app/o1/members/import')).toBe('members');
    expect(helpIdForPath('/app/o1/notifications')).toBe('overview');
    expect(helpIdForPath('/app/account/password')).toBe('account');
    expect(helpIdForPath('/app/o1/unknown')).toBe('overview');
  });

  it('every org screen maps to a section', () => {
    for (const seg of ['members', 'teams', 'calendar', 'documents', 'network', 'legal', 'finance', 'stats', 'settings'])
      expect(helpIdForPath(`/app/o1/${seg}`)).toBe(seg);
  });
});

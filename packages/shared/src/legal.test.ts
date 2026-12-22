import { describe, expect, it } from 'vitest';
import { fillTemplate, templateVariables } from './legal.js';

describe('legal templates', () => {
  it('fills variables and leaves blanks for missing ones', () => {
    expect(fillTemplate('Le club {{ club }} siège à {{city}}.', { club: 'AS Test' })).toBe(
      'Le club AS Test siège à ________.',
    );
  });
  it('drops malformed variable descriptors', () => {
    expect(templateVariables([{ key: 'club', label: 'Club' }, { key: 'Bad Key', label: 'x' }, null, 'x'])).toEqual([
      { key: 'club', label: 'Club' },
    ]);
  });
});

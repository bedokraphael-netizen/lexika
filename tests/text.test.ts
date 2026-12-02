import { describe, expect, it } from 'vitest';
import { cardBlurb, isSensitive, sentences, stripParentheses } from '../src/wiki/text';

describe('card text', () => {
  it('removes nested parentheses and footnote brackets', () => {
    expect(stripParentheses('Paris (prononcé [pa.ʁi] (écouter)) est une ville.')).toBe('Paris est une ville.');
  });
  it('does not split on common abbreviations', () => {
    expect(sentences('Né en 52 av. J.-C. à Rome. Il meurt jeune.')).toHaveLength(2);
    expect(sentences('M. Dupont est né. Il vit.')).toHaveLength(2);
  });
  it('keeps the first sentence, adding the second when the first is short', () => {
    expect(cardBlurb('La Seine (fleuve) est un fleuve. Elle traverse Paris. Elle finit en Manche.')).toBe('La Seine est un fleuve. Elle traverse Paris.');
  });
  it('caps long text on a word boundary with an ellipsis', () => {
    const b = cardBlurb('Mot '.repeat(120) + '.', 60);
    expect(b.length).toBeLessThanOrEqual(60);
    expect(b.endsWith('…')).toBe(true);
  });
  it('flags sensitive topics', () => {
    expect(isSensitive('Attentat de 1995', '', '')).toBe(true);
    expect(isSensitive('Tour Eiffel', 'monument', 'La tour Eiffel est…')).toBe(false);
  });
});

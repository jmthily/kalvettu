import { isMostlyEnglish, needsEnglishTranslation } from './text-locale';

describe('text-locale', () => {
  it('treats Tamil biography as needing translation', () => {
    const tamil = 'அவர் ஒரு அன்பான தாய் மற்றும் பாட்டி.';
    expect(needsEnglishTranslation(tamil)).toBe(true);
    expect(isMostlyEnglish(tamil)).toBe(false);
  });

  it('skips plain English', () => {
    const english = 'She was a loving mother and grandmother.';
    expect(needsEnglishTranslation(english)).toBe(false);
    expect(isMostlyEnglish(english)).toBe(true);
  });
});
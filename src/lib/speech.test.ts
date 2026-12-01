import { describe, expect, it } from 'vitest';
import { EMERGENCY_PACK } from '../core/templates';
import { chunkText, localVoices, pickLocalVoice, speakableText } from './speech';

const voice = (lang: string, localService: boolean, isDefault = false) =>
  ({ lang, localService, default: isDefault, name: `${lang}-${localService}`, voiceURI: lang }) as SpeechSynthesisVoice;

describe('speakableText', () => {
  it('drops markdown and bullets, and ends every line with a pause', () => {
    const text = speakableText({
      id: 'p',
      title: 'Right now',
      blocks: [{ type: 'text', text: 'Call the **local emergency number**\n- Text instead of calling' }],
    });
    expect(text).toBe('Right now. Call the local emergency number. Text instead of calling.');
  });

  it('reads every block of a real template page', () => {
    const page = EMERGENCY_PACK.pages.find((p) => p.id === 'gobag')!;
    const text = speakableText(page);
    expect(text).toContain('Water: 3 litres per person.');
    expect(text).not.toMatch(/\*|^-/m);
  });
});

describe('pickLocalVoice', () => {
  it('never picks a cloud voice, even when it is the only match', () => {
    expect(pickLocalVoice([voice('en-US', false, true)], 'en')).toBeNull();
  });

  it('matches the language prefix and prefers the default voice', () => {
    const v = pickLocalVoice([voice('es-ES', true), voice('en-GB', true), voice('en-US', true, true)], 'en');
    expect(v?.lang).toBe('en-US');
  });

  it('returns null when no installed voice speaks the language', () => {
    expect(pickLocalVoice([voice('en-US', true)], 'es')).toBeNull();
  });
});

describe('localVoices', () => {
  it('lists every installed voice for the language as fallbacks, default first, no cloud voices', () => {
    const list = localVoices([voice('es-US', true), voice('es-ES', true, true), voice('es-MX', false), voice('en-US', true)], 'es');
    expect(list.map((v) => v.lang)).toEqual(['es-ES', 'es-US']);
  });
});

describe('chunkText', () => {
  it('keeps short text whole', () => {
    expect(chunkText('Right now. Call for help.')).toEqual(['Right now. Call for help.']);
  });

  it('splits long text at sentence ends without losing words', () => {
    const text = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
    const chunks = chunkText(text, 100);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 100 && /\.$/.test(c))).toBe(true);
    expect(chunks.join(' ')).toBe(text);
  });

  it('breaks a single overlong sentence at a space and keeps decimals intact', () => {
    const text = `Water: 1.5 litres ${'and more words '.repeat(20)}end.`;
    const chunks = chunkText(text, 60);
    expect(chunks.every((c) => c.length <= 60)).toBe(true);
    expect(chunks[0]).toContain('1.5 litres');
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));
  });

  it('reads a real template page in pieces short enough for every browser', () => {
    const page = EMERGENCY_PACK.pages.find((p) => p.id === 'gobag')!;
    expect(chunkText(speakableText(page)).every((c) => c.length <= 180)).toBe(true);
  });
});

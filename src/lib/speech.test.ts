import { describe, expect, it } from 'vitest';
import { EMERGENCY_PACK } from '../core/templates';
import { pickLocalVoice, speakableText } from './speech';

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

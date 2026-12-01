import { useCallback, useEffect, useState } from 'react';
import { blockText, type Page } from '../core/pack';

/**
 * Turn a page into plain sentences for text-to-speech: no markdown markers, no bullet
 * dashes, and every line ends in a pause so lists are not read as one run-on sentence.
 */
export function speakableText(page: Page): string {
  const lines = [page.title, ...page.blocks.map(blockText)]
    .join('\n')
    .split('\n')
    .map((l) =>
      l
        .replace(/\*\*|__|[*_`]/g, '')
        .replace(/^\s*[-•]\s+/, '')
        .trim(),
    )
    .filter(Boolean);
  return lines.map((l) => (/[.!?:;。！？]$/.test(l) ? l : `${l}.`)).join(' ');
}

/**
 * Pick a voice installed on the device for `lang`. Only `localService` voices count:
 * some browsers also list cloud voices, and those would break the offline promise.
 */
export function pickLocalVoice(voices: readonly SpeechSynthesisVoice[], lang: string | null): SpeechSynthesisVoice | null {
  const local = voices.filter((v) => v.localService);
  if (!lang) return local.find((v) => v.default) ?? local[0] ?? null;
  const want = lang.toLowerCase();
  const matches = local.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === want);
  return matches.find((v) => v.default) ?? matches[0] ?? null;
}

/** Read text aloud with an on-device voice. `voice` is null when none is installed for `lang`. */
export function useReadAloud(lang: string | null) {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => synth?.getVoices() ?? []);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!synth) return;
    const load = () => setVoices(synth.getVoices());
    load();
    synth.addEventListener('voiceschanged', load);
    return () => {
      synth.removeEventListener('voiceschanged', load);
      synth.cancel();
    };
  }, [synth]);

  const voice = pickLocalVoice(voices, lang);

  const stop = useCallback(() => {
    synth?.cancel();
    setSpeaking(false);
  }, [synth]);

  const speak = useCallback(
    (text: string) => {
      if (!synth || !voice) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.95;
      u.onend = u.onerror = () => setSpeaking(false);
      setSpeaking(true);
      synth.speak(u);
    },
    [synth, voice],
  );

  return { supported: !!synth, voice, speaking, speak, stop };
}

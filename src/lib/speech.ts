import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
 * Split text into short pieces at sentence ends. Chrome stops a single utterance after
 * about 15 seconds and Android refuses text over 4000 characters, both without an error,
 * so a long page is spoken one piece at a time.
 */
export function chunkText(text: string, max = 180): string[] {
  const chunks: string[] = [];
  let cur = '';
  const flush = () => {
    if (cur.trim()) chunks.push(cur.trim());
    cur = '';
  };
  for (let s of text.split(/(?<=[.!?])\s+|(?<=[。！？])/)) {
    while (s.length > max) {
      const cut = Math.max(s.lastIndexOf(' ', max), s.lastIndexOf(',', max));
      const at = cut > 0 ? cut + 1 : max;
      flush();
      cur = s.slice(0, at);
      flush();
      s = s.slice(at);
    }
    if (cur && cur.length + 1 + s.length > max) flush();
    cur = cur ? `${cur} ${s}` : s;
  }
  flush();
  return chunks;
}

/**
 * Installed voices for `lang`, best first. Only `localService` voices count: some browsers
 * also list cloud voices, and those would break the offline promise.
 */
export function localVoices(voices: readonly SpeechSynthesisVoice[], lang: string | null): SpeechSynthesisVoice[] {
  const local = voices.filter((v) => v.localService);
  const want = lang?.toLowerCase();
  const matches = want ? local.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === want) : local;
  return [...matches].sort((a, b) => Number(b.default) - Number(a.default));
}

/** The best installed voice for `lang`, or null when none speaks it. */
export function pickLocalVoice(voices: readonly SpeechSynthesisVoice[], lang: string | null): SpeechSynthesisVoice | null {
  return localVoices(voices, lang)[0] ?? null;
}

/** How long a voice may stay silent before it counts as broken (some engines never report an error). */
const START_TIMEOUT_MS = 6000;

/**
 * Read text aloud with an on-device voice. `voice` is null when none is installed for `lang`.
 *
 * A voice the browser calls local can still need the network: Android lists every voice of
 * its speech engine as local, even ones whose language data was never downloaded. So when a
 * voice fails before saying anything, the next installed voice for the language is tried, and
 * `failed` is set once none of them work.
 */
export function useReadAloud(lang: string | null) {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => synth?.getVoices() ?? []);
  const [speaking, setSpeaking] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumping `run` abandons the reading in progress, so stale callbacks do nothing.
  const run = useRef(0);
  // Chrome stops firing events for an utterance once it is garbage-collected, so hold on to it.
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!synth) return;
    const load = () => setVoices(synth.getVoices());
    load();
    synth.addEventListener('voiceschanged', load);
    return () => {
      synth.removeEventListener('voiceschanged', load);
      run.current++;
      synth.cancel();
    };
  }, [synth]);

  const candidates = useMemo(() => localVoices(voices, lang), [voices, lang]);
  const voice = candidates[0] ?? null;

  useEffect(() => setFailed(false), [lang]);

  const stop = useCallback(() => {
    run.current++;
    current.current = null;
    synth?.cancel();
    setSpeaking(false);
  }, [synth]);

  const speak = useCallback(
    (text: string) => {
      if (!synth || candidates.length === 0) return;
      const id = ++run.current;
      const chunks = chunkText(text);
      synth.cancel();
      // A queue left paused by an earlier failure swallows everything spoken after it.
      synth.resume();
      setFailed(false);
      setSpeaking(true);

      const say = (i: number, v: number, heard: boolean) => {
        if (id !== run.current) return;
        if (i >= chunks.length) {
          current.current = null;
          setSpeaking(false);
          return;
        }
        const chosen = candidates[v];
        const u = new SpeechSynthesisUtterance(chunks[i]);
        u.voice = chosen;
        u.lang = chosen.lang;
        u.rate = 0.95;
        let began = false;
        let settled = false;
        const settle = () => {
          if (settled || id !== run.current) return false;
          settled = true;
          clearTimeout(watchdog);
          return true;
        };
        const fail = () => {
          if (!settle()) return;
          synth.cancel();
          if (!heard && !began && v + 1 < candidates.length) {
            say(i, v + 1, false);
          } else {
            run.current++;
            current.current = null;
            setSpeaking(false);
            setFailed(true);
          }
        };
        const watchdog = setTimeout(() => {
          if (!began) fail();
        }, START_TIMEOUT_MS);
        u.onstart = () => {
          began = true;
          clearTimeout(watchdog);
        };
        u.onend = () => {
          if (settle()) say(i + 1, v, true);
        };
        u.onerror = (e) => {
          // Our own cancel() reports these; they are not the voice failing.
          if (e.error === 'interrupted' || e.error === 'canceled') return;
          fail();
        };
        current.current = u;
        synth.speak(u);
      };
      say(0, 0, false);
    },
    [synth, candidates],
  );

  return { supported: !!synth, voice, speaking, failed, speak, stop };
}

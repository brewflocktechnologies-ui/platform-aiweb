import { useEffect, useRef, useState } from 'react';
import type { Conversation } from './types.ts';

const KEY = 'aiweb.chat.sound';

let context: AudioContext | undefined;

/** A short two-note chime made with the Web Audio API (no sound file). Silent where audio is not available or not allowed yet. */
export function playMessageSound(): void {
  try {
    const Context = window.AudioContext;
    if (typeof Context !== 'function') return;
    context ??= new Context();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const start = context.currentTime;
    [880, 1175].forEach((hz, i) => {
      const tone = context!.createOscillator();
      const gain = context!.createGain();
      tone.type = 'sine';
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, start + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, start + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.14 + 0.18);
      tone.connect(gain).connect(context!.destination);
      tone.start(start + i * 0.14);
      tone.stop(start + i * 0.14 + 0.2);
    });
  } catch {
    // no sound is better than a broken chat
  }
}

const visitorCount = (c: Conversation) => c.messages.filter((m) => m.sender === 'visitor').length;

/**
 * Plays the chime when a visitor message arrives in any conversation. What is already there when a conversation first
 * appears (or when the page loads) is not new, so it stays silent. The agent can turn the sound off; the choice is kept.
 */
export function useMessageSound(conversations: readonly Conversation[]) {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== 'off');
  const counts = useRef<Map<string, number> | undefined>(undefined);

  useEffect(() => {
    const next = new Map(conversations.map((c) => [c.id, visitorCount(c)]));
    const before = counts.current;
    counts.current = next;
    if (!before || !on) return;
    for (const [id, count] of next) {
      if (before.has(id) && count > before.get(id)!) {
        playMessageSound();
        return;
      }
    }
  }, [conversations, on]);

  const toggle = () =>
    setOn((value) => {
      localStorage.setItem(KEY, value ? 'off' : 'on');
      if (!value) playMessageSound();
      return !value;
    });
  return { on, toggle };
}

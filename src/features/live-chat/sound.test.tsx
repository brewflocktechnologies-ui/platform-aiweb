import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playMessageSound, useMessageSound } from './sound.ts';
import type { Conversation, Message } from './types.ts';

class FakeAudio {
  static made = 0;
  static starts = 0;
  static resumed = 0;
  static instance: FakeAudio | undefined;
  state = 'running';
  currentTime = 0;
  destination = {};
  constructor() {
    FakeAudio.made++;
    FakeAudio.instance = this;
  }
  resume() {
    FakeAudio.resumed++;
    return Promise.resolve();
  }
  createOscillator() {
    return {
      type: '',
      frequency: { value: 0 },
      connect: () => ({ connect: () => undefined }),
      start: () => void FakeAudio.starts++,
      stop: () => undefined,
    };
  }
  createGain() {
    return {
      gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
    };
  }
}

const msg = (id: string, sender: 'agent' | 'visitor'): Message => ({
  id,
  sender,
  author: sender,
  text: id,
  timestamp: '10:00 am',
});
const conv = (id: string, visitor: number, agent = 0): Conversation => ({
  id,
  name: id,
  title: id,
  status: 'online',
  unread: 0,
  quickReplies: [],
  autoReplies: [],
  visitor: {
    email: '-',
    location: '-',
    localTime: '-',
    ipAddress: '-',
    os: '-',
    browser: '-',
    device: '-',
    startedUrl: '-',
    chattingTime: '-',
    tags: [],
  },
  notes: [],
  messages: [
    ...Array.from({ length: visitor }, (_, i) => msg(`v${i}`, 'visitor')),
    ...Array.from({ length: agent }, (_, i) => msg(`a${i}`, 'agent')),
  ],
});
const chimes = () => FakeAudio.starts / 2;

beforeEach(() => {
  FakeAudio.made = FakeAudio.starts = FakeAudio.resumed = 0;
  localStorage.clear();
  vi.stubGlobal('AudioContext', FakeAudio);
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('useMessageSound', () => {
  function mount(first: Conversation[]) {
    return renderHook(({ list }) => useMessageSound(list), { initialProps: { list: first } });
  }

  it('is on by default and stays silent on the first render', () => {
    const { result } = mount([conv('c-1', 2)]);
    expect(result.current.on).toBe(true);
    expect(chimes()).toBe(0);
  });

  it('chimes for a new visitor message in a known conversation', () => {
    const { rerender } = mount([conv('c-1', 1)]);
    rerender({ list: [conv('c-1', 2)] });
    expect(chimes()).toBe(1);
    rerender({ list: [conv('c-1', 2)] });
    expect(chimes()).toBe(1);
  });

  it('stays silent for an agent message and for a conversation that is new', () => {
    const { rerender } = mount([conv('c-1', 1)]);
    rerender({ list: [conv('c-1', 1, 1)] });
    rerender({ list: [conv('c-1', 1, 1), conv('c-2', 3)] });
    expect(chimes()).toBe(0);
    rerender({ list: [conv('c-2', 3)] });
    expect(chimes()).toBe(0);
  });

  it('stays silent when muted, and keeps the choice', () => {
    const { result, rerender } = mount([conv('c-1', 1)]);
    act(() => result.current.toggle());
    expect(result.current.on).toBe(false);
    expect(localStorage.getItem('aiweb.chat.sound')).toBe('off');
    rerender({ list: [conv('c-1', 2)] });
    expect(chimes()).toBe(0);
    const again = mount([conv('c-1', 1)]);
    expect(again.result.current.on).toBe(false);
  });

  it('plays a sample when it is turned on again', () => {
    localStorage.setItem('aiweb.chat.sound', 'off');
    const { result } = mount([]);
    expect(result.current.on).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.on).toBe(true);
    expect(localStorage.getItem('aiweb.chat.sound')).toBe('on');
    expect(chimes()).toBe(1);
  });
});

describe('playMessageSound', () => {
  it('resumes a suspended audio context', () => {
    playMessageSound();
    FakeAudio.instance!.state = 'suspended';
    playMessageSound();
    expect(FakeAudio.resumed).toBe(1);
  });

  it('is silent when the browser has no audio, or the context cannot be made', async () => {
    vi.resetModules();
    const fresh = await import('./sound.ts');
    vi.stubGlobal('AudioContext', undefined);
    expect(() => fresh.playMessageSound()).not.toThrow();
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    expect(() => fresh.playMessageSound()).not.toThrow();
    expect(FakeAudio.starts).toBe(0);
  });

  it('ignores a failing resume', async () => {
    vi.resetModules();
    const fresh = await import('./sound.ts');
    vi.stubGlobal(
      'AudioContext',
      class extends FakeAudio {
        override state = 'suspended';
        override resume() {
          return Promise.reject(new Error('no'));
        }
      },
    );
    expect(() => fresh.playMessageSound()).not.toThrow();
    await Promise.resolve();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createMolaRuntime } from '../src/mola/runtime';

vi.mock('../src/mola/content', () => ({ loadMolaItems: vi.fn(() => Promise.reject(new Error('offline'))) }));

describe('mola runtime', () => {
  it('lets the player go on when the questions cannot be loaded', async () => {
    const onComplete = vi.fn();
    const runtime = createMolaRuntime({} as HTMLElement);
    runtime.startRun();
    runtime.openQuestion({ set: 'en', lang: 'tr', isDragging: () => false, onComplete });
    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledWith(false));
    expect(runtime.attempts()).toHaveLength(0);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { keepDisplayAwake } from '../../electron/main/display-awake';

function setup() {
  const active = new Set<number>();
  let nextId = 0;
  const blocker = {
    start: vi.fn((_type: 'prevent-display-sleep') => {
      active.add(nextId);
      return nextId++;
    }),
    stop: vi.fn((id: number) => active.delete(id)),
  };
  let emit: (status: { open: boolean }) => void = () => {};
  const release = keepDisplayAwake(blocker, (listener) => {
    emit = listener;
  });
  return { active, blocker, release, emit: (open: boolean) => emit({ open }) };
}

describe('keepDisplayAwake', () => {
  it('holds one blocker while the projector is open', () => {
    const { active, blocker, emit } = setup();
    expect(blocker.start).not.toHaveBeenCalled();
    emit(true);
    emit(true);
    expect(blocker.start).toHaveBeenCalledTimes(1);
    expect(blocker.start).toHaveBeenCalledWith('prevent-display-sleep');
    emit(false);
    emit(false);
    expect(blocker.stop).toHaveBeenCalledTimes(1);
    expect(active.size).toBe(0);
  });

  it('releases on shutdown, even for blocker id 0', () => {
    const { active, blocker, emit, release } = setup();
    emit(true);
    release();
    release();
    expect(blocker.stop).toHaveBeenCalledTimes(1);
    expect(active.size).toBe(0);
  });
});

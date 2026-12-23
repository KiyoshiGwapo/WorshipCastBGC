// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '../../src/components/common/Modal';
import { useKeyboardShortcuts } from '../../src/hooks/useKeyboardShortcuts';

const live = vi.hoisted(() => ({
  next: vi.fn(),
  previous: vi.fn(),
  stop: vi.fn(),
  setBlack: vi.fn(),
  setClear: vi.fn(),
  live: { isLive: true, isBlack: false, isClear: false },
}));
vi.mock('@/stores/presentation-store', () => ({ useLiveStore: { getState: () => live } }));
vi.mock('@/stores/settings-store', () => ({ useSettingsStore: { getState: () => ({}) } }));
vi.mock('@/stores/app-store', () => ({ errorMessage: () => '', toast: { error: vi.fn() } }));
vi.mock('@/services/api', () => ({ api: { projector: { toggle: vi.fn() } } }));

let openDialog: () => void = () => {};
const closed = vi.fn();

function Harness({ initiallyOpen }: { initiallyOpen: boolean }) {
  useKeyboardShortcuts();
  const [open, setOpen] = useState(initiallyOpen);
  openDialog = () => setOpen(true);
  return (
    <Modal
      open={open}
      title="Change background"
      onClose={() => {
        closed();
        setOpen(false);
      }}
    >
      <button>Pick</button>
    </Modal>
  );
}

/** Returns false when a listener called preventDefault. */
const press = (key: string, target: Element = document.body) => fireEvent.keyDown(target, { key });

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

// A dialog open at mount listens before the shortcuts; one opened later listens after.
describe.each([
  ['open at mount', true],
  ['opened later', false],
])('shortcuts with a dialog %s', (_name, initiallyOpen) => {
  function setup() {
    const view = render(<Harness initiallyOpen={initiallyOpen} />);
    if (!initiallyOpen) act(() => openDialog());
    return view;
  }

  it('closes the dialog on Escape without ending the slides', () => {
    setup();
    expect(press('Escape')).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(live.stop).not.toHaveBeenCalled();
  });

  it('leaves Space, B, C and F5 to the dialog', () => {
    const view = setup();
    expect(press(' ', view.getByText('Pick'))).toBe(true);
    for (const key of ['b', 'B', 'c', 'F5']) press(key);
    expect(live.next).not.toHaveBeenCalled();
    expect(live.setBlack).not.toHaveBeenCalled();
    expect(live.setClear).not.toHaveBeenCalled();
  });

  it('still changes slides with a presenter clicker', () => {
    setup();
    for (const key of ['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp']) press(key);
    expect(live.next).toHaveBeenCalledTimes(2);
    expect(live.previous).toHaveBeenCalledTimes(2);
  });

  it('works normally again once the dialog is closed', () => {
    setup();
    press('Escape');
    press(' ');
    press('b');
    press('Escape');
    expect(live.next).toHaveBeenCalledTimes(1);
    expect(live.setBlack).toHaveBeenCalledWith(true);
    expect(live.stop).toHaveBeenCalledTimes(1);
  });
});

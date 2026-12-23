import { useEffect } from 'react';
import { useLiveStore } from '@/stores/presentation-store';
import { useSettingsStore } from '@/stores/settings-store';
import { errorMessage, toast } from '@/stores/app-store';
import { api } from '@/services/api';

const CLICKER_KEYS = new Set(['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp']);

/**
 * Global presentation shortcuts for the operator workspace.
 *
 *   ArrowRight / Space / PageDown  next slide
 *   ArrowLeft  / PageUp            previous slide
 *   F5                             toggle projector output
 *   B                              black screen
 *   C                              clear text
 *   Escape                         restore output / stop presentation
 *
 * Shortcuts never fire while the operator is typing in an input, textarea, select
 * or contenteditable element. While a modal dialog is open, only the keys a presenter
 * clicker sends (ArrowRight, ArrowLeft, PageDown, PageUp) work, so Escape and Space
 * act on the dialog and leave the slides alone.
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (isEditingTarget(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!CLICKER_KEYS.has(event.key) && document.querySelector('[aria-modal="true"]')) return;

      const live = useLiveStore.getState();

      switch (event.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          event.preventDefault();
          void live.next();
          break;

        case 'ArrowLeft':
        case 'PageUp':
          event.preventDefault();
          void live.previous();
          break;

        case 'F5':
          event.preventDefault();
          void toggleProjector();
          break;

        case 'b':
        case 'B':
          event.preventDefault();
          void live.setBlack(!live.live.isBlack);
          break;

        case 'c':
        case 'C':
          event.preventDefault();
          void live.setClear(!live.live.isClear);
          break;

        case 'Escape':
          event.preventDefault();
          if (live.live.isBlack || live.live.isClear) {
            void live.setBlack(false);
            void live.setClear(false);
          } else if (live.live.isLive) {
            void live.stop();
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}

async function toggleProjector(): Promise<void> {
  try {
    const status = await api.projector.toggle();
    useSettingsStore.getState().applyProjector(status);
    if (status.error) toast.error(status.error);
  } catch (error) {
    toast.error(errorMessage(error, 'The projector output could not be toggled.'));
  }
}

function isEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.closest('[data-shortcut-ignore="true"]') !== null
  );
}

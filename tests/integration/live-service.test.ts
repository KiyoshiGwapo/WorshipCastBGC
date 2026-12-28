import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  LiveBackground,
  LiveLoadPayload,
  LiveSlide,
  ThemeSettings,
} from '../../shared/models';
import { DEFAULT_THEME_SETTINGS } from '../../shared/themes';
import { LiveService } from '../../electron/services/live-service';
import { createTestDatabase, type TestDatabase } from '../helpers/database';

let context: TestDatabase;
let service: LiveService;

function makeSlides(count: number): LiveSlide[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `slide-${index}`,
    kind: 'text',
    label: `Slide ${index + 1}`,
    text: `Text ${index + 1}`,
    reference: '',
    imageUrl: null,
    videoUrl: null,
    style: { ...DEFAULT_THEME_SETTINGS } as ThemeSettings,
  }));
}

function payload(count = 3): LiveLoadPayload {
  return {
    sourceType: 'song',
    sourceId: 42,
    sourceTitle: 'Test Song',
    slides: makeSlides(count),
  };
}

let background: LiveBackground | null = null;

beforeEach(() => {
  background = null;
  context = createTestDatabase();
  service = new LiveService({
    getThemeSettings: () => DEFAULT_THEME_SETTINGS,
    mediaUrl: (fileName) => `wcmedia://file/${fileName}`,
    showReferences: () => true,
    stageAlerts: context.database.stageAlerts,
    getBackground: () => background,
  });
});

afterEach(() => {
  context.dispose();
});

describe('LiveService', () => {
  it('carries the chosen logo to every screen and updates it at once', () => {
    let logo: string | null = null;
    const withLogo = new LiveService({
      getThemeSettings: () => DEFAULT_THEME_SETTINGS,
      mediaUrl: () => null,
      showReferences: () => true,
      stageAlerts: context.database.stageAlerts,
      getBackground: () => null,
      getLogo: () => logo,
    });
    expect(withLogo.getState().logoUrl).toBeNull();
    logo = 'wcmedia://file/church.png';
    expect(withLogo.refreshLook().logoUrl).toBe('wcmedia://file/church.png');
  });

  it('starts idle', () => {
    const state = service.getState();
    expect(state.isLive).toBe(false);
    expect(state.slides).toEqual([]);
    expect(state.isBlack).toBe(false);
    expect(state.stageNotes).toBe('');
  });

  it('loads a source and marks itself live', () => {
    const state = service.load(payload());
    expect(state.isLive).toBe(true);
    expect(state.slides).toHaveLength(3);
    expect(state.index).toBe(0);
    expect(state.sourceTitle).toBe('Test Song');
    expect(state.sourceType).toBe('song');
    expect(state.sourceId).toBe(42);
  });

  it('honours a start index and clamps it', () => {
    expect(service.load({ ...payload(), startIndex: 2 }).index).toBe(2);
    expect(service.load({ ...payload(), startIndex: 99 }).index).toBe(2);
  });

  it('refuses to load an empty list', () => {
    expect(() => service.load({ ...payload(), slides: [] })).toThrow(/nothing to present/i);
  });

  it('advances and stops at the last slide', () => {
    service.load(payload());
    expect(service.next().index).toBe(1);
    expect(service.next().index).toBe(2);
    expect(service.next().index).toBe(2);
    expect(service.previous().index).toBe(1);
    expect(service.previous().index).toBe(0);
    expect(service.previous().index).toBe(0);
  });

  it('jumps to a specific slide and rejects jumps when idle', () => {
    service.load(payload(4));
    expect(service.goTo(3).index).toBe(3);
    expect(service.goTo(99).index).toBe(3);
    const idle = new LiveService({
      getThemeSettings: () => DEFAULT_THEME_SETTINGS,
      mediaUrl: () => null,
      showReferences: () => true,
      stageAlerts: context.database.stageAlerts,
      getBackground: () => background,
    });
    expect(() => idle.goTo(0)).toThrow(/load a song/i);
  });

  it('black screen clears the text-clear flag and next restores output', () => {
    service.load(payload());
    service.setClear(true);
    const black = service.setBlack(true);
    expect(black.isBlack).toBe(true);
    expect(black.isClear).toBe(false);

    const advanced = service.next();
    expect(advanced.isBlack).toBe(false);
    expect(advanced.index).toBe(1);
  });

  it('restore clears black and clear without moving', () => {
    service.load(payload());
    service.setBlack(true);
    service.setClear(true);
    const restored = service.restore();
    expect(restored.isBlack).toBe(false);
    expect(restored.isClear).toBe(false);
    expect(restored.index).toBe(0);
  });

  it('toggles the logo independently', () => {
    service.load(payload());
    expect(service.setLogo(true).showLogo).toBe(true);
    expect(service.next().showLogo).toBe(true);
    expect(service.setLogo(false).showLogo).toBe(false);
  });

  it('stops a presentation completely', () => {
    service.load(payload());
    service.setBlack(true);
    const stopped = service.stop();
    expect(stopped.isLive).toBe(false);
    expect(stopped.slides).toEqual([]);
    expect(stopped.index).toBe(0);
    expect(stopped.sourceTitle).toBe('');
    expect(stopped.isBlack).toBe(false);
  });

  it('persists the stage message so it survives a restart', () => {
    service.setStageMessage('  Choir to the platform  ');
    expect(service.getState().stageMessage).toBe('Choir to the platform');

    const restarted = new LiveService({
      getThemeSettings: () => DEFAULT_THEME_SETTINGS,
      mediaUrl: () => null,
      showReferences: () => true,
      stageAlerts: context.database.stageAlerts,
      getBackground: () => background,
    });
    expect(restarted.getState().stageMessage).toBe('Choir to the platform');

    service.setStageMessage('');
    expect(context.database.stageAlerts.getActive()).toBeNull();
  });

  it('truncates an over-long stage message and notes', () => {
    expect(service.setStageMessage('x'.repeat(400)).stageMessage).toHaveLength(300);
    expect(service.setStageNotes('y'.repeat(2500)).stageNotes).toHaveLength(2000);
  });

  it('notifies subscribers and unsubscribes cleanly', () => {
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);
    service.load(payload());
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].isLive).toBe(true);

    unsubscribe();
    service.next();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps presenting when one listener throws', () => {
    const broken = vi.fn(() => {
      throw new Error('listener failed');
    });
    const healthy = vi.fn();
    service.subscribe(broken);
    service.subscribe(healthy);
    expect(() => service.load(payload())).not.toThrow();
    expect(healthy).toHaveBeenCalledTimes(1);
  });

  it('changes the background in the middle of a song without moving', () => {
    expect(service.load(payload()).background).toBeNull();
    service.next();
    background = { color: '#14532d', imageUrl: null, videoUrl: null, dim: 0 };
    const state = service.refreshLook();
    expect(state.background).toEqual(background);
    expect(state.index).toBe(1);
    expect(service.stop().background).toEqual(background);
  });

  it('stamps updatedAt on every change', () => {
    const first = service.load(payload()).updatedAt;
    const second = service.next().updatedAt;
    expect(Date.parse(second)).toBeGreaterThanOrEqual(Date.parse(first));
  });
});

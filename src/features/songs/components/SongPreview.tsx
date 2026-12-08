import { Radio } from 'lucide-react';
import { useMemo } from 'react';
import type { Song, ThemeSettings } from '@shared/models';
import { songToLiveSlides } from '@shared/slide-builder';
import { Button } from '@/components/common/Button';
import { SlideStage } from '@/components/common/SlideStage';
import type { SongDraft } from '../types/song-draft';

export interface SongPreviewProps {
  draft: SongDraft;
  theme: ThemeSettings;
  onGoLive: () => void;
  goLiveDisabled?: boolean;
}

/**
 * Shows the slides this song will produce with the active theme, using the same
 * slide builder as the projector so what you see is what the congregation sees.
 */
export function SongPreview({ draft, theme, onGoLive, goLiveDisabled }: SongPreviewProps) {
  const slides = useMemo(() => {
    const song: Song = {
      id: 0,
      ...draft,
      ccliNumber: draft.ccliNumber || null,
      defaultBackground: null,
      themeId: null,
      isSample: false,
      createdAt: '',
      updatedAt: '',
    };
    return songToLiveSlides(song, { theme, mediaUrl: () => null });
  }, [draft, theme]);

  return (
    <div className="flex h-full flex-col">
      <div className="panel-header">
        <div>
          <p className="text-sm font-semibold">Slide preview</p>
          <p className="text-[11px] text-content-muted">
            {slides.length} slide{slides.length === 1 ? '' : 's'} · theme “{theme.fontFamily}”
          </p>
        </div>
        <Button
          variant="live"
          size="sm"
          icon={<Radio size={14} />}
          onClick={onGoLive}
          disabled={goLiveDisabled || slides.length === 0}
        >
          Go Live
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {slides.length === 0 ? (
          <p className="p-4 text-center text-xs text-content-muted">
            Add lyrics to a section to see the slides.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {slides.map((slide) => (
              <div key={slide.id}>
                <div className="slide-thumb">
                  <SlideStage slide={slide} />
                </div>
                <p className="mt-1 truncate text-[11px] font-medium text-content-muted">
                  {slide.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

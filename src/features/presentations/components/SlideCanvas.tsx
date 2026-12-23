import type { Slide, ThemeSettings } from '@shared/models';
import { presentationSlideToLiveSlide } from '@shared/slide-builder';
import { SlideStage } from '@/components/common/SlideStage';
import { api } from '@/services/api';
import { usePresentationStore } from '../store/presentation-store';

export interface SlideCanvasProps {
  slide: Slide | null;
  theme: ThemeSettings;
}

/**
 * The large editing surface: an exact preview of the projector output plus the text
 * fields for the selected slide.
 */
export function SlideCanvas({ slide, theme }: SlideCanvasProps) {
  const updateSlide = usePresentationStore((state) => state.updateSlide);

  if (!slide) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-content-muted">
        Add a slide to begin editing.
      </div>
    );
  }

  const liveSlide = presentationSlideToLiveSlide(slide, {
    theme,
    showReferences: true,
    mediaUrl: (fileName) => api.media.toUrl(fileName, 'image'),
  });

  return (
    <div className="flex min-w-0 shrink-0 flex-col min-[1400px]:min-h-0 min-[1400px]:flex-1">
      <div className="flex min-h-0 flex-1 items-center justify-center bg-[#0c0712] p-4">
        <div className="w-full max-w-4xl overflow-hidden rounded-lg border border-white/[0.06] shadow-panel">
          <div className="aspect-video w-full">
            <SlideStage slide={liveSlide} />
          </div>
        </div>
      </div>

      <div className="shrink-0 space-y-3 border-t border-white/[0.06] bg-surface-900 p-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="slide-label">
              Slide label
            </label>
            <input
              id="slide-label"
              className="input"
              value={slide.title}
              onChange={(event) => updateSlide(slide.id, { title: event.target.value })}
              placeholder="e.g. Verse 1"
            />
          </div>
          <div>
            <label className="label" htmlFor="slide-kind">
              Type
            </label>
            <select
              id="slide-kind"
              className="input"
              value={slide.kind}
              onChange={(event) =>
                updateSlide(slide.id, { kind: event.target.value as Slide['kind'] })
              }
            >
              <option value="text">Custom text</option>
              <option value="title">Title</option>
              <option value="lyrics">Lyrics</option>
              <option value="bible">Bible verse</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="slide-reference">
              Reference (shown under the text)
            </label>
            <input
              id="slide-reference"
              className="input"
              value={slide.reference}
              onChange={(event) => updateSlide(slide.id, { reference: event.target.value })}
              placeholder="Optional"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="slide-text">
            Slide text
          </label>
          <textarea
            id="slide-text"
            className="input font-mono text-sm leading-relaxed"
            rows={4}
            value={slide.text}
            onChange={(event) => updateSlide(slide.id, { text: event.target.value })}
            placeholder="Type the text to project…"
          />
        </div>

        <div>
          <label className="label" htmlFor="slide-notes">
            Operator notes (not projected)
          </label>
          <input
            id="slide-notes"
            className="input"
            value={slide.notes}
            onChange={(event) => updateSlide(slide.id, { notes: event.target.value })}
          />
        </div>
      </div>
    </div>
  );
}

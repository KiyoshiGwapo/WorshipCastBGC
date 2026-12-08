import clsx from 'clsx';
import { Copy, Film, Image as ImageIcon, Plus, Trash2, Type } from 'lucide-react';
import { useState } from 'react';
import type { Slide, ThemeSettings } from '@shared/models';
import { presentationSlideToLiveSlide } from '@shared/slide-builder';
import { Button } from '@/components/common/Button';
import { SlideStage } from '@/components/common/SlideStage';
import { api } from '@/services/api';
import { usePresentationStore } from '../store/presentation-store';

export interface SlideListProps {
  theme: ThemeSettings;
}

/** Ordered slide thumbnails with drag-and-drop reordering. */
export function SlideList({ theme }: SlideListProps) {
  const slides = usePresentationStore((state) => state.slides);
  const selectedSlideId = usePresentationStore((state) => state.selectedSlideId);
  const store = usePresentationStore();
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  return (
    <div className="flex w-60 shrink-0 flex-col border-r border-surface-700 bg-surface-900">
      <div className="flex items-center justify-between border-b border-surface-700 px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-content-muted">
          Slides ({slides.length})
        </p>
        <Button
          size="sm"
          variant="ghost"
          icon={<Plus size={13} />}
          onClick={() => store.addSlide('text', { text: 'New slide' })}
          title="Add a text slide"
        >
          Add
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        {slides.map((slide, index) => (
          <SlideTile
            key={slide.id}
            slide={slide}
            index={index}
            theme={theme}
            selected={slide.id === selectedSlideId}
            dragging={dragIndex === index}
            onSelect={() => store.selectSlide(slide.id)}
            onDragStart={() => setDragIndex(index)}
            onDrop={() => {
              if (dragIndex !== null) store.moveSlide(dragIndex, index);
              setDragIndex(null);
            }}
            onDuplicate={() => store.duplicateSlide(slide.id)}
            onRemove={() => store.removeSlide(slide.id)}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5 border-t border-surface-700 p-2">
        <Button
          size="sm"
          variant="ghost"
          icon={<Type size={13} />}
          onClick={() => store.addSlide('text')}
        >
          Text
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<ImageIcon size={13} />}
          onClick={() => store.addSlide('image')}
        >
          Image
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<Film size={13} />}
          onClick={() => store.addSlide('video')}
          className="col-span-2"
        >
          Video slide
        </Button>
      </div>
    </div>
  );
}

interface SlideTileProps {
  slide: Slide;
  index: number;
  theme: ThemeSettings;
  selected: boolean;
  dragging: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onDrop: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function SlideTile({
  slide,
  index,
  theme,
  selected,
  dragging,
  onSelect,
  onDragStart,
  onDrop,
  onDuplicate,
  onRemove,
}: SlideTileProps) {
  const liveSlide = presentationSlideToLiveSlide(slide, {
    theme,
    showReferences: true,
    mediaUrl: (fileName) => api.media.toUrl(fileName, 'image'),
  });

  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
      className={clsx(
        'group rounded-lg border p-1.5 transition-colors',
        selected
          ? 'border-accent-500 bg-surface-800'
          : 'border-surface-700 hover:border-surface-600',
        dragging && 'opacity-50',
      )}
    >
      <button type="button" onClick={onSelect} className="block w-full text-left">
        <div className="slide-thumb">
          <SlideStage slide={liveSlide} />
        </div>
        <div className="mt-1 flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-medium">
            {index + 1}. {slide.title || slide.kind}
          </span>
        </div>
      </button>
      <div className="mt-1 flex justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          className="rounded p-1 text-content-faint hover:bg-surface-700 hover:text-content"
          onClick={onDuplicate}
          aria-label="Duplicate slide"
        >
          <Copy size={12} />
        </button>
        <button
          type="button"
          className="rounded p-1 text-live-400 hover:bg-surface-700"
          onClick={onRemove}
          aria-label="Delete slide"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Film,
  Image as ImageIcon,
  RotateCcw,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { Slide, TextAlign, ThemeSettings, VerticalAlign } from '@shared/models';
import { THEME_FONT_OPTIONS } from '@shared/themes';
import { Button } from '@/components/common/Button';
import { usePresentationStore } from '../store/presentation-store';
import { MediaPickerModal } from './MediaPickerModal';

export interface SlideInspectorProps {
  slide: Slide | null;
  theme: ThemeSettings;
}

/**
 * Per-slide appearance controls. Every control writes a slide-level override; any
 * value left untouched keeps following the active theme.
 */
export function SlideInspector({ slide, theme }: SlideInspectorProps) {
  const updateStyle = usePresentationStore((state) => state.updateStyle);
  const updateSlide = usePresentationStore((state) => state.updateSlide);
  const [picker, setPicker] = useState<'image' | 'video' | null>(null);

  if (!slide) {
    return (
      <aside className="shrink-0 border-t border-white/[0.06] bg-surface-900 min-[1400px]:w-72 min-[1400px]:border-l min-[1400px]:border-t-0 p-4">
        <p className="text-xs text-content-muted">Select a slide to edit its appearance.</p>
      </aside>
    );
  }

  const style = slide.style;
  const fontFamily = style.fontFamily ?? theme.fontFamily;
  const fontSize = style.fontSize ?? theme.fontSize;
  const fontWeight = style.fontWeight ?? theme.fontWeight;
  const color = style.color ?? theme.color;
  const align = style.align ?? theme.align;
  const verticalAlign = style.verticalAlign ?? theme.verticalAlign;
  const outlineWidth = style.outlineWidth ?? theme.outlineWidth;
  const outlineColor = style.outlineColor ?? theme.outlineColor;
  const shadow = style.shadow ?? theme.shadow;
  const uppercase = style.uppercase ?? theme.uppercase;
  const lineHeight = style.lineHeight ?? theme.lineHeight;
  const backgroundColor = style.backgroundColor ?? theme.backgroundColor;
  const transition = style.transition ?? theme.transition;
  const transitionDuration = style.transitionDuration ?? theme.transitionDuration;

  return (
    <aside className="flex flex-col shrink-0 border-t border-white/[0.06] bg-surface-900 min-[1400px]:w-72 min-[1400px]:border-l min-[1400px]:border-t-0">
      <div className="panel-header">
        <p className="text-sm font-semibold">Slide appearance</p>
        <Button
          size="sm"
          variant="ghost"
          icon={<RotateCcw size={13} />}
          onClick={() => updateStyle(slide.id, {})}
          title="Clear overrides is not supported per field; edit a value to update it"
        >
          Reset
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        <section className="space-y-2">
          <p className="label mb-0">Text</p>
          <div>
            <label className="label" htmlFor="style-font">
              Font
            </label>
            <select
              id="style-font"
              className="input input-sm"
              value={fontFamily}
              onChange={(event) => updateStyle(slide.id, { fontFamily: event.target.value })}
            >
              {THEME_FONT_OPTIONS.every((option) => option.value !== fontFamily) ? (
                <option value={fontFamily}>{fontFamily}</option>
              ) : null}
              {THEME_FONT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="style-size">
                Size ({fontSize}px)
              </label>
              <input
                id="style-size"
                type="range"
                min={24}
                max={160}
                step={2}
                className="range"
                value={fontSize}
                onChange={(event) =>
                  updateStyle(slide.id, { fontSize: Number(event.target.value) })
                }
              />
            </div>
            <div>
              <label className="label" htmlFor="style-weight">
                Weight
              </label>
              <select
                id="style-weight"
                className="input input-sm"
                value={fontWeight}
                onChange={(event) =>
                  updateStyle(slide.id, { fontWeight: Number(event.target.value) })
                }
              >
                <option value={300}>Light</option>
                <option value={400}>Regular</option>
                <option value={600}>Semibold</option>
                <option value={700}>Bold</option>
                <option value={900}>Black</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="style-color">
                Text colour
              </label>
              <input
                id="style-color"
                type="color"
                className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-surface-900"
                value={color}
                onChange={(event) => updateStyle(slide.id, { color: event.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="style-line-height">
                Line height ({lineHeight.toFixed(2)})
              </label>
              <input
                id="style-line-height"
                type="range"
                min={1}
                max={1.9}
                step={0.05}
                className="range"
                value={lineHeight}
                onChange={(event) =>
                  updateStyle(slide.id, { lineHeight: Number(event.target.value) })
                }
              />
            </div>
          </div>

          <div>
            <span className="label">Alignment</span>
            <div className="flex gap-1">
              {(
                [
                  { value: 'left', Icon: AlignLeft },
                  { value: 'center', Icon: AlignCenter },
                  { value: 'right', Icon: AlignRight },
                ] as Array<{ value: TextAlign; Icon: typeof AlignLeft }>
              ).map(({ value, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateStyle(slide.id, { align: value })}
                  className={
                    align === value
                      ? 'flex-1 rounded-md bg-accent-500 px-2 py-1.5 text-ink'
                      : 'flex-1 rounded-md bg-surface-800 px-2 py-1.5 text-content-muted hover:text-content'
                  }
                  aria-label={`Align ${value}`}
                >
                  <Icon size={14} className="mx-auto" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="style-vertical">
              Vertical position
            </label>
            <select
              id="style-vertical"
              className="input input-sm"
              value={verticalAlign}
              onChange={(event) =>
                updateStyle(slide.id, { verticalAlign: event.target.value as VerticalAlign })
              }
            >
              <option value="top">Top</option>
              <option value="middle">Middle</option>
              <option value="bottom">Bottom</option>
            </select>
          </div>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Outline &amp; shadow</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="style-outline">
                Outline ({outlineWidth}px)
              </label>
              <input
                id="style-outline"
                type="range"
                min={0}
                max={10}
                step={0.5}
                className="range"
                value={outlineWidth}
                onChange={(event) =>
                  updateStyle(slide.id, { outlineWidth: Number(event.target.value) })
                }
              />
            </div>
            <div>
              <label className="label" htmlFor="style-outline-color">
                Outline colour
              </label>
              <input
                id="style-outline-color"
                type="color"
                className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-surface-900"
                value={outlineColor}
                onChange={(event) => updateStyle(slide.id, { outlineColor: event.target.value })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="checkbox"
              checked={shadow}
              onChange={(event) => updateStyle(slide.id, { shadow: event.target.checked })}
            />
            Drop shadow
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="checkbox"
              checked={uppercase}
              onChange={(event) => updateStyle(slide.id, { uppercase: event.target.checked })}
            />
            Uppercase text
          </label>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Background</p>
          <div>
            <label className="label" htmlFor="style-bg">
              Background colour
            </label>
            <input
              id="style-bg"
              type="color"
              className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-surface-900"
              value={backgroundColor}
              onChange={(event) => updateStyle(slide.id, { backgroundColor: event.target.value })}
            />
          </div>

          <div className="rounded-lg border border-white/[0.06] p-2">
            <p className="mb-1 flex items-center gap-1 text-caption text-content-muted">
              <ImageIcon size={12} /> Image background
            </p>
            <p className="truncate text-caption text-content-faint">
              {slide.imagePath ?? 'Theme default'}
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setPicker('image')}>
                Choose…
              </Button>
              {slide.imagePath ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<X size={12} />}
                  onClick={() => updateSlide(slide.id, { imagePath: null })}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] p-2">
            <p className="mb-1 flex items-center gap-1 text-caption text-content-muted">
              <Film size={12} /> Video background
            </p>
            <p className="truncate text-caption text-content-faint">
              {slide.videoPath ?? 'Theme default'}
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setPicker('video')}>
                Choose…
              </Button>
              {slide.videoPath ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<X size={12} />}
                  onClick={() => updateSlide(slide.id, { videoPath: null })}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Transition</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              className="input input-sm"
              value={transition}
              onChange={(event) =>
                updateStyle(slide.id, {
                  transition: event.target.value as typeof transition,
                })
              }
              aria-label="Transition"
            >
              <option value="none">None</option>
              <option value="fade">Fade</option>
              <option value="slide">Slide</option>
              <option value="zoom">Zoom</option>
            </select>
            <input
              type="number"
              className="input input-sm"
              min={0}
              max={2000}
              step={50}
              value={transitionDuration}
              onChange={(event) =>
                updateStyle(slide.id, { transitionDuration: Number(event.target.value) })
              }
              aria-label="Transition duration in milliseconds"
            />
          </div>
        </section>
      </div>

      <MediaPickerModal
        open={picker !== null}
        type={picker ?? 'image'}
        title={picker === 'video' ? 'Choose a background video' : 'Choose a background image'}
        onClose={() => setPicker(null)}
        onSelect={(asset) => {
          if (picker === 'video') {
            updateSlide(slide.id, { videoPath: asset.fileName, imagePath: null });
          } else {
            updateSlide(slide.id, { imagePath: asset.fileName, videoPath: null });
          }
        }}
      />
    </aside>
  );
}

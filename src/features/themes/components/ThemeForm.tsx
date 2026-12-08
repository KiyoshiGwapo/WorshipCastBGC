import { AlignCenter, AlignLeft, AlignRight, Film, Image as ImageIcon, X } from 'lucide-react';
import { useState } from 'react';
import type { SlideTransition, TextAlign, VerticalAlign } from '@shared/models';
import { THEME_FONT_OPTIONS } from '@shared/themes';
import { Button } from '@/components/common/Button';
import { MediaPickerModal } from '@/features/presentations/components/MediaPickerModal';
import { useThemeStore } from '../store/theme-store';

export interface ThemeFormProps {
  disabled: boolean;
}

/** All theme appearance controls, grouped by what they affect. */
export function ThemeForm({ disabled }: ThemeFormProps) {
  const settings = useThemeStore((state) => state.settings);
  const update = useThemeStore((state) => state.update);
  const [picker, setPicker] = useState<'image' | 'video' | null>(null);

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
      <fieldset disabled={disabled} className="space-y-4 disabled:opacity-60">
        <section className="space-y-2">
          <p className="label mb-0">Typography</p>
          <div>
            <label className="label" htmlFor="theme-font">
              Font family
            </label>
            <select
              id="theme-font"
              className="input input-sm"
              value={settings.fontFamily}
              onChange={(event) => update({ fontFamily: event.target.value })}
            >
              {THEME_FONT_OPTIONS.every((option) => option.value !== settings.fontFamily) ? (
                <option value={settings.fontFamily}>{settings.fontFamily}</option>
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
              <label className="label" htmlFor="theme-size">
                Size ({settings.fontSize}px)
              </label>
              <input
                id="theme-size"
                type="range"
                min={24}
                max={140}
                step={2}
                className="range"
                value={settings.fontSize}
                onChange={(event) => update({ fontSize: Number(event.target.value) })}
              />
            </div>
            <div>
              <label className="label" htmlFor="theme-weight">
                Weight
              </label>
              <select
                id="theme-weight"
                className="input input-sm"
                value={settings.fontWeight}
                onChange={(event) => update({ fontWeight: Number(event.target.value) })}
              >
                <option value={300}>Light</option>
                <option value={400}>Regular</option>
                <option value={500}>Medium</option>
                <option value={600}>Semibold</option>
                <option value={700}>Bold</option>
                <option value={900}>Black</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="theme-line-height">
                Line height ({settings.lineHeight.toFixed(2)})
              </label>
              <input
                id="theme-line-height"
                type="range"
                min={1}
                max={1.9}
                step={0.05}
                className="range"
                value={settings.lineHeight}
                onChange={(event) => update({ lineHeight: Number(event.target.value) })}
              />
            </div>
            <div>
              <label className="label" htmlFor="theme-lines">
                Lyric lines per slide ({settings.maxLinesPerSlide})
              </label>
              <input
                id="theme-lines"
                type="range"
                min={1}
                max={8}
                step={1}
                className="range"
                value={settings.maxLinesPerSlide}
                onChange={(event) => update({ maxLinesPerSlide: Number(event.target.value) })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="checkbox"
              checked={settings.uppercase}
              onChange={(event) => update({ uppercase: event.target.checked })}
            />
            Uppercase text
          </label>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Colours</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="theme-color">
                Text
              </label>
              <input
                id="theme-color"
                type="color"
                className="h-9 w-full cursor-pointer rounded-lg border border-surface-600 bg-surface-900"
                value={settings.color}
                onChange={(event) => update({ color: event.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="theme-bg">
                Background
              </label>
              <input
                id="theme-bg"
                type="color"
                className="h-9 w-full cursor-pointer rounded-lg border border-surface-600 bg-surface-900"
                value={settings.backgroundColor}
                onChange={(event) => update({ backgroundColor: event.target.value })}
              />
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Layout</p>
          <div>
            <span className="label">Horizontal alignment</span>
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
                  onClick={() => update({ align: value })}
                  className={
                    settings.align === value
                      ? 'flex-1 rounded-md bg-accent-500 px-2 py-1.5 text-surface-950'
                      : 'flex-1 rounded-md bg-surface-800 px-2 py-1.5 text-content-muted hover:text-content'
                  }
                  aria-label={`Align ${value}`}
                >
                  <Icon size={14} className="mx-auto" />
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="theme-vertical">
                Vertical
              </label>
              <select
                id="theme-vertical"
                className="input input-sm"
                value={settings.verticalAlign}
                onChange={(event) => update({ verticalAlign: event.target.value as VerticalAlign })}
              >
                <option value="top">Top</option>
                <option value="middle">Middle</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="theme-padding">
                Safe margin ({settings.padding}%)
              </label>
              <input
                id="theme-padding"
                type="range"
                min={0}
                max={15}
                step={0.5}
                className="range"
                value={settings.padding}
                onChange={(event) => update({ padding: Number(event.target.value) })}
              />
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Outline &amp; shadow</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="theme-outline">
                Outline ({settings.outlineWidth}px)
              </label>
              <input
                id="theme-outline"
                type="range"
                min={0}
                max={10}
                step={0.5}
                className="range"
                value={settings.outlineWidth}
                onChange={(event) => update({ outlineWidth: Number(event.target.value) })}
              />
            </div>
            <div>
              <label className="label" htmlFor="theme-outline-color">
                Outline colour
              </label>
              <input
                id="theme-outline-color"
                type="color"
                className="h-9 w-full cursor-pointer rounded-lg border border-surface-600 bg-surface-900"
                value={settings.outlineColor}
                onChange={(event) => update({ outlineColor: event.target.value })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="checkbox"
              checked={settings.shadow}
              onChange={(event) => update({ shadow: event.target.checked })}
            />
            Drop shadow
          </label>
          {settings.shadow ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="theme-shadow-color">
                  Shadow colour
                </label>
                <input
                  id="theme-shadow-color"
                  type="color"
                  className="h-9 w-full cursor-pointer rounded-lg border border-surface-600 bg-surface-900"
                  value={settings.shadowColor}
                  onChange={(event) => update({ shadowColor: event.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="theme-shadow-blur">
                  Blur ({settings.shadowBlur}px)
                </label>
                <input
                  id="theme-shadow-blur"
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  className="range"
                  value={settings.shadowBlur}
                  onChange={(event) => update({ shadowBlur: Number(event.target.value) })}
                />
              </div>
            </div>
          ) : null}
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Background media</p>
          <div className="rounded-lg border border-surface-700 p-2">
            <p className="mb-1 flex items-center gap-1 text-[11px] text-content-muted">
              <ImageIcon size={12} /> Background image
            </p>
            <p className="truncate text-[11px] text-content-faint">
              {settings.backgroundImage ?? 'None (colour only)'}
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setPicker('image')}>
                Choose…
              </Button>
              {settings.backgroundImage ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<X size={12} />}
                  onClick={() => update({ backgroundImage: null })}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>
          <div className="rounded-lg border border-surface-700 p-2">
            <p className="mb-1 flex items-center gap-1 text-[11px] text-content-muted">
              <Film size={12} /> Background video
            </p>
            <p className="truncate text-[11px] text-content-faint">
              {settings.backgroundVideo ?? 'None'}
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setPicker('video')}>
                Choose…
              </Button>
              {settings.backgroundVideo ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<X size={12} />}
                  onClick={() => update({ backgroundVideo: null })}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <p className="label mb-0">Slide transition</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              className="input input-sm"
              value={settings.transition}
              onChange={(event) => update({ transition: event.target.value as SlideTransition })}
              aria-label="Slide transition"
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
              value={settings.transitionDuration}
              onChange={(event) => update({ transitionDuration: Number(event.target.value) })}
              aria-label="Transition duration in milliseconds"
            />
          </div>
        </section>
      </fieldset>

      <MediaPickerModal
        open={picker !== null}
        type={picker ?? 'image'}
        title={picker === 'video' ? 'Choose a background video' : 'Choose a background image'}
        onClose={() => setPicker(null)}
        onSelect={(asset) => {
          if (picker === 'video') update({ backgroundVideo: asset.fileName });
          else update({ backgroundImage: asset.fileName });
        }}
      />
    </div>
  );
}

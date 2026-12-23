import clsx from 'clsx';
import { Upload } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BACKGROUND_COLORS,
  BACKGROUND_SCENES,
  DEFAULT_SLIDE_BACKGROUND,
  MAX_BACKGROUND_DIM,
  resolveSlideBackground,
  sceneUrl,
} from '@shared/backgrounds';
import type { LiveSlide, MediaAsset, SlideBackground } from '@shared/models';
import { DEFAULT_THEME_SETTINGS } from '@shared/themes';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { SlideStage } from '@/components/common/SlideStage';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { selectCurrentSlide, useLiveStore } from '@/stores/presentation-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useMediaStore } from '@/features/media/store/media-store';

const EXAMPLE_SLIDE: LiveSlide = {
  id: 'background-example',
  kind: 'lyrics',
  label: 'Example',
  text: 'Your words will look\nlike this',
  reference: '',
  imageUrl: null,
  videoUrl: null,
  style: DEFAULT_THEME_SETTINGS,
};

/** Choose the picture, video or color behind every slide. Nothing changes until it is used. */
export function BackgroundPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const saved = useSettingsStore((state) => state.settings?.slideBackground);
  const update = useSettingsStore((state) => state.update);
  const current = useLiveStore(selectCurrentSlide);
  const [choice, setChoice] = useState<SlideBackground>(DEFAULT_SLIDE_BACKGROUND);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setChoice(useSettingsStore.getState().settings?.slideBackground ?? DEFAULT_SLIDE_BACKGROUND);
    void api.media
      .list()
      .then((list) => setAssets(list.filter((asset) => !asset.missing)))
      .catch((error: unknown) => toast.error(errorMessage(error, 'Media could not be loaded.')));
  }, [open]);

  const background = useMemo(
    () =>
      resolveSlideBackground(choice, (fileName) =>
        api.media.toUrl(fileName, choice.kind === 'video' ? 'video' : 'image'),
      ),
    [choice],
  );

  const pick = (kind: SlideBackground['kind'], value: string) =>
    setChoice((before) => ({ ...before, kind, value }));
  const isPicked = (kind: SlideBackground['kind'], value: string) =>
    choice.kind === kind && choice.value === value;

  const addOwn = async () => {
    try {
      const imported = await api.media.import();
      if (imported.length === 0) return;
      setAssets((before) => [...imported, ...before]);
      pick(imported[0].type, imported[0].fileName);
      void useMediaStore.getState().load();
    } catch (error) {
      toast.error(errorMessage(error, 'That file could not be added.'));
    }
  };

  const use = async () => {
    setSaving(true);
    await update({ slideBackground: choice });
    setSaving(false);
    onClose();
  };

  const example = current?.text && !current.ownBackground ? current : EXAMPLE_SLIDE;
  const hasPicture = background !== null && choice.kind !== 'color';
  const changed = JSON.stringify(choice) !== JSON.stringify(saved);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Slide background"
      description="Goes behind songs, Bible verses and announcements. A slide with its own picture keeps it."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!changed || saving} onClick={() => void use()}>
            Use this background
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_260px] gap-5">
        <div className="max-h-[54vh] space-y-4 overflow-y-auto p-1">
          <Group title="Your pictures and videos">
            <button
              type="button"
              onClick={() => void addOwn()}
              className="flex aspect-video flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-white/25 text-xs font-medium text-content transition hover:border-accent-500 hover:bg-surface-800"
            >
              <Upload size={18} className="text-accent-400" />
              Add your own
            </button>
            {assets.map((asset) => (
              <Tile
                key={asset.id}
                name={asset.name}
                picked={isPicked(asset.type, asset.fileName)}
                onPick={() => pick(asset.type, asset.fileName)}
              >
                {asset.type === 'image' ? (
                  <img
                    src={api.media.toUrl(asset.fileName, 'image')}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <video
                    src={api.media.toUrl(asset.fileName, 'video')}
                    className="h-full w-full object-cover"
                    muted
                    preload="metadata"
                  />
                )}
              </Tile>
            ))}
          </Group>

          <Group title="Ready-made pictures">
            {BACKGROUND_SCENES.map((scene) => (
              <Tile
                key={scene.id}
                name={scene.name}
                picked={isPicked('scene', scene.id)}
                onPick={() => pick('scene', scene.id)}
              >
                <img src={sceneUrl(scene.id)} alt="" className="h-full w-full object-cover" />
              </Tile>
            ))}
          </Group>

          <Group title="Plain colors">
            {BACKGROUND_COLORS.map((color) => (
              <Tile
                key={color.value}
                name={color.name}
                picked={isPicked('color', color.value)}
                onPick={() => pick('color', color.value)}
              >
                <div className="h-full w-full" style={{ backgroundColor: color.value }} />
              </Tile>
            ))}
          </Group>
        </div>

        <div className="space-y-3">
          <div>
            <span className="label">Preview</span>
            <div className="aspect-video overflow-hidden rounded-lg border border-white/[0.14]">
              <SlideStage slide={example} background={background} />
            </div>
          </div>
          {hasPicture ? (
            <div>
              <label className="label" htmlFor="background-dim">
                Darken the picture ({choice.dim}%)
              </label>
              <input
                id="background-dim"
                type="range"
                className="w-full accent-accent-500"
                min={0}
                max={MAX_BACKGROUND_DIM}
                step={5}
                value={choice.dim}
                onChange={(event) =>
                  setChoice((before) => ({ ...before, dim: Number(event.target.value) }))
                }
              />
              <p className="mt-1 text-caption text-content-muted">
                Darker makes the words easier to read.
              </p>
            </div>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            disabled={choice.kind === 'theme'}
            onClick={() => pick('theme', '')}
          >
            Back to the theme background
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="label">{title}</h3>
      <div className="grid grid-cols-3 gap-2.5">{children}</div>
    </section>
  );
}

function Tile({
  name,
  picked,
  onPick,
  children,
}: {
  name: string;
  picked: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={picked} onClick={onPick} className="min-w-0 text-left">
      <div
        className={clsx(
          'aspect-video overflow-hidden rounded-lg ring-2 transition',
          picked ? 'ring-accent-500' : 'ring-white/10 hover:ring-white/40',
        )}
      >
        {children}
      </div>
      <span
        className={clsx(
          'mt-1 block truncate text-caption',
          picked ? 'font-semibold text-accent-300' : 'text-content-muted',
        )}
      >
        {name}
      </span>
    </button>
  );
}

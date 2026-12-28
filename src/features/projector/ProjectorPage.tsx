import { SlideStage } from '@/components/common/SlideStage';
import { useLiveStore } from '@/stores/presentation-store';

/**
 * The congregation-facing output window.
 *
 * It renders only the live slide — no chrome, no cursor — and stays black when
 * nothing is being presented.
 */
export function ProjectorPage() {
  const live = useLiveStore((state) => state.live);
  const current = live.slides[live.index] ?? null;

  return (
    <div className="h-screen w-screen cursor-none overflow-hidden bg-black">
      <SlideStage
        slide={current}
        isBlack={live.isBlack}
        isClear={live.isClear}
        showLogo={live.showLogo}
        logoUrl={live.logoUrl}
      />
    </div>
  );
}

import clsx from 'clsx';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { LiveBackground, LiveSlide } from '@shared/models';
import { useLiveStore } from '@/stores/presentation-store';

export interface SlideStageProps {
  slide: LiveSlide | null;
  /** Congregation blackout. */
  isBlack?: boolean;
  /** Hide the text but keep the background (the "clear" action). */
  isClear?: boolean;
  showLogo?: boolean;
  logoUrl?: string | null;
  /** Replaces the chosen background, to try one out before it is used. */
  background?: LiveBackground | null;
  className?: string;
  /** Extra overlay content (e.g. a "no signal" hint in the operator preview). */
  overlay?: ReactNode;
}

const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;

const ENTER_ANIMATION: Record<string, string> = {
  none: '',
  fade: 'animate-fade-in',
  slide: 'animate-slide-in',
  zoom: 'animate-zoom-in',
};

/**
 * Renders a live slide exactly the same way on every surface (operator preview,
 * projector window, stage monitor, thumbnails).
 *
 * Slides are drawn on a fixed 1920×1080 canvas and scaled to fit the container, so
 * font sizes chosen by the operator look identical on a 1080p projector and in a
 * small preview tile.
 */
export function SlideStage({
  slide,
  isBlack = false,
  isClear = false,
  showLogo = false,
  logoUrl = null,
  background,
  className,
  overlay,
}: SlideStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scale = useFitScale(containerRef);

  const style = slide?.style;
  const liveBackground = useLiveStore((state) => state.live.background);
  // The background chosen for the service goes behind every slide without its own one.
  const chosen =
    !slide || slide.ownBackground ? null : background === undefined ? liveBackground : background;
  const imageUrl = chosen ? chosen.imageUrl : (slide?.imageUrl ?? null);
  const videoUrl = chosen ? chosen.videoUrl : (slide?.videoUrl ?? null);
  const backgroundColor = isBlack
    ? '#000000'
    : (chosen?.color ?? style?.backgroundColor ?? '#050810');
  const text = slide?.text ?? '';
  const reference = slide?.reference ?? '';
  const transitionClass = ENTER_ANIMATION[style?.transition ?? 'fade'] ?? '';
  const transitionDuration = style?.transitionDuration ?? 400;

  return (
    <div
      ref={containerRef}
      className={clsx('relative h-full w-full overflow-hidden bg-black', className)}
      style={{ backgroundColor }}
    >
      {/* Background media */}
      {!isBlack && videoUrl ? (
        <video
          key={videoUrl}
          className="absolute inset-0 h-full w-full object-cover"
          src={videoUrl}
          autoPlay
          loop
          muted
          playsInline
        />
      ) : null}
      {!isBlack && !videoUrl && imageUrl ? (
        <img
          key={imageUrl}
          className="absolute inset-0 h-full w-full object-cover"
          src={imageUrl}
          alt=""
          draggable={false}
        />
      ) : null}
      {!isBlack && chosen && chosen.dim > 0 ? (
        <div className="absolute inset-0 bg-black" style={{ opacity: chosen.dim / 100 }} />
      ) : null}

      {isBlack ? null : (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
          <div
            className="shrink-0 origin-center"
            style={{
              width: DESIGN_WIDTH,
              height: DESIGN_HEIGHT,
              transform: `scale(${scale})`,
              fontFamily: style?.fontFamily ?? 'Inter',
            }}
          >
            {text && !isClear ? (
              <div
                key={slide?.id}
                className={clsx('flex h-full w-full', transitionClass)}
                style={{
                  padding: `${style?.padding ?? 6}%`,
                  alignItems: verticalToFlex(style?.verticalAlign ?? 'middle'),
                  justifyContent: alignToFlex(style?.align ?? 'center'),
                  animationDuration: `${transitionDuration}ms`,
                }}
              >
                <div
                  className="break-anywhere"
                  style={{
                    maxWidth: '100%',
                    color: style?.color ?? '#ffffff',
                    fontSize: style?.fontSize ?? 64,
                    fontWeight: style?.fontWeight ?? 600,
                    lineHeight: style?.lineHeight ?? 1.25,
                    textAlign: style?.align ?? 'center',
                    whiteSpace: 'pre-wrap',
                    textTransform: style?.uppercase ? 'uppercase' : 'none',
                    textShadow:
                      style?.shadow && style.shadowBlur > 0
                        ? `0 0 ${style.shadowBlur}px ${style.shadowColor}`
                        : undefined,
                    WebkitTextStroke:
                      style && style.outlineWidth > 0
                        ? `${style.outlineWidth}px ${style.outlineColor}`
                        : undefined,
                    paintOrder: 'stroke fill',
                  }}
                >
                  {text}
                  {reference ? (
                    <div
                      style={{
                        marginTop: '0.45em',
                        fontSize: '0.36em',
                        fontWeight: 500,
                        opacity: 0.85,
                        letterSpacing: '0.02em',
                      }}
                    >
                      {reference}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {showLogo && logoUrl ? (
              <img
                src={logoUrl}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  right: '2.5%',
                  bottom: '2.5%',
                  width: '12%',
                  maxHeight: '18%',
                  objectFit: 'contain',
                  opacity: 0.9,
                }}
              />
            ) : null}
          </div>
        </div>
      )}

      {overlay}
    </div>
  );
}

function verticalToFlex(value: string): CSSProperties['alignItems'] {
  if (value === 'top') return 'flex-start';
  if (value === 'bottom') return 'flex-end';
  return 'center';
}

function alignToFlex(value: string): CSSProperties['justifyContent'] {
  if (value === 'left') return 'flex-start';
  if (value === 'right') return 'flex-end';
  return 'center';
}

/**
 * Observe the container and compute the scale that makes the 1920×1080 canvas fit.
 * Using a resize observer keeps everything sharp while the window is resized.
 */
function useFitScale(ref: React.RefObject<HTMLDivElement | null>): number {
  const [scale, setScale] = useState(0.2);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      setScale(Math.min(width / DESIGN_WIDTH, height / DESIGN_HEIGHT));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return scale;
}

export const SCENARIO_ANIMATION_DURATION = 420;

export function readDisplay(media) {
  const mobileViewport = media('(max-width: 760px)');
  return {
    mobileViewport,
    isMobileViewport: () => mobileViewport.matches,
    coarsePointer: media('(pointer: coarse)'),
    reducedMotion: media('(prefers-reduced-motion: reduce)').matches
  };
}

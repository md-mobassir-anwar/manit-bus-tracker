export const SWIPE_THRESHOLD_PX = 28;

export type SwipeOutcome = "collapse" | "expand" | null;

/**
 * Determines whether a pointer/touch drag on the mobile control panel
 * should collapse or expand the panel.
 */
export function detectPanelSwipe(dx: number, dy: number): SwipeOutcome {
  if (Math.abs(dy) < SWIPE_THRESHOLD_PX) return null;
  if (Math.abs(dy) <= Math.abs(dx)) return null;
  return dy < 0 ? "collapse" : "expand";
}

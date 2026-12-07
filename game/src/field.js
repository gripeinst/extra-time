// The cage's geometry, in one place so the model, the painting and the AI all
// measure the same pitch. The canvas is 1280x720; the touchlines sit inside the
// stands and the mouths are the 150 px gaps in each goal line.

export const FIELD = { left: 70, right: 1210, top: 110, bottom: 640 };
export const MOUTH = { top: 300, bottom: 450 };
export const CENTRE = { x: (FIELD.left + FIELD.right) / 2, y: (MOUTH.top + MOUTH.bottom) / 2 };
export const MATCH_SECONDS = 90;
export const CLOCK_SCALE = 60;

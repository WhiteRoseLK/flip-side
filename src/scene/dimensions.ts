/** Side of a 12-inch record sleeve, in metres (scene units). */
export const SLEEVE = 0.315;

export type Vec3 = readonly [number, number, number];

/** The turntable's screen (16:9), where the YouTube player shows: centre and size in metres. */
export const SCREEN = { width: 0.4, height: 0.225, x: 0.13, y: 0.69, z: -0.17 };

/** YouTube requires an embedded player at least 200 px tall; keep a little margin. */
export const MIN_PLAYER_PX = 210;

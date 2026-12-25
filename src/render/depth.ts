/** How the picture tells what is in front of what. */

/** Puts a corner of the sky behind everything else. Where the graphics card counts depth backwards, the far end is 0. */
export const FARTHEST = `
#ifdef USE_REVERSED_DEPTH_BUFFER
  gl_Position = vec4(p.xy, 0.0, p.w);
#else
  gl_Position = p.xyww;
#endif
`;

/** Nothing closer to the eye than this is drawn, in metres. Older browsers measure far things better when it is not too small. */
export const nearest = (exact: boolean): number => (exact ? 0.08 : 0.15);

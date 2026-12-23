/**
 * Width-limited delivery URLs for stored Cloudinary photographs.
 *
 * The original is never touched, and `c_limit` only scales down: no crop, pad
 * or upscale, so the framing is the photographer's. A short fixed list of
 * widths keeps the number of billed transformations small. Anything that is not
 * a plain Cloudinary upload URL passes through unchanged.
 */
const WIDTHS = [320, 480, 640, 960, 1280, 1600];

/** For a browser that ignores srcSet. */
const FALLBACK_WIDTH = 960;

// Matches only untransformed URLs: the version folder follows /upload/.
const UPLOAD =
  /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

export function cloudinarySources(src: string): {
  src: string;
  srcSet?: string;
} {
  const match = UPLOAD.exec(src);
  if (!match) return { src };

  const [, base, path] = match;
  const at = (width: number) =>
    `${base}c_limit,w_${width},f_auto,q_auto/${path}`;

  return {
    src: at(FALLBACK_WIDTH),
    srcSet: WIDTHS.map((width) => `${at(width)} ${width}w`).join(", "),
  };
}

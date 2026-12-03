// The image of the simple shadows (shadows_3d = simple;
// docs/plan/2026-12-02-00_desktop-port.md §C, W16, U26): a disc, white,
// as opaque as blobAlpha() of the way out from its middle (rcssmonitor's
// blob.frag computes it for every pixel). Stretched into each player's
// ellipse (blobShadow()) on a plane of instances, in black.
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three';
import { blobAlpha } from './scene-math';

/** The pixels of the image, across and down: enough for the smooth fall-off of a shadow a few meters long. */
export const BLOB_SIZE = 64;

/** The disc's pixels (RGBA), the disc filling the image (radius BLOB_SIZE / 2). */
export function blobImage(size: number = BLOB_SIZE): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const half = size / 2;
  for (let y = 0; y < size; ++y) {
    for (let x = 0; x < size; ++x) {
      const r = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half;
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(blobAlpha(r) * 255);
    }
  }
  return data;
}

export function blobTexture(): DataTexture {
  const t = new DataTexture(blobImage(), BLOB_SIZE, BLOB_SIZE, RGBAFormat, UnsignedByteType);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

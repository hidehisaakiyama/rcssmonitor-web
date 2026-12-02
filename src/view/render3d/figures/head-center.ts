// The center of a figure's head, where the line to its focus point starts
// (docs/plan/2026-12-02-00_desktop-port.md §D, U31): the rig's head bone is
// at the neck, with nothing at the top of the head, so the center is found
// from the mesh: the middle of the box of the vertices that the head bone
// moves most, in the bone's own space (once, in the bind pose). As the bone
// turns and moves, so does that point (gltf.ts).
import { Box3, Vector3, type Matrix4 } from 'three';

/**
 * Grows `box` around the vertices moved mostly (weight 0.5 or more) by a
 * bone, in the bone's space, and returns it (still empty if the bone moves
 * none of them).
 * @param positions the vertices (x, y, z each), in the mesh's bind space
 * @param skinIndex, skinWeight the four bones of each vertex and their weights
 * @param bone the bone's index in the skeleton
 * @param toBone from the mesh's bind space into the bone's: its inverse bind
 *   matrix times the mesh's bind matrix
 */
export function boneBox(
  positions: ArrayLike<number>,
  skinIndex: ArrayLike<number>,
  skinWeight: ArrayLike<number>,
  bone: number,
  toBone: Matrix4,
  box = new Box3(),
): Box3 {
  const v = new Vector3();
  const count = Math.floor(positions.length / 3);
  for (let i = 0; i < count; ++i) {
    let weight = 0;
    for (let k = 0; k < 4; ++k) {
      if (skinIndex[i * 4 + k] === bone) {
        weight += skinWeight[i * 4 + k] ?? 0;
      }
    }
    if (weight >= 0.5) {
      v.set(positions[i * 3] ?? 0, positions[i * 3 + 1] ?? 0, positions[i * 3 + 2] ?? 0);
      box.expandByPoint(v.applyMatrix4(toBone));
    }
  }
  return box;
}

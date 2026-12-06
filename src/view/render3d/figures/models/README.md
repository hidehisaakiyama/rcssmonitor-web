# The models of the human figures

- `Mannequin.glb`: the Mannequin and four animations (Idle_Loop, Walk_Loop,
  Jog_Fwd_Loop, Sprint_Loop) of the Universal Animation Library [Standard] by
  [Quaternius](https://quaternius.com/packs/universalanimationlibrary.html),
  CC0 1.0 (`UAL1_Standard.glb`, without root motion). Trimmed to those
  animations with glTF-Transform (prune, resample, quantize, meshopt): 7.6 MB
  to 346 kB.
- `WalkBack.bvh`, `JogBack.bvh`, `WalkRight.bvh`, `JogLeft.bvh`: one cycle
  each of walking and jogging backward and sideways, from the style
  Neutral of [the 100STYLE dataset](https://www.ianxmason.com/100style/)
  by Ian Mason, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):
  cut from `Neutral_BW.bvh`, `Neutral_BR.bvh`, `Neutral_SW.bvh` and
  `Neutral_SR.bvh`, looped (the end made to meet the start), and resampled
  to about 30 frames a second. The files are rcssmonitor's
  (`resources/figures/mannequin/`), byte for byte; its `cut_100style.py`
  cut them from the dataset's BVH files (<https://zenodo.org/records/8127870>).
  The figures read them when they load, put them on the Mannequin's
  skeleton, and mirror them for the other side (walking to the left,
  jogging to the right), as rcssmonitor does.
- `Actions.glb`: the skeleton (no mesh) and three animations of the
  [Universal Animation Library 2](https://quaternius.com/packs/universalanimationlibrary2.html)
  [Standard] by Quaternius, CC0 1.0: `Slide_Start` (the sliding tackle),
  `Slide_Exit` (getting up from it) and `LayToIdle` (getting up from the
  ground, after a foul). It is rcssmonitor's `Actions.glb`
  (`resources/figures/mannequin/`, written by its `pack_ual2_actions.py`
  from `UAL2_Standard.glb`, without root motion), compressed with
  glTF-Transform 4.5.1 (`gltf-transform meshopt`, without `resample`,
  which made it larger and further from rcssmonitor's): 120 kB to 62 kB.
  Its skeleton is the Mannequin's.
- `BaseCharacterMale.glb`, `BaseCharacterFemale.glb`: the male and the
  female bodies (`Superhero_Male_FullBody`, `Superhero_Female_FullBody`)
  of the [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)
  [Standard] by Quaternius, CC0 1.0, with their eyebrows and eyes and the
  hairstyles of the same pack made for each body's head
  (`Hair_SimpleParted`, `Hair_Buzzed` and `Hair_Beard` for the man,
  `Hair_Buns`, `Hair_Long` and `Hair_BuzzedFemale` for the woman). They
  are rcssmonitor's (`resources/figures/human/`, written by its
  `pack_base_character.py`: the skeleton, and of the meshes the positions,
  the normals, the joints, the weights and the triangles; the materials
  named for the 3D view), compressed with glTF-Transform 4.5.1
  (`gltf-transform meshopt`): 585 kB to 156 kB and 858 kB to 200 kB. It
  quantizes the positions (16 bits), the normals and the weights (8 bits);
  painted with the uniform (`figure-uniform.ts`), they differ from
  rcssmonitor's files at 2 vertices of the man's 7,281 and none of the
  woman's, and in the marks of the skin under the hairstyles at 3 of the
  man's. They have the Mannequin's 65 joints (the same names) and no clips:
  the 3D view moves them by the Mannequin's.

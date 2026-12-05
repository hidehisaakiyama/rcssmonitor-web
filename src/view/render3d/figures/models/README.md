# The model of the human figures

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

# 人型の動き (W29) 計画

| 項目 | 内容 |
|---|---|
| 作成日 | 2026-12-05 |
| 最終更新日 | 2026-12-05 |
| 対象 | develop (`16ff570`。20.0.0-beta.7 の準備を取り込んだもの)。移植の元は rcssmonitor の develop (`d68ce41`) |
| ブランチ | 計画書は develop から切った `docs/figure-motion-plan` で作り、PR で develop に取り込む。実装は develop から切った `feature/figure-motion` で、Phase ごとに行う |
| 計画 ID | RMW-06 |
| 計画 Issue | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/55 (総合の計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue) |
| 関連 | 総合の計画 [`2026-12-02-00_desktop-port.md`](2026-12-02-00_desktop-port.md) §6.3 (範囲と課題)、U6 (W9 は W29 の後で決める)、U14 (W24 の遅れは W29 で決める)、U17 (W29 を入れる)、U21 (W25 の目の高さに拡大倍率を掛ける)、§F (ライブの時計。F.7 の測定)。総合の計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 。[`docs/todo.md`](../todo.md) §4.3 の W29 と W24、§4.2 の W9、§2 の GPU の項目。宙を飛ぶボールの計画 [`2026-12-03-01_ball-flight-live-delay.md`](2026-12-03-01_ball-flight-live-delay.md) D5 (キーパーの高低のキャッチを W29 に回した)。rcssmonitor の 3D の計画 [`2026-11-11_3d-view.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-11_3d-view.md) §0.2 (W29、W9、W24)、§5.8、§5.9、§14 の 7-1〜7-5、9-4a〜9-5b の記録。rcssmonitor の [`docs/FIGURE_PACKS.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/FIGURE_PACKS.md)、[`docs/dev/FIGURE_ASSETS.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/dev/FIGURE_ASSETS.md)。rcssmonitor への追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 (TODO の W の状態。W29 だけが残っている) |

## Phase と Issue

| Phase | 内容 | 実装の記録 | Issue |
|---|---|---|---|
| 1 | 土台と歩きと走り (§4.1。D6、D8、D9、S1〜S5、S8、S10〜S12) | 4.1.2 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/56 |
| 2 | 動作とライブの 2 サイクル遅れ (§4.2。D2、D5、S13、S14) | 4.2.2 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/57 |
| 3 | 後ろと横の歩きと走り、その場の向き変え (§4.3。D4、D8、S6、S15) | 4.3.2 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/58 |
| 4 | 動作のクリップ (§4.4。D8、S6、S16) | 4.4.2 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/59 |
| 5 | 人の体と個性 (§4.5。D3、D8、S6、S7、S9、S17〜S19) | 4.5.2 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/60 |
| — | CI の Firefox で続けて落ちた E2E テスト「shows a live game two cycles behind」の直し (§10 の 2026-12-05 の記録) | 10 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/62 |

## 1. 目的と方針

### 目的

rcssmonitor 20 の 3D 表示は、人型の動きを Web 版から移した後に大きく改善した (rcssmonitor の TODO の W29)。それを Web 版に移す (総合の計画 U17)。

- **歩きと走り:** クリップの左足の接地をそろえて混ぜる。後ろと横へ進むときは、その向きのクリップを混ぜる。加速と減速、曲がるときに体を傾ける。止まって向きを変えるときは、脚を遅らせて足踏みする。
- **動作:** キックの足の接触を、ログの瞬間 (ビットの 1 フレーム前) に合わせる。首の回転を、胸、首、頭に分ける。キーパーのキャッチは、ボールの高さで低い姿勢と高い姿勢を混ぜる (宙を飛ぶボールの計画 D5)。スライディングと起き上がりはクリップで動かす。
- **人の体:** マネキンのほかに、男女の人の体を選べる。選手ごとに体、髪型、肌と髪の色を変え、ユニフォームを着せる。
- **大きさ:** 選手ごとの身長の比と、拡大倍率の設定を掛ける。
- **ライブ:** 3D を 2 サイクル遅れで描き、ライブでもキックなどの振りかぶりをログと同じに見せる (W24。総合の計画 U14)。

### 方針

- **移し方:**
  - コードは共有しない。rcssmonitor の振る舞いと数値を TypeScript で書き直す。
  - rcssmonitor の今の振る舞いを正とし、単体テストの場面と値を手本にする (総合の計画 S3、S4)。
  - rcssmonitor と変えるところは、`docs/parity.md` に書く。
- **状態を持たない:** 姿勢は、描くたびに、フレームと補間の割合だけから作る。同じフレームは、どうたどり着いても同じ姿勢になる (今の Web 版と rcssmonitor の原則)。three.js の AnimationMixer はやめ、クリップのキーを自前で読む。
- **層:** 姿勢の計算は WebGL に依存させず、Vitest で確かめる。three.js の描画に関わるのは、モデルの読み込み、骨の行列を GPU に渡す所、材質だけにする (S2)。
- **範囲:** rcssmonitor に同梱の 2 つのパック (マネキンと人の体) が使うものだけを移す。ユーザの人型パック (W9) だけが使うものは移さない (S1、総合の計画 U6)。
- **素材:** rcssmonitor と同じ素材を使う。glb は、Web 版の今のマネキンと同じく圧縮する。BVH は rcssmonitor と同じファイルを置く (S6)。

## 2. 現状

### 2.1 Web 版 (develop `16ff570`)

- **人型** (`src/view/render3d/figures/`):

  | ファイル | 行数 | 中身 |
  |---|---|---|
  | `figures.ts` | 159 | 型、動作のビットの続く範囲 (`actionRun()`)、曲線 |
  | `gltf.ts` | 475 | 読み込み、選手ごとのモデルの複製と AnimationMixer、骨を回して戻す (`Overlay`) |
  | `pose.ts` | 270 | 歩いた距離の表 (`gaitTable()`)、手続きの姿勢 |
  | `head-center.ts` | 42 | 頭の中心 (総合の計画 U31) |
  | `models/Mannequin.glb` | 346,224 バイト | Quaternius の UAL1 Standard のマネキンと 4 つのクリップ (CC0)。glTF-Transform で圧縮した |

- **動き:**
  - 待機、歩き、ジョグ、全力疾走のクリップを、速さで重みを決めて混ぜる。各クリップは「歩いた距離 / そのクリップの速さ」の時刻で読む。速さは目で合わせた 1.4、3.6、6.5 m/s。
  - 動作 (キック、タックル、ファウルを受けた、キャッチ、指差し) は、手続きの姿勢をクリップの上に重ねる。首は頭の骨だけで回す。
  - キックの接触は、ビットのあるフレームに置く。rcssmonitor より 1 サイクル遅い。
  - キャッチは、両手を上げる 1 つの姿勢で、ボールの高さを使わない。
  - AnimationMixer は値の変わらない骨を書き直さない。そのため、重ねた回転を描くたびに戻している (`undoTurns()`)。
- **大きさ:**
  - 人型は 1.2 倍に固定している (`gltf.ts` と `render3d.ts` の `FIGURE_SCALE`)。
  - 選手ごとの身長の比 (`scene-math.ts` の `heightRatio()`) は、選手視点の目の高さにだけ掛ける (W25)。人型と円柱には掛けない。
  - 当たり判定の円柱、簡易な影 (`blobShadow()`)、背番号の高さは、`FIGURE_SCALE` を掛けた大きさで決める。
- **設定:**
  - `player_model_3d` は `simple` と `figure`。設定ダイアログの Players & Ball タブの Players の Model。
  - Model のツールチップに「the CC0 Mannequin by Quaternius, 1.2 times life size」とある。
  - Help > About には、ライセンスの行 (`License: GPL-3.0-or-later. Parts are ported from rcssmonitor.`) だけがある。README の License の節に、マネキンの出典がある。
- **ライブ:** 3D は最新の 1 サイクル前を描く (`src/playback/live-delay.ts` の `LIVE_DELAY` = 1)。遅延ライブは `max(LIVE_DELAY, 遅れのフレーム数)` で遅らせる。
- **ボールの高さ:** 宙を飛ぶボール (`ball-flight.ts`) は、キャッチしたときの高さを返す `heightAtFrame()` を持つ (宙を飛ぶボールの計画 D5)。
- **単一 HTML:** 20.0.0-beta.7 の添付で 1,476,981 バイト。
  - vite-plugin-singlefile が、`Mannequin.glb` を base64 の data URI で埋め込む (461,632 文字。全体の 31%)。
  - 分割ビルドでは別のファイルで、人型を選んだときに読む (`figures/gltf.ts` を動的に import する)。
- **テスト:**
  - 単体テスト `test/unit/figures.test.ts` (5 件。動作の範囲、キックとタックル、ファウル、キャッチと指差し、歩いた距離)。
  - E2E テスト `test/e2e/view3d.spec.ts` の 3 件 (人型と円柱の描き分け、「plays the figures from the log: fouls, and the same pose however a frame is reached」、人型の後の円柱の位置)。
  - 揺らぎ: 2026-12-04 の develop の CI で、Firefox の「plays the figures from the log ...」が、ログの読み込みの 5 秒の待ちで落ちた (`docs/todo.md` §6)。

### 2.2 rcssmonitor (develop `d68ce41`)

- **ソース** (`src/view3d/`)。どれも OpenGL に依存しない計算で、Qt の算術型 (`QQuaternion`、`QMatrix4x4`) を使う。

  | ファイル | 行数 | 中身 | W9 だけのもの |
  |---|---|---|---|
  | `figures_3d` | 2,910 | パックの読み込み、歩きと走りの解析と混ぜ方、動作 (手続きの姿勢とクリップ)、向き変え、IK、配置の行列 | パックの読み込みの多く、同梱にない動作のクリップ |
  | `humanoid` | 1,444 | 人型の役割の層、骨格の既成、焼き直し (`retargetClip`)、鏡 (`mirrorClip`)、撮った部屋からの落ち着け (`settleCapture`) | mixamo、vroid、vrm の既成、A ポーズの補正、`restAs` |
  | `gait_table` | 729 | 歩いた周期の表 (`GaitTable`)、進む向きの混ぜ方 (`GaitWays`)、脚の向き | — |
  | `figure_actions` | 428 | 状態のビットから動作を読む (`FigureActionLog`) | — |
  | `figure_looks` | 408 | 選手ごとの体、髪型、肌と髪の色 | ほかのパックの体 |
  | `figure_uniform` | 684 | ユニフォームの境目の面、頭皮の印。シェーダ `skinned.frag` と対 | — |
  | `bvh_model` | 434 | BVH の読み込み | — |
  | `gltf_model` | 1,235 | glTF の読み込み (cgltf)、キーの読み出し | テクスチャ、VRM、拡張 |
  | `figure_pack`、`fbx_model` | 1,265、626 | `figure.json`、フォルダの探索、FBX | すべて |

- **姿勢の作り** (`frame_builder_3d.cpp`、`Figures3D::localPose()`):
  1. 歩いた周期の表を最新にする。選手ごとに、周期、速度、加速度、脚の向きを読む (`GaitTable::motion()`)。
  2. まわりのフレームから動作を読む (`FigureActionLog::read()`。2 フレーム先から 16 フレーム前まで)。
  3. 待機、歩きと走りのクリップを混ぜ、腰のひねり、足踏み、脚の遅れを加える。
  4. 首と動作の姿勢を重ね、キックの足を IK でボールに寄せる。
  5. 傾きと拡大を掛けて、骨の行列を作る。
  - 描くたびにフレームと割合だけから作る。歩いた周期の表 (ログ全体から一度求める) だけを取っておく。
- **区切りとコミット:** 7-1 骨つきの人型 (`91833e5`)、7-2 歩きと走り (`63a07bb`)、7-3 動作 (`d0b9580`)、ライブの 2 サイクル遅れと時計 (`d1f53d8`、`02c896f`)、7-4 仕上げと人の体 (`5f0b552`)、7-5 人の体の個性 (`1f45db8`)、9-4a BVH (`e63ccfb`)、9-4b 後ろと横の歩きと走り (`de88dab`)、9-5a 動作のクリップ (`d95c985`)、9-5b その場の向き変え (`c467131`、`657bfba`)。キーパーの高低のキャッチは 7-3 (`d0b9580`) で入った。
- **素材** (`resources/figures/`):

  | ファイル | 中身 | ライセンス | 大きさ |
  |---|---|---|---|
  | `mannequin/Mannequin.glb` | マネキンと 4 つのクリップ。Web 版の `Mannequin.glb` から圧縮を外したもので、中身は同じ | CC0 1.0 (Quaternius の UAL1 Standard) | 683,916 |
  | `mannequin/WalkBack.bvh`、`JogBack.bvh`、`WalkRight.bvh`、`JogLeft.bvh` | 後ろ歩き、後ろ走り、右歩き、左走りを 1 周期ずつ。100STYLE の Neutral から切り出し、つなぎ、約 30 fps にした (`cut_100style.py`)。反対側は鏡に映す | CC BY 4.0 (Ian Mason の 100STYLE) | 78,053 (4 本) |
  | `mannequin/Actions.glb` | 骨格と 3 つのクリップ (`Slide_Start`、`Slide_Exit`、`LayToIdle`) | CC0 1.0 (Quaternius の UAL2 Standard) | 120,460 |
  | `human/BaseCharacterMale.glb`、`BaseCharacterFemale.glb` | 男女の体、眉、目、体ごとの髪型 3 つ。マネキンと同じ 65 本の骨で、クリップはない | CC0 1.0 (Quaternius の Universal Base Characters Standard) | 584,668、858,060 |

- **出典の表示:** 設定ダイアログの Players & Ball タブで、Model の下に「Credits: Quaternius (CC0 1.0); Ian Mason (CC BY 4.0)」の行を出し、URL つきの全文をツールチップに出す (`src/config_dialog.cpp`)。About には出さない。出典の全文は、各パックの `figure.json` の `credits` にある。
- **設定:** `player_model_3d` (`simple`、`mannequin`、`human`。前の `figure` は `mannequin` として読む)、`figure_scale_3d` (既定 1.0、0.8〜1.5、0.05 刻み)、`figure_bodies_3d` (`mixed`、`male`、`female`。既定 `mixed`)。
- **ライブの 2 サイクル遅れ** (3D の計画の記録「2026-11-14: ライブの 2 サイクル遅れ」): 振りかぶりは動作の瞬間の最大 1 サイクル前から始まり、瞬間はビットのフレームの 1 つ前にある。ビットのフレームが届いてから 2 サイクル分を描けば、ライブでも振りかぶりがログと同じに見える。加速による傾きまで変わらないようにするには 3 サイクル要る (2 サイクルでは、新しいフレームで少し変わりうる)。
- **テスト** (`test/`): 人型に関わるテストは 8,376 行。
  - W9 なしで関係するのは約 5,300 行 (`test_figures_3d` 1,736、`test_humanoid` の 573、`test_gait_table` 630、`test_figure_actions` 339、`test_figure_looks` の 247、`test_figure_uniform` 433、`test_frame_builder_3d` の 379、`test_figure_pack` の 299、`test_gltf_model` の約 370、`test_bvh_model` の約 316)。
  - W9 だけのものは約 2,800 行。
  - 同じ姿勢の確かめ: `test_frame_builder_3d` の `samePose` (同じフレームを何度も描く、進んで戻る、跳んで戻る、別の組み立てで描く、ライブで後からフレームが来る。骨の行列を完全に一致で比べる)。
- **計測** (rcssmonitor、Release、作業マシン):
  - 22 体の姿勢: 1 フレームに 0.22〜0.49 ms (全員がキックで IK のとき 0.49 ms)。
  - 歩いた周期の表 (全試合のログ): 6,209 フレームで 5.9 ms、8,406 フレームで 7.8 ms。
  - 読み込み: マネキンのパックで 11.3〜11.9 ms。人の体で約 40 ms (うち頭皮の印付けが約 30 ms)。
  - GPU (内蔵 GPU、2480×1395 画素、影なし): 円柱 0.8〜1.0 ms、マネキン 22 体 1.5〜1.7 ms (7-4)、人の体 22 体 (男女混合) 2.3〜2.4 ms (7-5。頭皮の印を足した後は 2.7〜3.0 ms)。
- **rcssmonitor にも残っていること:** 足の IK で接地を固めること (斜めでは足が最大 9 cm 滑る)、横走り (1.36 m/s) より速い横の動き、キーパーのタックルをパンチングにすること。

### 2.3 素材の大きさ (2026-12-05 に測った)

Web 版のマネキンと同じ手順 (glTF-Transform 4.5 の `resample` と `meshopt`。量子化を含む) で圧縮して測った。道具は `.tmp/glb-size/` に入れ、プロジェクトの依存には加えていない。

| 素材 | rcssmonitor | 圧縮後 | 圧縮後の base64 |
|---|---|---|---|
| `Mannequin.glb` (今の Web 版) | 683,916 | 346,224 | 461,632 |
| `Actions.glb` | 120,460 | 65,916 | 87,888 |
| BVH 4 本 | 78,053 | (テキストのまま) | — |
| `BaseCharacterMale.glb` | 584,668 | 156,196 | 208,264 |
| `BaseCharacterFemale.glb` | 858,060 | 199,960 | 266,616 |

- 圧縮しても、頂点と三角形の数は変わらない。位置は 16 ビット、法線は 8 ビット、骨の重みは 8 ビットに量子化される。
- 単一 HTML の見込み (今は 1.48 MB。コードは 80 KB 前後増える見込み):

  | 範囲 | 見込み |
  |---|---|
  | マネキンだけ (動作のクリップ、BVH、コードを足す) | 約 1.7 MB |
  | 人の体も入れる (圧縮して入れる) | 約 2.2 MB |
  | 人の体を圧縮しないで入れる | 約 3.7 MB |

- 総合の計画 §6.3 の「素材 2.3 MB、単一 HTML 3.5 MB 前後」は、rcssmonitor のマネキン (圧縮なし) を数えたものだった。

## 3. 決定事項

### 3.1 ユーザの決定

| # | 決定 | 決めた日 |
|---|---|---|
| D1 | W29 (人型の動きの改善) を入れる。単独の計画書にし、総合の計画の最後に行う。この計画書で Phase に分け、人の体を入れるかなどの範囲を決める (総合の計画 U17、§6.3) | 2026-12-02 (総合の計画のレビュー) |
| D2 | キーパーの高低のキャッチ (キャッチしたボールの高さ 0.3〜1.5 m で、低い姿勢と高い姿勢を混ぜる) を、この計画で入れる。ボールの高さは、宙を飛ぶボールの `heightAtFrame()` を使う (宙を飛ぶボールの計画 D5) | 2026-12-03 (宙を飛ぶボールの計画の作成時) |
| D3 | 人の体を入れる。男女の体、選手ごとの髪型と肌と髪の色、ユニフォームの塗り分け、設定 `figure_bodies_3d`。最後の Phase にする。素材は圧縮して、分割ビルドと単一 HTML の両方に入れる。その Phase の初めに、実際の大きさと GPU での重さを測ってから進める。`player_model_3d` は rcssmonitor と同じく `simple`、`mannequin`、`human` にし、前の `figure` は `mannequin` として読む | 2026-12-05 (計画の作成時) |
| D4 | 同梱の 100STYLE の BVH 4 本は、rcssmonitor と同じく、実行時に読んでマネキンの骨格へ焼き直す。BVH の読み込みを rcssmonitor から移す。ファイルは rcssmonitor とバイトまで同じものを置く。前もって glb に焼く案は採らない | 2026-12-05 (計画の作成時) |
| D5 | W24: ライブの 3D の遅れを、1 サイクルから 2 サイクルにする (`LIVE_DELAY` = 2。rcssmonitor と同じ)。動作の瞬間を 1 サイクル早める Phase 2 で一緒に変える。遅らせないライブでは、3D が 2D より 2 サイクル遅れる。遅延ライブは変わらない | 2026-12-05 (計画の作成時) |
| D6 | 人型の大きさは rcssmonitor と同じにする。身長は 1.85 m × 選手ごとの身長の比 × 拡大倍率。拡大倍率の設定 `figure_scale_3d` (0.8〜1.5、既定 1.0) を足す。今の 1.2 倍の固定より小さくなるので、リリースノートに書く。選手視点の目の高さ、当たり判定、簡易な影、背番号の位置も、描いた大きさに合わせる | 2026-12-05 (計画の作成時) |
| D7 | Phase は 5 つにする。1: 土台と歩きと走り、2: 動作とライブの 2 サイクル遅れ、3: 後ろと横の歩きと走り、その場の向き変え、4: 動作のクリップ、5: 人の体と個性 | 2026-12-05 (計画の作成時) |
| D8 | 素材の出典は、次の 3 か所に出す。100STYLE (CC BY 4.0) は出典の表示が要り、単一 HTML は 1 つのファイルで配るので、アプリの中に出す。(1) 設定ダイアログの Model の下の行と、そのツールチップ (rcssmonitor と同じ)。(2) Help > About (Web 版だけ。人型を選ばない人にも見える)。(3) README と `models/README.md` | 2026-12-05 (計画の作成時) |
| D9 | rcssmonitor のコードを組んだ照らし合わせの道具を作る。rcssmonitor のクローンのソースを変えずに、`.tmp/` で Qt6 とリンクして組み、部品ごと (歩きと走りの解析、役割の姿勢、姿勢の組み立て、歩いた周期の表) に許容つきで比べる (S4)。道具はコミットしない。後の Phase でも使う | 2026-12-05 (Phase 1 の初め) |

### 3.2 設計上の判断 (Claude)

| # | 判断 | 理由 |
|---|---|---|
| S1 | 同梱の 2 つのパックが使うものだけを移す。`figure.json` は読まず、同梱のパックの中身 (クリップの名前、骨格、塗り方、髪型、出典) は TypeScript の定数で書く。ユーザのパックだけが使うものは移さない: `figure.json` とフォルダの探索、FBX、VRM、VRMA、テクスチャ、quaternius と xsens のほかの骨格の既成、A ポーズの補正、骨格を立てる・向ける補正、同梱にない動作のクリップ (キック、キャッチ、横っ飛び、向き変え) とその瞬間を求めること、`moment` の上書き | W9 (人型パック) は W29 の後で決める (総合の計画 U6)。役割の層は rcssmonitor と同じ作りにするので、W9 を入れるときに足せる |
| S2 | 姿勢の計算は `src/view/render3d/figures/` の、WebGL に依存しないモジュールに置く。算術は three.js の算術のクラス (`Vector3`、`Quaternion`、`Matrix4`) を使う。モジュールは rcssmonitor のファイルに合わせる: `humanoid.ts` (`humanoid`)、`gait-table.ts` (`gait_table`)、`figure-actions.ts` (`figure_actions`)、`figure-motion.ts` (`figures_3d` の計算)、`bvh.ts` (`bvh_model`)、`figure-looks.ts` (`figure_looks`)、`figure-uniform.ts` (`figure_uniform`) | three.js の算術のクラスは WebGL を使わず、Vitest で動く。rcssmonitor の Qt の算術型に当たる。ファイルを合わせると、rcssmonitor のテストと照らし合わせやすい |
| S3 | ログ全体から一度求める表 (歩いた周期の表) は、`GameStore` ごとに `WeakMap` に取っておき、フレームが増えた分だけ足す。rcssmonitor の、ライブで古いフレームを捨てたときの扱い (`M_dropped`) は移さない | 今の `pose.ts` の表と、宙を飛ぶボール (`ball-flight.ts`) と同じ取っておき方。Web 版の `GameStore` は追記だけで、フレームを捨てない |
| S4 | 計算は倍精度 (JavaScript の数) で行う。rcssmonitor の単精度 (float) にビットまではそろえず、テストは rcssmonitor の許容で比べる | 姿勢は連続した量で、丸めの差は目に見えない。宙を飛ぶボール (宙を飛ぶボールの計画 S15) は 1,500 の候補から選ぶので丸めをそろえたが、人型にはそのような選び方がない |
| S5 | クリップのキーの読み出しは、rcssmonitor の `GltfModel::sample()` と同じ補間にする (three.js の補間は使わない) | 姿勢を rcssmonitor と同じ値にするため。AnimationMixer をやめるので、three.js の再生の仕組みは使わない |
| S6 | 素材の持ち方: glb (`Actions.glb`、人の体) は、Web 版のマネキンと同じく glTF-Transform で圧縮 (`resample`、`meshopt`) し、手順と版を `models/README.md` に書く。glTF-Transform はプロジェクトの依存に加えない。BVH は rcssmonitor のファイルをそのまま置き、文字列として読み込む (Vite の `?raw`)。分割ビルドでは、どれも人型を選んだときに読む | 今のマネキンと同じ扱い。BVH は同じファイルなので、出典の「加工した」の説明 (切り出し、つなぎ、間引き) が rcssmonitor と同じになる (D4) |
| S7 | 選手ごとの見た目の種 (rcssmonitor の FNV-1a の 64 ビットと splitmix64) は、BigInt で計算する。rcssmonitor と同じ値になることを、単体テストで確かめる | 選手ごとに、チームの名前が変わったときに 1 回求めるだけで、速さは要らない。観客の柄 (総合の計画 S13) と違い、描くたびには求めない |
| S8 | `player_model_3d` の値を `mannequin` と `human` にするのは、人の体を入れる Phase 5 で行う。Phase 1〜4 は `simple` と `figure` のまま | 選べる人型が 2 つになるのは Phase 5 から |
| S9 | 人の体のユニフォームは、three.js の標準の材質に `onBeforeCompile` で式を差し込んで塗る。差し込む先の three.js の部品の名前がシェーダにあることを、単体テストで確かめる | 芝 (総合の計画 U27) と同じ作り。光と影は、ほかの立体と同じになる |
| S10 | 骨の行列は、姿勢から求めた各骨の局所の回転と位置を three.js の骨 (`Object3D`) に書き、three.js に行列を求めさせる (3.3 の案のうち、骨に書く案)。人型の置き場所 (傾きと拡大を含む) は、複製したモデルの根の行列に書く (2026-12-05、Phase 1 の初め) | Node.js (ブラウザと同じ V8) で 22 体 × 65 本の骨を測ると、1 フレームに、姿勢の計算だけで 0.06〜0.09 ms、骨に書いて three.js に求めさせると 0.22〜0.25 ms、求めた行列を直接書くと 0.13 ms だった。差は 1 フレーム (16.7 ms) に比べて小さい。rcssmonitor の `HumanoidRig::apply()` も局所の変換を書く作りで、そのまま対応する。頭の中心 (`headCenter()`) と点検用の状態 (`inspect()`) も今のまま読める。行列を直接書くと、three.js が骨の行列を書き直さないよう止める必要があり、壊れやすい |
| S11 | Phase 1 では、今の Web 版の動作 (`pose.ts` のキック、タックル、ファウル、キャッチ、指差し、首) を、新しい役割の層の上で、前と同じ回し方で重ねる (`actOver()`)。Phase 2 で rcssmonitor の動作に替える (2026-12-05、Phase 1) | rcssmonitor の 7-1 と 7-2 の人型は、歩きと走りだけで、首も動作も持っていなかった (動作は 7-3 の `d0b9580`)。Phase 1 の間に、今ある動きをなくさないため |
| S12 | 人型と円柱の大きさの計算 (`playerHeights()`、`shownHeightRatio()`) と定数 (`PERSON_HEIGHT`、`FIGURE_PICK_SCALE`、`FIGURE_SCALE_3D` など) は、three.js に依存しない `scene-math.ts` に置く。`figure_scale_3d` は、範囲の外の値を読まない (保存した値と URL。rcssmonitor の `Options` と同じ)。設定ダイアログの欄では、範囲に収める (2026-12-05、Phase 1) | 設定 (`settings.ts`) が three.js を読み込まないようにするため (総合の計画 S15 と同じ)。範囲の扱いは rcssmonitor に合わせる |
| S13 | キックで送ったボールの速さと向きは、フレームのボールの速度 (`vx`、`vy`) で読む。rcssmonitor は、速度のないログでは位置の差で読むが、その道筋は移さない (2026-12-05、Phase 2) | Web 版が読むログ (テキストの v4〜v6、JSON) とライブのプロトコルは、どれもボールの速度を持つ。rcssmonitor でも、これらのログでは速度の道筋を通る |
| S14 | 点検用の状態 (`inspect()`) の動作の数は、rcssmonitor の `View3DState` と同じく、その動作の姿勢が効いている (重みが 0 より大きい) 人型を数える。前の版の `pose.ts` と `figures.ts` の `actionRun()`、`curve()` は、`figure-actions.ts` と `figure-motion.ts` に替わったので消す (2026-12-05、Phase 2) | E2E テストが、rcssmonitor と同じ時刻で動作を確かめられる。使わなくなったものを残さない |
| S15 | BVH のテストは、rcssmonitor の `test_bvh_model` のうち、移した道筋のものだけを移す。`mannequin` (マネキンの歩きを mixamo などの名前、cm、回転の順、上の軸を変えて BVH に書いたもの) と `blender` (Blender が書き出した BVH) は移さない。`settled` (撮った部屋からの落ち着け) は、BVH を書く道具 (`test_bvh.h`) を移さず、同梱の 4 本で確かめる。Phase 4 の `inPlace` のうち、クリップをその場に留める部分は、Phase 3 で使うので先に移す (2026-12-05、Phase 3) | 移さないテストは、xsens と quaternius のほかの骨格の既成と、上の軸や向きの補正 (S1。W9) を確かめるもの。同梱の 4 本は y が上で、補正は何もしない (照らし合わせで、rcssmonitor と同じ姿勢になることを確かめた) |
| S16 | `Actions.glb` は、glTF-Transform 4.5.1 の `meshopt` だけで圧縮する。S6 の `resample` はしない (2026-12-05、Phase 4) | 両方を測った。`meshopt` だけでは 62,412 バイトで、圧縮前のクリップとの差は役割の回転で 7.3×10⁻⁵ rad、腰で 3.5×10⁻⁴ (腰の高さの単位)。`resample` も掛けると 65,916 バイトに増え、回転の差は 9.0×10⁻⁴ rad に増えた (キーの時刻がそろわなくなり、圧縮が効きにくくなる) |
| S17 | 人の体は、glTF-Transform 4.5.1 の `meshopt` で、骨の重みも量子化して (8 ビット) 圧縮する。重みを量子化しないで圧縮する案は採らない (2026-12-05、Phase 5 の初め。3.3) | 照らし合わせの道具で、rcssmonitor のファイルと塗り分けを比べた。圧縮した男性の体は、7,281 頂点のうち塗り分けが 2 頂点、頭皮の印が 3 頂点だけ違い、女性の体は同じだった。どれも境目の上の頂点で、見た目は変わらない。大きさは 585 kB → 156 kB、858 kB → 200 kB |
| S18 | 人の体の描き方: 選手ごとに、要るようになった体のモデルを写して持つ (今のマネキンと同じ。男女を切り替えた選手は両方を持つ)。髪型とひげは、メッシュの表示の切り替えで出し分ける (rcssmonitor は頂点シェーダで消す)。写しの骨格は、メッシュごとに分けず、1 体に 1 つにする (メッシュごとの骨格のずれは、そのメッシュの bind の行列に畳み込む) (2026-12-05、Phase 5 の初め。3.3) | 写しは three.js の `SkeletonUtils.clone()` でそのまま作れ、姿勢を骨に書く作り (S10) が変わらない。表示の切り替えなら、描かないメッシュの頂点を処理しない。glTF の体はメッシュ (体、眉、目、髪型) ごとに骨格を持ち、そのまま写すと 1 体に骨のテクスチャが 4〜5 枚でき、22 体で 90 枚を毎フレーム GPU に送っていた。1 つにまとめると 22 枚になる。まとめても頂点の位置は 1.8×10⁻⁷ m 以内で変わらない |
| S19 | 体の仕様 (どのファイルか、どの材質をどう塗るか、髪型、ひげ。rcssmonitor の `FigureBodySpec`) は、three.js と素材を読み込まない `figure-packs.ts` に置く。素材の読み込みは `gltf.ts` に置く (2026-12-05、Phase 5) | 単体テストの型検査 (Node.js の設定) は、Vite の `?url` の読み込みを扱えない。`gltf.ts` を読まずに、テストから体の仕様を使えるようにする |

### 3.3 Phase の初めに決めること

- **Phase 1:** (2026-12-05 に決めた。S10、D9、4.1.2)
  - **骨の行列の書き方:** 骨 (`Bone`) の回転と位置を書いて three.js に行列を求めさせるか、rcssmonitor と同じく自分で求めた行列を `Skeleton.boneMatrices` に直接書くか。ブラウザで 22 体の 1 フレームの CPU の時間を測って決める。→ 骨に書いて three.js に求めさせる (S10)。差は 1 フレームに 0.1 ms ほどだった。
  - **rcssmonitor との照らし合わせ:** 単体テストの場面と値に加えて、宙を飛ぶボールの計画のように、rcssmonitor のコードを組んだ道具で同じログの姿勢を比べるか。rcssmonitor の人型は Qt の算術型に依存するので、道具は Qt とリンクして組むことになる。→ 道具を作る (D9)。
- **Phase 5:** (2026-12-05 に決めた。S17、S18、4.5.2)
  - **大きさと重さ:** 圧縮した人の体を入れた単一 HTML の大きさと、GPU で動かしたブラウザで 22 体を描く重さ (`fps_3d` の GPU の時間) を測り、進めてよいかをユーザが確かめる (D3)。→ 単一 HTML は 2,141,581 バイト (ユニフォームを塗る前。見込みの約 2.2 MB のとおり)。ユーザが Chrome (GPU) で測ると、4K の画面の全画面に近い大きさで 45〜50 fps、1 フレームの GPU の時間は 10 ms 前後で、rcssmonitor と同じくらいだった。Smooth Edges をオフにすると 60 fps 出た。ユーザが確かめて、進めた。
  - **量子化:** 圧縮で骨の重みが 8 ビットになる。ユニフォームの塗り分け (重みの 0.5 の境) と頭皮の印が、rcssmonitor と同じに塗れるかを確かめる。違えば、重みを量子化しないで圧縮する。→ ほぼ同じに塗れたので、量子化したまま圧縮する (S17)。
  - **描き方:** 選手ごとにモデルを複製するか (今のマネキンと同じ)、体ごとにまとめるか。髪型の出し分けを、メッシュの表示の切り替えにするか、rcssmonitor と同じく頂点シェーダで消すか。→ 選手ごとに複製し、髪型はメッシュの表示の切り替えで出し分ける。写しの骨格は 1 体に 1 つにする (S18)。

## 4. 設計

### 4.1 Phase 1: 土台と歩きと走り

#### 4.1.1 設計

rcssmonitor の 7-1 と 7-2 に当たる。動作の姿勢は、今と同じもの (rcssmonitor の 7-1 の時点と同じ、`pose.ts` の値) を新しい層の上で作る。

- **人型の役割の層** (`humanoid.ts`。rcssmonitor の `humanoid`):
  - 骨を、名前ではなく役割 (VRM の Humanoid の名前: hips、spine、chest、neck、head、upperArm、upperLeg など) で扱う。骨格の既成は quaternius だけ (Phase 3 で xsens を足す)。
  - `HumanoidRig`: 役割の骨と静止の向き。役割の骨をモデルの中で回す (`turnInModel()`)。
  - `HumanoidPose`: 役割ごとの回転と、腰の移動。混ぜる (`mix()`) ときは、回転は短い回り方向、腰の移動は線形。
  - 回転は静止からの回転で表す (骨の向き G と静止の向き R から D = G·R⁻¹、親の役割の D で割って N = D(親)⁻¹·D)。腰の移動は腰の高さを単位にする。役割のない骨 (指) は、静止から回った分だけ回す。
- **クリップを自前で読む:** マネキンの 4 つのクリップ (Idle_Loop、Walk_Loop、Jog_Fwd_Loop、Sprint_Loop) のキーを、rcssmonitor と同じ補間で読む (S5)。AnimationMixer と、骨を回して戻す仕組み (`Overlay`) をやめる。モデルは今のとおり選手ごとに複製し、骨の行列を姿勢から作る (書き方は 3.3)。
- **歩きと走りの解析** (rcssmonitor の `Figures3D::analyzeGait()`):
  - クリップの 1 周期を 240 回読む。足首とつま先の低いほうが、最も低い所から、最も高く上がった分の 15% 以内にある最も長い区間を「足が低い」とする。その中で、後ろへ動く速さの中央値の半分以上で動く最も長い部分を「足が地面にある」とする。
  - 左足が着く時刻を周期の 0 とする。地面にあるあいだに足が後ろへ動く速さ (両足の中央値の平均) を、そのクリップの速さとする。身長 1.85 m に直す。
  - 足の上がりがモデルの高さの 1% 未満のクリップは、歩きと読まない。
  - rcssmonitor のマネキンの結果は、歩き 0.96 m/s、ジョグ 5.67 m/s、全力疾走 8.61 m/s。今の Web 版の値 (1.4、3.6、6.5 m/s) を置き換える。
- **歩いた周期の表** (`gait-table.ts`。rcssmonitor の `GaitTable`): 今の `pose.ts` の表を置き換える。
  - 選手ごとに、フレームまでに歩いた周期 (移動 / その速さの歩幅) をログから一度だけ求める (S3)。体の向きから 90° を超える向きへの移動は、周期を戻す (Phase 3 で、進む向きの混ぜ方に替わる)。
  - 1 サイクルに 2 m を超える移動と、試合にいない選手は数えない。最初の周期は、選手ごとに 0.29 周期ずつずらす。
  - 速度は、移動ごとの速度をその移動の真ん中の時刻に置いて、線でつなぐ。加速度は、前後 2 サイクルの速度の差。
- **混ぜ方** (rcssmonitor の `mixAt()`):
  - どのクリップも、同じ位相 (左足の接地を 0) で読む。位相は、歩いた周期 × 1.85 / 身長。
  - 歩きの速さの 0.8 倍までは待機と歩きを混ぜ、その上は隣り合う 2 つのクリップを速さで線形に混ぜる。全力疾走より速いときは、全力疾走の歩幅のまま足の運びを速める。
  - 待機のクリップは、試合の時刻に選手ごとに 0.53 秒ずつずらして読む (今と同じ)。
- **横への移動** (横のクリップがないときの作り。Phase 3 で替わる): 進む向きへ腰をひねる (40° × sin 2δ。δ は体の向きと進む向きの差)。胸は体の向きのままにする (背骨と胸で半分ずつ戻す)。歩きより遅いときは小さくする。
- **傾き:** 加速度の向きへ、足元を中心に 10° × tanh(加速度 / 15 m/s²) 傾ける。加速で前、減速で後ろ、曲がるときは内側に傾く。
- **大きさ** (D6):
  - 身長 = 1.85 m × 身長の比 × `figure_scale_3d`。身長の比は今の `heightRatio()`。
  - 円柱の胴の高さにも身長の比を掛ける (拡大倍率は掛けない。rcssmonitor と同じ)。
  - 選手視点で背番号が確かでない選手は、背番号の不透明度 c で、身長の比を 1 + (比 − 1) × c にする (人型も円柱も。rcssmonitor の 7-5)。
  - 当たり判定の円柱の半径は、player_size × 1.2 × 身長 / 1.85 m。円柱と頭の高さは描いた高さ。
  - 背番号は頭の上端から 0.53 m 上。簡易な影は描いた頭の上端の高さと、描いた体の幅で決める。選手視点の目の高さの拡大倍率 (総合の計画 U21 の 1.2) は、設定の値にする。
- **設定:**
  - `figure_scale_3d` (0.8〜1.5、既定 1.0)。URL の引数でも指定できる。
  - Players & Ball タブの Players に Figure Scale を置く (rcssmonitor と同じ位置と文言、0.05 刻み)。Model が Simple のときは薄くする。タブの Default で戻る。
  - Model のツールチップから「1.2 times life size」を除く。
- **出典** (D8): Model の下に Credits の行 (ツールチップに全文)、Help > About に素材の出典を足す。Phase 1 ではマネキン (UAL1、CC0) だけ。Phase 3〜5 で素材を足すたびに足す。
- **文書:** `docs/parity.md` (人型の作り、大きさ、出典)、README (人型と Figure Scale)。

#### 4.1.2 実装 (2026-12-05)

- **Phase の初めに決めたこと (3.3):** 骨の行列は、骨に局所の変換を書いて three.js に求めさせる (S10)。rcssmonitor のコードを組んだ照らし合わせの道具を作る (D9)。
- **計画から決めたこと:** 今の Web 版の動作を、新しい層の上で前と同じ回し方で重ねる (S11)。大きさの計算を `scene-math.ts` に置き、`figure_scale_3d` の範囲の外の値は読まない (S12)。
- **入れたもの** (`src/view/render3d/figures/`):
  - `skeleton.ts` (新規): rcssmonitor の `GltfModel` のうち、骨格とクリップの部分。GLTFLoader が読んだモデルから、ノード (骨とその上のノード)、親、静止の変換、クリップのキーを読む (`modelOf()`)。最も低い点と高い点は、骨つきのメッシュの頂点を静止の姿勢で求める。キーの読み出し (`sampleChannel()`、`sampleClip()`) は rcssmonitor と同じ補間 (回転は短い回り方向の正規化した線形の混ぜ方、STEP は保つ、端の外は端のキー) にした (S5)。`globals()`。
  - `humanoid.ts` (新規): 役割の層。22 の役割と親の役割、quaternius の骨の名前、`HumanoidPose` (`mix()`)、`HumanoidRig` (`poseOf()`、`apply()`、`turnInModel()`、`turnedInModel()`、`setTurnedInModel()`、`hipHeight`)。A ポーズの補正と、quaternius のほかの骨格の既成は移していない (S1)。
  - `gait-table.ts` (新規): 歩いた周期の表 (`GaitTable`、`strideAt()`、`gaitTableOf()`)。前向きのクリップだけのとき (rcssmonitor の classic の道筋) の周期、速度、加速度。`GameStore` ごとに `WeakMap` に取っておき、歩幅かステップが変われば作り直す (S3)。今の `pose.ts` の表 (`gaitTable()`、`gaitAt()`) を置き換えた。
  - `figure-motion.ts` (新規): `analyzeGait()`、`mixAt()`、`motionOf()`、`twistOf()`、`gaitPose()`、`localPose()`、`modelMatrix()`、Web 版の動作を重ねる `actOver()`。定数は rcssmonitor と同じ (`GAIT_SAMPLES` 240、`FOOT_DOWN` 0.15、`FOOT_LIFT` 0.01、`FOOT_BACK` 0.5、`MOVING_FULL` 0.8、`TWIST_MAX` 40、`TILT_MAX` 10、`TILT_ACCELERATION` 15、`IDLE_OFFSET` 0.53)。
  - `credits.ts` (新規): 素材の出典 (rcssmonitor の `figure.json` の `credits` と同じ文) と、その 1 行と全文 (`creditLine()`、`creditText()`)。three.js に依存しない。
  - `gltf.ts`: AnimationMixer と、骨を回して戻す仕組みをやめた。選手ごとに複製したモデルの各ノードに `localPose()` の変換を書き、根の行列に `modelMatrix()` を書く (S10)。人型の大きさは、入力の身長 (`FigureInput.height`) で決める。
  - `pose.ts`: 歩いた距離の表を除いた。動作の姿勢 (`poseOf()`) は Phase 2 まで使う。歩きの振りの位相は、新しい表の周期 × 2π にした。
  - `figures.ts`: `FigureInput` に身長を足した。
- **大きさ** (`scene-math.ts`、`render3d.ts`): `playerHeights()` と `shownHeightRatio()` で、円柱と人型の胴、頭、頭の上端、当たり判定の半径、簡易な影の幅を決める。背番号は頭の上端から 0.53 m 上、背番号が縮む先は頭の上端。円柱の向きの印も胴と頭の高さに置く。選手視点の目の高さには、人型のとき `figure_scale_3d` を掛ける (`setFigureScale()`)。
- **設定と画面:**
  - `src/options/settings.ts`: `figure_scale_3d` (既定 1、0.8〜1.5)。Players & Ball タブの項目に入れ、タブの Default で戻る。
  - `src/ui/dialogs/config-dialog.ts`: Players に、Model の下の出典の行 (`Credits: Quaternius (CC0 1.0)`、全文はツールチップ。人型のときだけ出す) と Figure Scale (0.05 刻み。Simple のときは薄くする)。Model のツールチップから「1.2 times life size」を除いた。Default のツールチップに `Figure Scale 1` を足した。文言は rcssmonitor と同じ。
  - `src/ui/dialogs/help-dialogs.ts`: About に、人型の素材の出典と URL のリンク。
  - `index.html`: 出典の行の見た目 (はみ出す所は「…」。rcssmonitor の省略する行)。
- **rcssmonitor との照らし合わせ** (D9): 道具を `.tmp/fig-ref/` に作った (コミットしない)。rcssmonitor のクローン (develop `d68ce41`) のソースを変えずに、`.tmp/` のビルドの場所で Qt6 とリンクして組み、同梱のマネキンのパックから前向きのクリップだけを残して (rcssmonitor のテストの `forwardOnly()`) 書き出した。TypeScript の側は Vitest で読んで比べた。
  - 歩きと走りの解析: 歩き 0.962 m/s、ジョグ 5.671 m/s、全力疾走 8.614 m/s、接地は 0.0056、0.0039、0.0333 秒。差は最大 1.6×10⁻⁵。腰の高さ 0.91619 m。
  - クリップの姿勢 (4 つのクリップを 0.05 秒ごと): 役割の回転の差は最大 1.1×10⁻⁶ rad、腰の差は 2.8×10⁻⁷ (腰の高さの単位)。
  - 姿勢の組み立て (速さ 8 通り × 向き 6 × 周期 4 × 身長 2 × 時刻 2 × 加速度 2 = 1,536 通り): ノードの回転の差は最大 5.7×10⁻⁶ rad、位置の差は 6.5×10⁻⁷ m、配置の行列の差は 4.6×10⁻⁷。
  - 歩いた周期の表 (全長の試合ログ 2 本の全フレーム、全選手、割合 0 と 0.5): 周期の差は最大 0.0014 と 0.0018 周期 (試合の終わりで 132 と 432 周期)、速度の差は最大 0.00103 m/s、加速度の差は 0.0051 m/s²。速度の差が 10⁻⁴ を超えたのは 0.7% で、どれも 1 サイクルの移動がちょうど 0.0001 m (歩いたと数える下限) の所だった。ログの位置は小数第 4 位までなので、この境の移動はよくあり、単精度の rcssmonitor は丸めによって数えたり数えなかったりする (S4)。
- **テスト:**
  - 単体テスト: `humanoid.test.ts` (6 件)、`gait-table.test.ts` (6 件)、`figure-motion.test.ts` (9 件)、`figure-sizes.test.ts` (3 件) を足した。どれも rcssmonitor のテストの場面と値 (§6)。`settings.test.ts` に `figure_scale_3d` (1 件と、タブの Default の場面) を足した。`figures.test.ts` の歩いた距離のテストは、新しい表のテストに移し、曲線の確かめだけを残した。マネキンを読む補助を `figure-assets.ts` に置いた。
  - 確かめる箇所を一時的に壊すと失敗することを確かめた (4 通り: 後ろ向きで周期を戻すこと、腰のひねりの向き、接地の時刻、傾きの横の向き)。
  - E2E テスト: Figure Scale と出典の行 (`settings.spec.ts`)、About の出典を足した。人型のテストの背番号の高さを、選手タイプの身長の比から求めるようにし (実物大になったため)、頭を狙う高さを頭の中心にした。注視点の線のテストは、URL で `figure_scale_3d=1.2` を指定して前と同じ大きさで確かめる (URL の引数の確かめも兼ねる)。
- **計測:** Node.js で、22 体の姿勢の組み立て (骨に書く前まで) は 1 フレームに 0.77 ms (rcssmonitor は C++ で 0.22〜0.34 ms)。単一 HTML は 1,477,160 バイト (20.0.0-beta.7 の 1,476,981 バイトとほぼ同じ)。
- **確かめたこと:** lint、format:check、型検査、単体テスト 48 ファイル 578 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。

### 4.2 Phase 2: 動作とライブの 2 サイクル遅れ

#### 4.2.1 設計

rcssmonitor の 7-3 と、ライブの 2 サイクル遅れに当たる。

- **動作の読み取り** (`figure-actions.ts`。rcssmonitor の `FigureActionLog`): 今の `actionRun()` を置き換える。
  - 描くフレームのまわり (2 フレーム先から 16 フレーム前まで。1 つの続きは 50 フレームまで) のビットから、キック、タックル、ファウルを受けた (FOUL_CHARGED)、キャッチを読む。
  - 動作の瞬間は、ビットの最初のフレームの 1 つ前 (rcssserver は、コマンドを実行してからボールを動かすため)。続けて立ったキックのビットは 1 つのキックにし、ボールが最も速くなったキックを瞬間にする。
  - キックの種類: キックの後のボールの速さが 1.0 m/サイクル未満なら軽く触る。2.0 以上で、相手のゴールまで 45 m 以内、ポストの 2 m 外までに向かうならシュート。ほかはパス。蹴る足は、キックの前にボールがあった側。
  - まわりの動作のうち、始まっている最も新しいものを、終わっていなければ使う。
  - 時間 (瞬間からのサイクル数):

    | 動作 | 前 | 後 |
    |---|---|---|
    | キック (触る、パス、シュート) | 0.6、0.9、1.0 | 0.8、1.3、1.5 |
    | タックル | 0.6 | ビットの最後から 2.5 |
    | ファウルを受けた | 瞬間の 1.0 後から 0.8 で倒れる | ビットの最後から 2.8 |
    | キャッチ | 1.0 | `catch_ban_cycle` の後 2.0 |

  - 重みは、この中でなめらかに上がって下がる。触るキックは走りを少し残す (重み 0.8)。
- **姿勢** (rcssmonitor の `act()`、`catchPose()`):
  - 脚はモデルの向き (地面に対する向き)、腕は胸の向きで決める。体の動作は 1 つずつ (ファウル、タックル、キックの順)。腕はキャッチ、指差しの順。
  - キック: 蹴る脚を後ろへ振り上げて膝を曲げ、瞬間にボールを通って前へ振り抜く。シュート、パス、触るの順に大きい。パスは足の内側を向ける (脚を外へ 30°)。反対の腕を横に出す (触るときは出さない)。
  - タックル、ファウルを受けた: rcssmonitor の手続きの姿勢 (タックルは腰を落として右脚を前に、ファウルは腰を地面近くまで落として手を後ろの地面につく)。
  - キャッチ (D2): ボールの高さ h から、高さの割合 high = clamp((h − 0.3) / 1.2)、low = 1 − high。腰を前へ 40° × low、腰の高さの 0.35 × low だけ落とし、上体を 45 × low + 5 × high 前へ傾け、腕を 85° + 65° × high 上げる。体をボールの向きへ 50° まで回す。ボールが横に 0.5 m より離れていれば、その側へ足元を中心に傾く (2 m で最大 35°)。
  - キャッチのボールの高さ: 宙を飛ぶボールを使っているときは `heightAtFrame()`、そうでなければフレームのボールの高さ (`ball.z`)。今のサーバのログには高さがないので、宙を飛ぶボールを使わなければ、いつも低い姿勢になる (rcssmonitor と同じ。今の Web 版はいつも両手を上げる)。
  - 首: 首の角度を、胸 20%、首 40%、頭 40% に分けて回す。
  - 指差し: 指す側の腕で指す。60° より横や後ろを指すときは、胸を残りの半分 (最大 60°) そちらへ回し、首で戻して頭の向きを保つ。肘を少し曲げ、近くを指すときは下へ向ける (肩の高さ 1.4 m から指す点へ、30° より下げない)。
- **キックの足の IK:** 瞬間の 0.4 サイクル前から 0.3 サイクル後まで、蹴る脚を 2 つの骨の IK で動かし、つま先を瞬間のボールの後ろの面 (描いたボールの半径、ボールの中心の高さ) に寄せる。膝は前へ曲げ、足の向きは保つ。タックルとファウルのあいだは寄せない。
- **ライブの 2 サイクル遅れ** (D5):
  - `LIVE_DELAY` を 2 にする。フレームがまだ 2 つか 3 つのときは、ある分だけ遅れる (今の `liveTime()` の扱い)。
  - 遅延ライブ (`max(LIVE_DELAY, 遅れのフレーム数)`)、待ち (`waitingLive()`)、2D の描くフレームは変わらない。
  - `docs/parity.md` のライブの 3D の行を直す。
- **文書:** `docs/parity.md` (動作、キャッチ、ライブの遅れ)、README。

#### 4.2.2 実装 (2026-12-05)

- **Phase の初めに決めること (3.3):** なかった。
- **計画から決めたこと:** ボールの速度でキックを読む (S13)。動作の数は姿勢の重みで数え、前の版の動作のコードを消す (S14)。
- **入れたもの** (`src/view/render3d/figures/`):
  - `figure-actions.ts` (新規): rcssmonitor の `FigureActionLog`。`readActions()` が、描くフレームのまわりのビットから、キック (`FigureKick`)、タックルとファウルを受けた (`FigureRun`)、キャッチ (`FigureCatch`) を読み、補間した選手から首と指差しを読む。定数は rcssmonitor と同じ (`KICK_LEAD`、`KICK_TAIL`、`PASS_SPEED`、`SHOT_SPEED`、`SHOT_RANGE`、`SHOT_MARGIN`、`TACKLE_LEAD`、`TACKLE_TAIL`、`FOULED_START`、`FOULED_FALL`、`FOULED_TAIL`、`CATCH_LEAD`、`CATCH_TAIL`、`LOOK_AHEAD`、`LOOK_BACK`、`MAX_RUN`)。キャッチの高さは、宙を飛ぶボールが飛んでいれば `heightAtFrame()`、そうでなければフレームのボールの高さ。
  - `figure-motion.ts`: rcssmonitor の `act()`、`catchPose()`、`setLeg()`、`setArm()`、`weightsOf()`、`curve()`、`rollOf()`、`reachOf()`、`kickTarget()`、`reach()` を移した (動作のクリップの道筋を除く。Phase 4)。脚と腕の、静止からぶら下がった向きへの回転 (`legDown`、`armDown`) を、モーションのモデルに持たせた。`localPose()` は、歩きと走りの姿勢に、首と動作、キックの足の IK を重ねる。`modelMatrix()` に、キャッチで横のボールへ傾くこと (`rollOf()`) を足し、前の版の腰を落とす引数をやめた (腰は姿勢で落とす)。Phase 1 の `actOver()` を消した。
  - `gltf.ts`: 人型ごとに `readActions()` で動作を読み、`localPose()` に渡す。動作の数は重みで数える (S14)。
  - `figures.ts`: `FigureTime` に、ゴールの幅、描いたボールの半径、宙を飛ぶボールを足した。`actionRun()`、`actionFrame()`、`curve()` を消した。`pose.ts` を消した (S14)。
  - `render3d.ts`: 人型に、ゴールの幅、ボールの半径 (`ball_size_3d`)、飛んでいるときの宙を飛ぶボールを渡す。
- **ライブの 2 サイクル遅れ** (D5): `src/playback/live-delay.ts` の `LIVE_DELAY` を 2 にした。遅延ライブ、待ち、2D の描くフレームは変わらない。
- **rcssmonitor との照らし合わせ** (D9。道具に `actions` と `acting` を足した):
  - 全長の試合ログ 2 本の、全フレーム、全選手、割合 0 と 0.5 の動作の読み取り: 動作のあるもの 3,238 件と 4,808 件が、どれも同じ所に出た (片方にしかないものは 0 件)。値の差は最大 0.00014° (キャッチの向き。単精度の差)。
  - 動作の姿勢の組み立て (速さ 3 通り × 首、キックの種類と足と位相と向き、タックル、ファウル、キャッチの高さと横と位相、指差しの向きと距離と首。579 通り): 回転の差は最大 5.6×10⁻⁵ rad (キックの IK の脛)、位置の差は 2.1×10⁻⁷ m、配置の行列の差は 4.6×10⁻⁷。
  - Phase 1 の照らし合わせも、そのまま通った。
- **テスト:**
  - 単体テスト: `figure-actions.test.ts` (6 件。rcssmonitor の `kickMoment`、`kickRuns`、`kickKind`、`runs`、`caught`、`drawn` に、宙を飛ぶボールの高さを足した)。`figure-motion.test.ts` に 7 件 (`curve`、`weights`、`neck`、`kick`、`downs`、`arms`、`footToBall`)。`figures.test.ts` (前の版の動作のテスト) を消した。`live-clock.test.ts` と `live-delay.test.ts` を 2 サイクル遅れに直した (rcssmonitor の `test_interpolate` の、10 フレームで 7 から 8 へ、2 フレームと 3 フレームで 0 から 1 へ)。
  - 確かめる箇所を一時的に壊すと失敗することを確かめた (3 通り: キックの瞬間をビットの 1 つ前にすること、首の胸の割合、IK の膝の向き)。
  - E2E テスト: 人型のテストのファウルを、rcssmonitor の時刻にした (ファウルのフレームでは、タックルはしているが、ファウルを受けた選手はまだ立っていて、次のフレームで座り込む)。ライブの 3D のテストを 2 サイクル遅れにした (名前も「two cycles behind」に)。変えたテストと遅延ライブのテストを 3 回ずつ動かして、どれも通った。
- **計測:** Node.js で、22 体の姿勢の組み立ては 1 フレームに、歩くだけで 0.75 ms、全員がキックの IK をしているとき 1.1 ms (rcssmonitor は C++ で 0.49 ms)。
- **確かめたこと:** lint、format:check、型検査、単体テスト 48 ファイル 586 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。

### 4.3 Phase 3: 後ろと横の歩きと走り、その場の向き変え

#### 4.3.1 設計

rcssmonitor の 9-4a (同梱の BVH に要る分だけ)、9-4b、9-5b に当たる。

- **BVH の読み込み** (`bvh.ts`。rcssmonitor の `BvhModel`。D4):
  - ROOT と JOINT が骨、End Site は `<関節>_End` の骨。静止は OFFSET の所で回さない。動きは 1 つのクリップ。
  - 回転のチャンネルは書いた順に合成する (`Zrotation Xrotation Yrotation` は R = Rz Rx Ry)。位置のチャンネルは、OFFSET の代わりに親の中の位置にする。長さは腰の高さを単位にする。動きの途中で切れたファイルは、そろった分を読む。
  - 骨の名前の既成 `xsens` (100STYLE): spine は Chest、chest は Chest2、upperChest は Chest4、肩は Collar、上腕は Shoulder、ももは Hip。quaternius で読めなければ xsens として読む。
  - 撮った部屋からの落ち着け (`settleCapture()`): 静止を原点の上の地面に立たせ、クリップを、原点の上から始まり、全体で +z を向き、地面まで下りるよう動かして回す。
  - マネキンの骨格へ、人型の役割の層を通して 30 fps で焼き直す (`retargetClip()`)。
- **鏡** (`mirrorClip()`、`HumanoidPose.mirrored()`): 役割の左右を入れ替え、回転の軸を x = 0 の面で映し、腰の移動の x を逆にする。役割のない骨はそのまま。
- **向きごとのクリップ:** 後ろ歩き (`WalkBack.bvh`)、後ろ走り (`JogBack.bvh`)、右歩き (`WalkRight.bvh`)、左走り (`JogLeft.bvh`)。左歩きと右走りは、反対側を鏡に映す。後ろは、後ろのクリップより速いところで、前向きのクリップを逆に流したものを混ぜる (逆に流したクリップは、左足が地面を離れる時刻を周期の 0 にする)。
- **進む向きの混ぜ方** (`GaitWays`):
  - 進む向きの両側の 2 つの向き (前と右、右と後ろなど) を、それぞれの向きの中で速さで混ぜる。2 つの向きは、足が地面で進む向きへ動くよう、歩幅の重み w_b = s_a sin θ / (s_a sin θ + s_b cos θ) で混ぜる。そのときの歩幅 s_a s_b / (s_a sin θ + s_b cos θ) で、歩いた周期を進める (歩いた周期の表も同じ歩幅)。
  - 前と後ろから 30° (`TWIST_FULL`) までは、そちらへ腰をひねって前 (後ろ) のクリップのままにする。その先から真横までで、ひねりを 0 へ、クリップの向きを横へ移す。
  - 周期はどの向きでも進む (後ろへ戻さない)。Phase 1 の横の腰のひねり (40° × sin 2δ) と、90° を超えると戻す周期は、これに替わる。
- **その場の向き変え** (rcssmonitor の 9-5b):
  - 脚の向き (歩いた周期の表): 体の向きを、直前の 3 サイクル (`TURN_LAG`) で平均したもの。体の向きはフレームのあいだを短い回り方向で一直線に結び、その和で平均を求める。前のフレームだけから求めるので、ライブでも同じ。
  - 体の向きとの差 (遅れ)、回る速さ (前後 0.25 サイクルの差)、足踏みの歩数の累計 (脚が 90° 回るごとに 1 歩、1 サイクルに 0.75 歩まで) を持つ。2 m を超える移動と、試合にいない選手のあとは、脚は体の向きから始め直す。
  - 姿勢: 止まっている分 (歩きの混ぜ方の残り) だけ、腰を遅れの分 (45° まで) 脚の向きへひねり戻し、背骨と胸で半分ずつ戻して胸は体の向きにする。止まっていれば、脚の回る速さ (180°/s で全部) で足踏みを混ぜる。足踏みは、歩きのクリップを半分の重みで、2 歩で 1 周期として流す (同梱に向き変えのクリップはない)。
- **出典** (D8): 100STYLE (Ian Mason、CC BY 4.0。Neutral から 1 周期ずつ切り出し、つなぎ、約 30 fps に間引いたこと、反対側は鏡に映すこと)。rcssmonitor の `figure.json` と同じ文。`models/README.md` には、rcssmonitor の `cut_100style.py` と元のデータ (https://zenodo.org/records/8127870) を書く。
- **文書:** `docs/parity.md`、README、`models/README.md`。

#### 4.3.2 実装 (2026-12-05)

- **Phase の初めに決めること (3.3):** なかった。
- **計画から決めたこと:** BVH のテストのうち、移さないものと、同梱の 4 本で確かめるもの。Phase 4 の `inPlace` の一部を先に移す (S15)。
- **入れたもの** (`src/view/render3d/figures/`):
  - `bvh.ts` (新規): rcssmonitor の `BvhModel`。`readBvh()` が BVH を骨格と 1 つのクリップに読む (クリップの名前はファイルの名前から拡張子を除いたもの)。読めない理由は rcssmonitor と同じ文で投げる。`isBvh()`。
  - `skeleton.ts`: モデルに、撮った動きであること (`capture`) を足した。
  - `humanoid.ts`: 骨格の既成 `xsensBoneNames()`、鏡に映した姿勢 (`HumanoidPose.mirrored()`)、骨の名前の接頭辞を除くこと (`boneKey()`)、クリップの腰の移動 (`clipDrift()`)、クリップの焼き直し (`retargetClip()`。腰の移動をその場に留める `ClipPlace.InPlace` と、留めない `AsItIs`。始めに留める `Pinned` も入れたが、使うのは Phase 4)、鏡に映したクリップ (`mirrorClip()`)、撮った部屋からの落ち着け (`settleCapture()`)。どれも rcssmonitor と同じ作り。
  - `gait-table.ts`: 向き (`Way`) と、向きごとの歩幅 (`GaitWays`。`mixAt()`、`twistAt()`、`clipWay()`、`BACK_BAND`、`TWIST_FULL`)。歩いた周期の表は、向きごとの歩幅を受け取り、混ぜた向きの歩幅で周期を進める (前向きだけなら前のとおり)。脚の向き (体の向きの直前 `TURN_LAG` = 3 サイクルの平均)、遅れ、回る速さ (前後 `TURN_SPAN` = 0.25 サイクル)、足踏みの歩数 (`TURN_STEP_ANGLE` = 90° で 1 歩、1 サイクルに `TURN_STEPS_MAX` = 0.75 歩まで) を足した。2 m を超える移動と試合にいない選手のあとは、脚を体の向きから始め直す。`gaitTableOf()` は、向きごとの歩幅が変わると表を作り直す。
  - `figure-motion.ts`: 後ろと横のクリップを、BVH のファイル (`ClipFile`) で受け取る。`motionOf()` は、BVH を読み、xsens の骨格として落ち着け、マネキンの骨格へ 30 fps でその場に留めて焼き直す。片側しかない横のクリップは、反対側を鏡に映す。マネキン自身のクリップは、腰が腰の高さの 5% を超えて動けばその場に留める。向きごとに速さの順に並べ、後ろには、後ろのクリップより速い前向きのクリップを逆に流したもの (`GaitClip.reverse`) を足す。逆に流したクリップは、左足が地面を離れる時刻を周期の 0 にする (`timeAt()`)。`gaitOf()` (2 つの向きのクリップとその混ぜ方、止まっている分)、`wayClips()`、`twistOf()` (横のクリップがあれば `GaitWays.twistAt()`)、その場の向き変え (`turnStepOf()`、`TURN_TWIST_MAX` = 45°、`TURN_RATE_FULL` = 180°/s、`TURN_STEP` = 0.5) を足した。`gaitPose()` は、2 つの向きのクリップをそれぞれ速さで混ぜてから、向きの重みで混ぜ、腰をひねり、足踏みを混ぜ、腰を脚の向きへ戻す。
  - `gltf.ts`: 同梱の BVH 4 本を、Vite の `?raw` で文字列として読み込み、マネキンのクリップに渡す (S6)。
  - `credits.ts`: 100STYLE の出典を足した。Model の下の行は「Credits: Quaternius (CC0 1.0); Ian Mason (CC BY 4.0)」、About は 2 つの出典とリンク。Model の Figure のツールチップに、どの向きにも歩き、その場で足踏みすることを書いた。
  - `models/`: `WalkBack.bvh`、`JogBack.bvh`、`WalkRight.bvh`、`JogLeft.bvh` (rcssmonitor のファイルとバイトまで同じ)。`README.md` に出典と、rcssmonitor の `cut_100style.py` と元のデータを書いた。
- **rcssmonitor との照らし合わせ** (D9。道具に、後ろと横のクリップを持つマネキンで比べる `wclips`、`wposes`、`wmix`、`wlocal`、`wtable` を足した):
  - 向きごとのクリップの解析 (名前、逆に流すか、左足の接地、地面にある時間、長さ、速さ) と歩幅: 名前と順は同じ。値の差は最大 2.5×10⁻⁵ (左ジョグの速さ。単精度の差)。
  - BVH を焼き直したクリップと鏡に映したクリップの姿勢 (0.02 秒ごと、314 通り): 役割の回転の差は最大 2.1×10⁻⁶ rad、腰の差は 3.7×10⁻⁷ (腰の高さの単位)。
  - 向きの混ぜ方 (速さ 8 通り × 進む向き 73 通り): 選ぶ 2 つの向きはどれも同じ。重みの差は最大 7.2×10⁻⁶、歩幅の差は 3.1×10⁻⁵、腰のひねりとクリップの向きの差は 3.7×10⁻⁷ rad。
  - 姿勢の組み立て (動く 1,200 通り: 速さ 10 × 進む向き 15 × 周期 4 × 身長 2。向き変え 240 通り: 速さ 4 × 歩数 5 × 遅れ 3 × 回る速さ 4): 回転の差は最大 4.4×10⁻⁵ rad、位置の差は 3.2×10⁻⁶ m、配置の行列の差は 4.8×10⁻⁷。
  - 全長の試合ログ 2 本の歩いた周期の表 (全フレーム、全選手、割合 0 と 0.5): 周期の差は最大 0.0076 と 0.0093 周期 (試合の終わりで 452 と 600 周期)。速度、加速度は Phase 1 と同じ。足踏みの歩数の差は 3.3×10⁻⁶ 歩、遅れの差は 1.5×10⁻⁵°、回る速さの差は 2.1×10⁻⁴ °/s。周期の差が Phase 1 (0.002 周期未満) より大きいのは、ちょうど 0.0001 m の移動を歩いたと数えるかどうかが単精度と倍精度で分かれる所 (S4) で、横の歩幅 (0.48 m) が前の歩幅 (1.28 m) より小さく、1 回の差が大きくなるため。rcssmonitor の歩幅をそのまま使っても 0.0074 と 0.0088 周期で、クリップの解析の差ではない。位相で 3° ほどで、目には見えない。
  - Phase 1 と 2 の照らし合わせ (前向きのクリップだけ) も、同じ値のまま通った。
- **テスト:**
  - 単体テスト: `bvh.test.ts` (新規、7 件。rcssmonitor の `isBvh`、`small`、`shortMotion`、`broken`、`loaded` (ファイルの名前からクリップの名前)、`bundled`、同梱の 4 本での `settled`)。`humanoid.test.ts` に 4 件 (`retargetClips` を同梱の BVH の骨格で、`inPlace` のうちその場に留める部分、`mirrored`、`mirrorClip`)。`gait-table.test.ts` に 4 件 (`waysMixed`、`twist`、`waysWalked`、`legs`。ライブで古いフレームを捨てる部分は S3 で移さない)。`figure-motion.test.ts` に 6 件 (`ways`、`reversed`、`feetStayWays`、`feetStayWaysOnTheLog`、`waysMixed`、`turning`。Phase 1 と 2 のテストは、前向きのクリップだけのモーションのまま)。全長の試合ログがあるときだけ動く `figure-full-logs.test.ts` (新規、ログごとに 1 件。歩いた周期の表を作る時間、22 体の姿勢の時間、足踏みの歩数が 1 サイクルに 0.75 歩を超えず戻らないこと)。
  - 確かめる箇所を一時的に壊すと失敗することを確かめた (11 通り: 逆に流すクリップの時刻、足踏みが止まっている分だけであること、2 つ目の向きを混ぜること、遅れの向き、横のひねりの大きさ、逆に流すクリップを足す速さ、鏡の回転の軸、落ち着けの向き、BVH の回転の合成の順、`TURN_LAG`、後ろとの混ぜ方の滑らかさ)。
  - E2E テスト: 設定ダイアログの出典の行とツールチップ、About の出典を、100STYLE を足した文に直した。
- **計測:**
  - BVH 4 本を読んでモーションを作るのに、Node.js で 28 ms (人型を読み込むときに 1 回)。
  - 全長の試合ログ 2 本 (6,209 と 8,406 フレーム) で、後ろと横のクリップの歩幅で歩いた周期の表を作るのに 124 ms と 55 ms。22 体の姿勢 (動作の読み取りを含む) は 1 フレームに 1.06 ms と 0.99 ms。
- **確かめたこと:** lint、format:check、型検査、単体テスト 50 ファイル 609 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML は 1,573,473 バイト (Phase 2 から 91 kB 増。BVH の文字が 78 kB)。

### 4.4 Phase 4: 動作のクリップ

#### 4.4.1 設計

rcssmonitor の 9-5a のうち、同梱のクリップに要る分に当たる。

- **素材:** `Actions.glb` (UAL2 Standard、CC0) を圧縮して置く (S6)。`Slide_Start` をタックル、`Slide_Exit` をスライディングからの起き上がり、`LayToIdle` をファウルの後の起き上がりに使う。骨格はマネキンと同じ。
- **瞬間:** スライディングは、腰が腰の高さの 40% まで下りた時刻 (`downTime()`)。
- **流し方:**
  - 動作の時間 (重みの上がり下がり) は、Phase 2 の手続きの姿勢と同じ。クリップは自分の速さで、瞬間をログの瞬間 (滑り込みが届く) に合わせて流す。1 サイクルを 0.1 秒として進める (rcssmonitor と同じ)。
  - 腰の水平の移動が腰の高さの 30% を超えるクリップ (スライディング) は、腰を始めの水平の位置に留める (`ClipPlace::Pinned`)。位置はログが決める。
  - ファウルを受けた選手は、Phase 2 の手続きの姿勢で座り込み、`LayToIdle` で起き上がる。
- **起き上がり** (`upSchedule()`、`rise()`): 動作の終わり (タックルはビットの最後 + 2.5、ファウルはビットの最後 + 2.8 サイクル) に終わるよう、地面に下りた後で、自分の速さでできるだけ遅く始める。時間が足りなければ 2 倍まで速め、それでも足りなければクリップの初めを除く。下りた姿勢から 1 サイクルで移る。
- **出典** (D8): UAL2 Standard (Quaternius、CC0)。
- **文書:** `docs/parity.md`、`models/README.md`。

#### 4.4.2 実装 (2026-12-05)

- **Phase の初めに決めること (3.3):** なかった。
- **計画から決めたこと:** `Actions.glb` は、glTF-Transform の `meshopt` だけで圧縮する (`resample` はしない。S16)。
- **計画と違ったこと:** 同梱の 3 つのクリップは、腰の水平の移動が腰の高さの 0.11 (`Slide_Start`)、0.16 (`Slide_Exit`)、0.17 (`LayToIdle`) で、どれも 0.3 (`ACTION_TRAVEL`) より小さい (UAL2 の、ルートモーションのないファイルから取ったため)。そのため、どれも留めずに、動くまま (`ClipPlace.AsItIs`) 載せる。rcssmonitor でも同じ (照らし合わせで同じ姿勢になった)。留める道筋 (`ClipPlace.Pinned`) は、移動の大きいクリップのために入れてあり、単体テストで確かめた。
- **入れたもの** (`src/view/render3d/figures/`):
  - `humanoid.ts`: クリップの腰の水平の移動の最大 (`clipTravel()`)。
  - `figure-motion.ts`: rcssmonitor の動作のクリップの道筋のうち、同梱のクリップに要る分。
    - 動作のクリップ (`ActionClip`、`actionAt()`)。モーションのモデルに、スライディング、その起き上がり、地面からの起き上がりのクリップ (`ActionClips`) を持たせた。
    - 別のモデルのファイル (`ModelClip`。`motionOf()` に名前ごとに渡す) のクリップを、モーションの骨格と同じ骨の名前で読み、30 fps でマネキンに載せる。腰が `ACTION_TRAVEL` を超えて動けば始めに留める。名前は rcssmonitor と同じく `Actions.glb:"Slide_Start"` の形。
    - スライディングの瞬間は、腰が腰の高さの 40% (`DOWN_HIPS`) まで下りた時刻 (`downTime()`。1 秒に 60 回の標本)。下りないクリップは、落ちるクリップとして読まない (エラー)。
    - 起き上がりの時間割 (`upSchedule()`) と起き上がり (`rise()`)。`act()` で、タックルはクリップを自分の速さで瞬間をログの瞬間に合わせて流し (1 サイクルを `CYCLE_TIME` = 0.1 秒)、ファウルを受けた選手は Phase 2 の手続きの姿勢で座り込む。どちらも、動作の終わり (タックルはビットの最後 + 2.5、ファウルはビットの最後 + 2.8 サイクル) に終わるよう、起き上がりのクリップへ 1 サイクル (`UP_BLEND`) で移る。
    - rcssmonitor の、落ちるクリップ (`fall`)、キック、キャッチ、横っ飛び、向き変えのクリップの道筋は移していない (同梱にない。S1)。
  - `gltf.ts`: マネキンと一緒に `Actions.glb` を読み込み、モーションに渡す。
  - `credits.ts`: UAL2 Standard の出典を足した。Model の下の行は変わらない (同じ作者と許諾は 1 回だけ書く)。ツールチップと About に 3 つ目の出典が出る。
  - `models/`: `Actions.glb` (62,412 バイト)。`README.md` に出典と圧縮の手順を書いた。
- **rcssmonitor との照らし合わせ** (D9。道具に、同梱のパックをそのまま使う `bclips`、`bposes`、`bact` を足した):
  - 動作のクリップ (どのクリップか、長さ、瞬間、地面に下りる時刻) とモデルのクリップの並びと名前: 同じ (差は最大 7.8×10⁻⁹ 秒)。スライディングの瞬間は 0.2 秒。起き上がりの時間割 (24 通り): 差は最大 2.4×10⁻⁷。
  - 動作のクリップの姿勢 (0.02 秒ごと、153 通り): 役割の回転の差は最大 7.2×10⁻⁵ rad、腰の差は 3.2×10⁻⁴ (腰の高さの単位)。どちらも圧縮による (圧縮前の rcssmonitor のファイルとの差。S16)。
  - タックルとファウルを受けた姿勢の組み立て (速さ 2 × ビットの長さ 3 × 位相 31 × 2 つの動作。372 通り): 回転の差は最大 7.2×10⁻⁵ rad、位置の差は 3.2×10⁻⁴ m、配置の行列の差は 1.1×10⁻⁷。
  - Phase 1〜3 の照らし合わせも、そのまま通った。
- **テスト:**
  - 単体テスト: `humanoid.test.ts` の `inPlace` に、行って戻るクリップの移動 (`clipTravel()`)、始めに留めること (`Pinned`)、動くままの移動を足した。`figure-motion.test.ts` に 5 件 (rcssmonitor の `actionMixed`、`upSchedule`、`bundledActions`。起き上がりのクリップへ時間割どおりに移ること。クリップを動くまま載せることと、ファイルやクリップがないとき、下りないクリップのエラー)。単体テストの資産の読み込み (`figure-assets.ts`) で `Actions.glb` も読み、3D 表示と同じモーションを `loadBundledMotion()` にした (前の `loadWaysMotion()`)。
  - 確かめる箇所を一時的に壊すと失敗することを確かめた (10 通り: 起き上がりの速さ、移る長さ、始める時刻、スライディングの時刻、タックルとファウルの地面に下りる時刻、`DOWN_HIPS`、留める条件、スライディングの起き上がりのクリップ、`clipTravel()` の始め)。はじめは 3 通りを見逃したので、起き上がりのクリップへ移るテストと、瞬間が最初の標本であることのテストを足した。
  - E2E テスト: 設定ダイアログの出典のツールチップと、About の出典に、UAL2 を足した。
- **計測:** 同梱のクリップをすべて読んでモーションを作るのに、Node.js で 39 ms (BVH 4 本と `Actions.glb` の読み込みを含む)。全長の試合ログ 2 本で、22 体の姿勢は 1 フレームに 1.0〜1.1 ms。
- **確かめたこと:** lint、format:check、型検査、単体テスト 50 ファイル 614 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML は 1,659,353 バイト (Phase 3 から 86 kB 増。`Actions.glb` の base64 が 83 kB)。

### 4.5 Phase 5: 人の体と個性

#### 4.5.1 設計

rcssmonitor の 7-4 (人の体) と 7-5 に当たる。初めに 3.3 の項目を決める。

- **体:** `BaseCharacterMale.glb`、`BaseCharacterFemale.glb` を圧縮して置く (S6)。
  - 動きはマネキンのクリップで、人型の役割の層を通して体に載せる。首、動作の姿勢、足の IK は、描く体の上で作る。役割のない骨 (指) は、マネキンの骨が静止から回った分だけ、体の骨を回す。
  - 体の歩幅: クリップを体に載せて足の動きを測り (歩きと走りの解析に体を渡す)、マネキンとの速さの比の平均を倍率にする (rcssmonitor では男性 1.039、女性 1.041)。
- **見た目** (`figure-looks.ts`。rcssmonitor の `FigureLooks`):
  - 種は、チーム名、サイド、背番号の FNV-1a (64 ビット) で、乱数は splitmix64 (S7)。同じチームの同じ選手は、どの試合でも同じ見た目になる。
  - 体 (男女混合なら半々)、髪型 (男性は SimpleParted か Buzzed を半々、3 割にひげ。女性は Buns、Long、BuzzedFemale を 3 分の 1 ずつ)、肌の色 (明るい色から濃い色までの 6 色の、隣り合う 2 色の間)、髪の色 (黒 3 割、こげ茶 3 割、茶、暗い金、金、赤毛)。
  - 選手視点: 背番号の不透明度 c で、肌と髪の色を標準と本人の色の間 (c の割合) にする。c が 1 未満なら、体と髪型を標準 (男性の SimpleParted。女性だけなら BuzzedFemale) にする。
- **ユニフォーム** (`figure-uniform.ts` と材質。S9):
  - 頂点ごとに、骨の重みで腕と脚と胴を決める (頭は胴に数える)。腕と脚は、骨の重みを画素ごとに補間し、0.5 を境にする。左右は両肩の中間の面で分ける。
  - 静止の骨格から境目の面を決める: 袖は上腕の 0.4、短パンの裾はももの 0.5、靴下は膝から 0.12、靴は足首から膝へ 0.08、腰は腰と背骨の中間。
  - 襟は、首の軸のまわりの円錐 (首の 0.7 の高さの肌の断面の、軸からの距離の中央値の 1.3 倍。上へ高さの 0.5 倍ずつ広がる) の中で、首の付け根より上 (4 cm 下まで) を肌にし、首の長さの 0.4 より上はすべて肌にする。
  - 色: シャツと靴下はチームの色 (状態とスタミナの色を含む)、短パンはその 0.4 倍、靴は黒に近い灰色、肌は選手の色。眉は髪の色、目は決まった色。
- **頭皮** (`paintScalp()`): 読み込みのときに、髪型ごとに、髪の三角形から 1.2 cm 以内で、髪が肌の外側 (肌の法線から 60° 以内) にある肌の頂点に印を付ける (3 mm 以内なら向きによらない)。格子に分けて近くだけを調べる。選手がかぶる髪型の印が 0.5 を超える所を、髪の色で塗る。
- **設定:**
  - `player_model_3d` を `simple`、`mannequin`、`human` にする。前の `figure` は `mannequin` として読む (S8。総合の計画 U25 と同じ読み替え)。
  - `figure_bodies_3d` (`mixed`、`male`、`female`。既定 `mixed`)。Players & Ball タブの Players に Bodies を置き、Human のときだけ選べる。タブの Default で戻る。
- **出典** (D8): Universal Base Characters Standard (Quaternius、CC0)。Human を選んだときは、マネキンのモーションの出典も出す (rcssmonitor と同じ)。
- **文書:** `docs/parity.md`、README、`models/README.md`。

#### 4.5.2 実装 (2026-12-05)

- **Phase の初めに決めること (3.3):** 大きさと重さはユーザが確かめた。量子化したまま圧縮する (S17)。選手ごとに複製し、髪型はメッシュの表示で出し分け、写しの骨格は 1 体に 1 つ (S18)。
- **計画から決めたこと:** 体の仕様を、three.js と素材を読み込まないモジュールに置く (S19)。
- **入れたもの** (`src/view/render3d/figures/`):
  - `figure-motion.ts`: 描く体 (`FigureBody`。rcssmonitor の `Figures3D::Body`)。モーションのモデルも体の 1 つ (`motionOf()` の返す値)。
    - 体の読み込み (`loadBody()`): 役割、手足を下ろす回転、モーションの同じ名前の骨、歩幅の倍率 (前向きのクリップを体に載せて測った速さの、マネキンでの速さとの比の平均。`analyzeGait()` に体を渡す)。
    - 体の骨 (`bodyNodes()`): モーションの骨が静止から回った分だけ、体の骨を体の静止から回す。役割の骨は、その後で役割の層が置く。
    - 歩いた周期を体の歩幅で割って位相にし、首、動作の姿勢、キックの足の IK、置き場所 (`modelMatrix()`。体の高さで拡大する) を描く体で作る。
  - `figure-looks.ts` (新規。rcssmonitor の `FigureLooks`): 選手ごとの見た目 (体、髪型とひげ、肌の色、髪の色)。種はチーム名の UTF-8、`|`、サイド、背番号の FNV-1a (64 ビット)、乱数は splitmix64 で、BigInt で計算する (S7)。標準の見た目と、確かさで混ぜること (`blendLook()`)。
  - `figure-packs.ts` (新規。S19): マネキンと人の体の仕様 (`BodySpec`)、髪型とひげのビット (`bitOf()`)、見た目を選ぶための体の一覧 (`castOf()`)。
  - `figure-uniform.ts` (新規。rcssmonitor の `figure_uniform`): 頂点の部位 (`paintParts()`)、境目の面と襟 (`cutsOf()`)、頭皮の印 (`paintScalp()`。格子に分けて近くの三角形だけを調べる)、部位と塗り分けと色 (`partAt()`、`regionAt()`、`colorOf()`)。
  - `figure-material.ts` (新規。S9): ユニフォームの式を、three.js の標準の材質に `onBeforeCompile` で差し込む。式は rcssmonitor の `skinned.frag` を移したもの。短パンの暗さは sRGB で掛ける。差し込む先の部品の名前 (`UNIFORM_ANCHORS`) を単体テストで確かめる。
  - `body-skin.ts` (新規): 体のメッシュの頂点を、静止の姿勢で模型の座標に読む (`getVertexPosition()`。量子化した位置も戻す)。法線は、骨の変換を方向として掛けて読む。骨は `modelOf()` の番号で持つ。ユニフォームの頂点の属性 (静止の位置、部位、頭皮の印) を形に足す。
  - `gltf.ts`: マネキン (`MANNEQUIN`) と人の体 (`HUMAN`) のパック。モーション、動作のクリップ、体を並行して読む。選手ごとに、要るようになった体を写す。材質を、チームの色、髪の色、ユニフォームに分けて塗る。髪型とひげはメッシュの表示で出し分ける (S18)。
  - `figures.ts`、`render3d.ts`: 人型の種類を `simple`、`mannequin`、`human` にした。人型にチーム名と背番号の確かさを渡す。体の選び方 (`setFigureBodies()`)。点検用の状態 (`inspect()`) に、選手ごとの体と髪型を足した。読み込みが済んだか (`ready`) は、描いたかではなく、読み込みの状態で答える。
  - `settings.ts`: 選択肢の設定に、前の版の値の読み替え (`aliases`) を足し、`player_model_3d` の `figure` を `mannequin` として読む (D3)。`figure_bodies_3d` (既定 `mixed`)。Players & Ball タブの Default で戻る。
  - `config-dialog.ts`: Model を Simple、Mannequin、Human にし、Bodies を足した (Human のときだけ選べる)。Model の下の出典の行とツールチップを、選んだ人型の出典にする。
  - `credits.ts`、`help-dialogs.ts`: Universal Base Characters の出典を足した。Human の出典は、体とマネキンのモーションの出典。About には 4 つの出典を出す。
  - `models/`: `BaseCharacterMale.glb` (156,196 バイト)、`BaseCharacterFemale.glb` (199,960 バイト)。`README.md` に出典と圧縮の手順を書いた。
- **GPU の資源の扱い** (作業中に、Chrome でデスクトップが落ちたことから見直した。`docs/todo.md` §2):
  - 人型のモデルを切り替えるたびに、読み込んだモデルの形と、選手ごとの骨格の骨のテクスチャを捨てていなかった (前の版のマネキンでも同じ)。捨てるようにした。
  - 写しの骨格を 1 体に 1 つにした (S18)。
  - これらは落ちる原因ではなかった。Chrome の GPU のプロセスと、Ubuntu 24.04 の Mesa (radeonsi) の組み合わせの不具合と見ている。Smooth Edges の切り替えで WebGL の文脈を作り直すことが、きっかけの 1 つになっている。ANGLE を Vulkan にした Chrome と、Firefox では落ちなかった。ユーザが、Smooth Edges を次にページを開いたときから効かせることにした。この計画の後に、新しい計画書で行う (`docs/todo.md` §2)。
- **rcssmonitor との照らし合わせ** (D9。道具に `looks` と `uniform` を足した):
  - 選手の見た目 (チーム名 10 (空と日本語を含む) × サイド 2 × 背番号 11 × 体の選び方 3 の 660 通りと、標準の見た目): 体と髪型は同じ、色の差は単精度の丸めの内。
  - ユニフォーム (rcssmonitor の圧縮していないファイルで): 境目の面の差は 4×10⁻⁷ m、頂点の部位の差は 2×10⁻⁷ で、塗り分けと頭皮の印は全頂点で同じ。圧縮した体では、男性の 7,281 頂点のうち塗り分けが 2 頂点、頭皮の印が 3 頂点だけ違い、女性は同じ (S17)。
  - 体の歩幅の倍率: 男性 1.0391、女性 1.0413 (rcssmonitor の記録の 1.039、1.041 と同じ)。
- **テスト:**
  - 単体テスト:
    - `figure-looks.test.ts` (新規): rcssmonitor の `test_figure_looks` の `standards`、`own`、`blended`、同梱のパックの体の一覧、ほかのパックの体の選び方。種と見た目が rcssmonitor と同じ値になること (S7)。
    - `figure-uniform.test.ts` (新規): `test_figure_uniform` の `plane`、`parts`、`regions`、`scalpSynthetic`、`scalpBodies`、`colors`、`body` (肩の上がシャツになることを含む)。差し込む先のシェーダの部品の名前 (S9)。体の材質の塗り方。体の頂点と法線を静止の姿勢で読むこと。襟の幅が rcssmonitor の値と 1 mm 以内であること。
    - `figure-motion.test.ts`: `test_figures_3d` の `humanBody` (4 件に分けた。歩幅、高さと立ち方、前と後ろへ歩いて足が滑らないこと、キックの足とファウルの後に座ること)。役割のない骨 (指) を体の静止から回すこと、動作で置いた腿の向きがマネキンと同じことの 2 件を足した。
    - `settings.test.ts`: `player_model_3d` の読み替えと `figure_bodies_3d`。
    - 単体テストの資産の読み込み (`figure-assets.ts`) で、人の体も読む (`loadHumanBodies()`)。
    - 確かめる箇所を一時的に壊すと失敗することを確かめた (24 通り: 体の歩幅とその使い方、体の骨、動作と IK を描く体で作ること、置き場所の拡大、袖、裾、靴下、襟の幅と中央値と広がり、腕の部位、頭皮の印の条件 2 つ、短パンの色、髪型のビット、法線の読み方 2 つ、髪型の数、シェーダの差し込み、肌の色の混ぜ方、背番号の取り出し)。はじめは 5 通りを見逃したので、rcssmonitor の `body` の、肩の上がシャツになることを移し、襟の幅、法線、指、腿のテストを足した。背番号を下位 4 ビットで取る変更だけは失敗しないが、背番号 (1〜11) では同じ結果になる。
  - E2E テスト: 設定ダイアログの Model と Bodies、出典、Default のツールチップ、About の 4 つの出典 (`settings.spec.ts`)。前の版の `figure` をマネキンとして読むこと、Human で男女の体を描き、Bodies で女性だけ、男性だけにできること、シェーダのエラーが出ないこと (`view3d.spec.ts`)。
- **確かめたこと:** lint、format:check、型検査、単体テスト 52 ファイル 637 件、2 つのビルド、Chromium の E2E テスト 101 件が通った。単一 HTML は 2,153,771 バイト (Phase 4 から 494 kB 増。人の体の base64 が 475 kB)。Chromium で、ユニフォームが塗られていること (写真) と、人型のモデルを 4 往復切り替えても形とテクスチャの数が増えないことを確かめた。

## 5. Phase

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | 土台と歩きと走り (4.1)。3.3 の Phase 1 の項目を決める | 単体テスト、E2E テスト (Chromium と Firefox)、CI が通る。止めても戻しても同じ姿勢になる。ユーザが、全長の試合ログの 3D で、歩きと走りの足の運び、傾き、大きさ (Figure Scale、選手ごとの身長) を確かめる。ユーザが、GPU で動かしたブラウザで重さを確かめる |
| 2 | 動作とライブの 2 サイクル遅れ (4.2) | 単体テスト、E2E テスト、CI が通る。ユーザが、全長の試合ログで、キック (振りかぶりと瞬間、足がボールに届く)、タックル、ファウル、キーパーの低いキャッチと高いキャッチ (宙を飛ぶボール)、首、指差しを確かめる。擬似サーバのライブで、振りかぶりが見えることを確かめる |
| 3 | 後ろと横の歩きと走り、その場の向き変え (4.3) | 単体テスト、E2E テスト、CI が通る。ユーザが、後ろと横へ動く選手と、止まって向きを変える選手の足踏みを確かめる。出典の表示を確かめる |
| 4 | 動作のクリップ (4.4) | 単体テスト、E2E テスト、CI が通る。ユーザが、スライディングとその起き上がり、ファウルを受けた後の起き上がりを確かめる |
| 5 | 人の体と個性 (4.5)。3.3 の Phase 5 の項目を決める | 単体テスト、E2E テスト、CI が通る。ユーザが、男女の体、髪型と色、ユニフォーム、選手視点で見た目が標準に近づくことを確かめる。ユーザが、GPU で動かしたブラウザで重さを確かめる |

## 6. テスト

- **方針:**
  - rcssmonitor の単体テストの場面と値を手本にする (総合の計画 S4)。W9 だけのテスト (2.2) は移さない。
  - E2E テストは、単一 HTML を file:// で開いて行う。3D は、テスト用のフック (`window.rcssmonitorWeb`) で、人型の数、動作の数、左膝の位置、頭の向きを確かめる (今の `inspect()`)。
  - 3D の fps は E2E テストでは測らない (CLAUDE.md)。重さは、ユーザが GPU で動かしたブラウザで `fps_3d` を使って確かめる。
- **単体テスト (Vitest):**
  - **Phase 1:**
    - `humanoid.test.ts` (新規): rcssmonitor の `test_humanoid` の `roles`、`rest`、`roundTrip`、`retarget`、`mix`、`turnInModel`、`otherBones`。
    - `gait-table.test.ts` (新規): `test_gait_table` の `strideAt`、`walked`、`backward`、`notWalked`、`velocity`、`live` (少しずつ足しても一度に作っても同じ)。
    - `figure-motion.test.ts` (新規): `test_figures_3d` の `placed`、`pose` (同じ時刻で同じ骨の行列)、`headCenter`、`gaitClips`、`mixAt`、`mixed`、`feetStay`、`feetStayOnTheLog`、`twist`、`lean`。
    - 大きさ: rcssmonitor の `test_scene_builder` の `heights`、`figureLabels` の場面 (身長の比、背番号の高さ、当たり判定、選手視点で混ぜる身長)。→ `figure-sizes.test.ts` (新規。2026-12-05)。
    - `settings.test.ts` に `figure_scale_3d` を足す。
    - 今の `figures.test.ts` は、新しいテストに移して消す。
  - **Phase 2:**
    - `figure-actions.test.ts` (新規): `test_figure_actions` の `kickMoment` (瞬間はビットの 1 フレーム前)、`kickRuns`、`kickKind`、`runs`、`caught`、`drawn`。
    - `figure-motion.test.ts` に、`test_figures_3d` の `curve`、`weights`、`neck`、`kick`、`downs`、`arms`、`footToBall` を足す。キャッチの高さに、宙を飛ぶボールの `heightAtFrame()` を使うこと。
    - `live-clock.test.ts` などを、2 サイクル遅れに直す。→ `live-clock.test.ts` と `live-delay.test.ts` を直した (2026-12-05)。前の版の動作のテスト `figures.test.ts` は消した。
  - **Phase 3:**
    - `bvh.test.ts` (新規): `test_bvh_model` の `isBvh`、`small`、`shortMotion`、`broken`、`loaded`、`bundled` (同梱の 4 本: xsens、約 30 fps、終わりが始めにつながる、進む向き)。
    - `humanoid.test.ts` に `mirrored`、`mirrorClip`、`retargetClips` (同梱の BVH の骨格で) を足す。
    - `gait-table.test.ts` に `waysMixed`、`twist`、`waysWalked`、`legs` を足す。
    - `figure-motion.test.ts` に `ways`、`reversed`、`feetStayWays`、`feetStayWaysOnTheLog`、`waysMixed`、`turning` を足す。
    - → 2026-12-05 に足した (4.3.2)。`bvh.test.ts` の `settled` は同梱の 4 本で確かめ、`mannequin` と `blender` は移さなかった (S15)。
  - **Phase 4:** `figure-motion.test.ts` に `actionMixed`、`upSchedule`、`bundledActions` を足す。`humanoid.test.ts` に、クリップの移動とクリップを留めること (`inPlace`、`clipTravel()`) を足す。→ `inPlace` のうち、クリップをその場に留める部分は Phase 3 で足した (S15)。Phase 4 では、行って戻るクリップ (`clipTravel()`) と、始めに留めること (`Pinned`) を足す。→ 2026-12-05 に足した (4.4.2)。起き上がりのクリップへ時間割どおりに移ることと、読み込みのエラーのテストも足した。
  - **Phase 5:**
    - `figure-looks.test.ts` (新規): `test_figure_looks` の `standards`、`own`、`blended`。種の値が rcssmonitor と同じこと (S7)。
    - `figure-uniform.test.ts` (新規): `test_figure_uniform` の `plane`、`parts`、`regions`、`scalpSynthetic`、`scalpBodies`、`colors`、`body`。
    - `figure-motion.test.ts` に `humanBody` を足す。差し込む先のシェーダの部品の名前 (S9)。
    - `settings.test.ts` に `player_model_3d` の読み替えと `figure_bodies_3d` を足す。
    - → 2026-12-05 に足した (4.5.2)。シェーダの部品の名前は `figure-uniform.test.ts` で確かめる。
  - **全長の試合ログ** (`test/fixtures/full/`) があるときだけ: 歩いた周期の表を作る時間、22 体の姿勢を作る時間、足踏みの歩数。→ 2026-12-05 に `figure-full-logs.test.ts` に足した (Phase 3。4.3.2)。
- **E2E テスト** (`view3d.spec.ts`):
  - 今の 3 つのテスト (人型と円柱の描き分け、同じ姿勢、人型の後の円柱) を保つ。同じ姿勢のテストは、どの Phase でも通す。
  - Phase 1: Figure Scale (設定ダイアログ、URL、Default) と、描いた大きさ。Model の下の出典の行と About。
  - Phase 2: キックの瞬間の数、キャッチ。擬似サーバのライブで 2 サイクル遅れて描くこと (今の「shows a live game one cycle behind, to move smoothly」を直す)。
  - Phase 5: Human と Bodies (設定ダイアログ、URL、Default)、前の `figure` の読み替え、男女の体が描かれること。
  - 人型の E2E テストは、ソフトウェア描画では重い。Firefox の CI の揺らぎ (2.1) に気をつける。
- **各 Phase のコミットの前:**
  - CI と同じ確認: `bash .tmp/check-all.sh` (lint、format:check、typecheck、test、build、build:single、Chromium の E2E)。
  - Firefox の E2E は、ユーザに `npm run test:e2e:firefox` を頼むか、CI で見る。
  - 単一 HTML の大きさを記録に書く。

## 7. 変更するファイル (見込み)

| ファイル | 内容 |
|---|---|
| `src/view/render3d/figures/skeleton.ts` (新規) | 骨格とクリップのデータ、キーの読み出し (Phase 1。2026-12-05 に足した。4.1.2) |
| `src/view/render3d/figures/credits.ts` (新規) | 素材の出典 (Phase 1。2026-12-05 に足した。4.1.2)。Phase 3〜5 で足す |
| `src/view/render3d/figures/humanoid.ts` (新規) | 役割の層 (Phase 1)。焼き直し、鏡、落ち着け (Phase 3)。クリップを留めること (Phase 4) |
| `src/view/render3d/figures/gait-table.ts` (新規) | 歩いた周期の表 (Phase 1)。進む向きの混ぜ方、脚の向き (Phase 3) |
| `src/view/render3d/figures/figure-motion.ts` (新規) | 歩きと走りの解析と混ぜ方、傾き (Phase 1)。動作の姿勢、IK (Phase 2)。向きごとのクリップ、向き変え (Phase 3)。動作のクリップ (Phase 4)。体の歩幅 (Phase 5) |
| `src/view/render3d/figures/figure-actions.ts` (新規) | 動作の読み取り (Phase 2) |
| `src/view/render3d/figures/bvh.ts` (新規) | BVH の読み込み (Phase 3) |
| `src/view/render3d/figures/figure-looks.ts`、`figure-uniform.ts` (新規) | 見た目、ユニフォーム、頭皮 (Phase 5) |
| `src/view/render3d/figures/figure-packs.ts`、`figure-material.ts`、`body-skin.ts` (新規) | 体の仕様 (S19)、ユニフォームのシェーダ (S9)、体のメッシュの読み込み (Phase 5。2026-12-05 に足した。4.5.2) |
| `src/view/render3d/figures/figures.ts`、`gltf.ts`、`pose.ts` | AnimationMixer をやめ、新しい層で描く (Phase 1)。`pose.ts` は `figure-motion.ts` に移して消す見込み。→ Phase 2 で消した (S14)。人の体の描画 (Phase 5) |
| `src/view/render3d/figures/models/` | BVH 4 本 (Phase 3)、`Actions.glb` (Phase 4)、`BaseCharacterMale.glb`、`BaseCharacterFemale.glb` (Phase 5)、`README.md` |
| `src/view/render3d/render3d.ts`、`scene-math.ts` | 大きさ、当たり判定、簡易な影、背番号、目の高さ (Phase 1)。人の体 (Phase 5) |
| `src/playback/live-delay.ts` | 2 サイクル遅れ (Phase 2) |
| `src/options/settings.ts`、`src/ui/dialogs/config-dialog.ts` | `figure_scale_3d`、出典の行 (Phase 1)。`player_model_3d`、`figure_bodies_3d` (Phase 5) |
| `src/ui/dialogs/help-dialogs.ts` | About の出典 (Phase 1、3〜5) |
| `src/ui/app.ts`、`index.html` | `figure_scale_3d` を 3D に渡す、出典の行の見た目 (Phase 1。2026-12-05 に足した。4.1.2) |
| `test/unit/`、`test/e2e/view3d.spec.ts`、`test/e2e/live.spec.ts` | §6 |
| `docs/parity.md`、README、`docs/todo.md` | 文書 |

## 8. 対象外

- **W9 (人型パック) だけで使うもの:** S1 に挙げたもの。W9 を入れるかは、この計画の後で決める (総合の計画 U6)。`docs/todo.md` の W9 に書いた。
- **同梱にない動作のクリップ:** キック、キャッチ、横っ飛び、向き変えは、rcssmonitor と同じく手続きの姿勢 (向き変えは歩きのクリップの足踏み) のまま。
- **rcssmonitor にもないもの:** 足の IK で接地を固めること、横走りより速い横の動きのクリップ、キーパーのタックルをパンチングにすること (2.2)。rcssmonitor が入れたら、そのときに移すかを決める。
- **三角形の並べ替え:** rcssmonitor の頂点のキャッシュのための並べ替え (Tipsify) は移さない。glTF-Transform の `meshopt` が並べ替える。
- **2D:** 2D の選手は変えない。

## 9. リスク

- **GPU の重さ:** 人型 22 体をなめらかな縁つきで描き続けて、GPU が止まったことがある (`docs/todo.md` §2)。人の体は三角形がマネキンより多い (男性 約 1.75 万、女性 約 2.21 万)。Phase 1 と Phase 5 で、ユーザが GPU で動かしたブラウザで重さを確かめる (§5)。→ Phase 5 の作業中に、Chrome で表示の設定を切り替えていて、デスクトップが再び落ちた。調べて、Chrome と Ubuntu 24.04 の Mesa (radeonsi) の組み合わせの不具合と見た。Smooth Edges の切り替えで文脈を作り直すことがきっかけの 1 つで、この計画の後に新しい計画書で直す (4.5.2、`docs/todo.md` §2)。
- **E2E テストの重さと揺らぎ:** 姿勢の計算が増えると、ソフトウェア描画の E2E テストが遅くなる。Firefox で、人型のテストがログの読み込みの待ちで落ちたことがある (2.1)。
- **規模:** rcssmonitor で、動きの中心だけで約 5,400 行、関係するテストで約 5,300 行。これまでの計画で最も大きい。Phase ごとに区切って確かめる。
- **量子化:** 圧縮で骨の重みが 8 ビットになり、ユニフォームの境目が rcssmonitor と少し変わりうる (3.3 の Phase 5)。

## 10. 記録

### 2026-12-05: 計画の作成

- 総合の計画 §6.3 の単独の計画書として作った。
- 調べたこと:
  - Web 版 (develop `16ff570`) の人型、大きさ、設定、ライブの遅れ、単一 HTML への埋め込み方、テスト (2.1)。
  - rcssmonitor (develop `d68ce41`) の人型のソース、テスト、素材とライセンス、出典の表示、3D の計画の記録 (7-1〜7-5、ライブの 2 サイクル遅れ、9-4a〜9-5b)、`d0b9580` (7-3 の動作。キーパーの高低のキャッチを含む) (2.2)。
  - 素材を Web 版のマネキンと同じ手順で圧縮した大きさ (2.3)。
- ユーザが決めたこと: D3〜D8。
- 気づいたこと: 総合の計画 §6.3 の「素材 2.3 MB、単一 HTML 3.5 MB 前後」は、rcssmonitor のマネキン (Web 版の `Mannequin.glb` から圧縮を外したもの) を数えた値だった。圧縮すれば、人の体を入れても約 2.2 MB の見込み (2.3)。
- `docs/todo.md` の W29、W24、W9 に、この計画書と決めたことを書き添えた。総合の計画書の §6.3 と「Phase と Issue」の §6.3 の行に、この計画書を書いた。
- この後: 計画を確定する。計画 ID を振り、計画 Issue (総合の計画の計画 Issue のサブ Issue) と、Phase のサブ Issue の案を示す。

### 2026-12-05: 計画の確定

- ユーザが計画書の案を確かめ、Issue の案を了承した。
- 計画 ID を RMW-06 にした。このリポジトリで 6 つ目の計画 Issue。
- 計画 Issue (ラベル `plan`): https://github.com/hidehisaakiyama/rcssmonitor-web/issues/55 。総合の計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue にした。
- Phase のサブ Issue: https://github.com/hidehisaakiyama/rcssmonitor-web/issues/56 〜 https://github.com/hidehisaakiyama/rcssmonitor-web/issues/60 。「Phase と Issue」の表に書いた。
- rcssmonitor には、新しい Issue を作らなかった。W29 は追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 に残っている項目なので、この計画を終えたときに、そこへコメントで知らせる。
- これらを Project (owner `hidehisaakiyama`、number 4) に加え、Status を Todo にした。
- Issue の本文にある計画書への URL は、作業ブランチ `docs/figure-motion-plan` のパスで書いた。develop に取り込んだ後、develop のパスへ直す。
- 総合の計画書の §6.3 と「Phase と Issue」の §6.3 の行に、計画 ID と計画 Issue を書いた。
- この後:
  - このブランチを PR で develop に取り込む。
  - その後、ユーザの確認を受けて Phase 1 に着手する。ユーザが GitHub で develop から `feature/figure-motion` を作る。

### 2026-12-05: Phase 1 土台と歩きと走り

- ユーザの確認を受けて、develop (`7c40a27`) から切った `feature/figure-motion` で Phase 1 に着手した。
- Phase の初めに決めたこと: 骨の行列は骨に書いて three.js に求めさせる (S10。Node.js で測った差は 1 フレームに 0.1 ms ほど)。ユーザが、rcssmonitor のコードを組んだ照らし合わせの道具を作ると決めた (D9)。
- 調べたこと: rcssmonitor の 7-1 と 7-2 の人型は、歩きと走りだけで、首も動作も持っていなかった。そこで、今の Web 版の動作を新しい層の上で重ねることにした (S11)。
- 役割の層、骨格とクリップのデータ、歩いた周期の表、歩きと走りの解析と混ぜ方、横への腰のひねり、傾き、大きさ (`figure_scale_3d`、選手ごとの身長の比)、素材の出典を実装した。AnimationMixer をやめた。詳しくは 4.1.2。S12 を足した。
- 照らし合わせの道具で、rcssmonitor のコードと、歩きと走りの解析、役割の姿勢、姿勢の組み立て (1,536 通り) が 10⁻⁵ の桁まで同じこと、全長の試合ログ 2 本の歩いた周期の表の差が 0.002 周期未満であることを確かめた (4.1.2)。
- `docs/parity.md` に「人型の動き (3D)」の行を足し、3D 表示の行からつないだ。README の人型の説明と出典を直した。`docs/todo.md` の W29 に、Phase 1 を書き添えた。
- 確かめたこと: lint、format:check、型検査、単体テスト 48 ファイル 578 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML は 1,477,160 バイト。
- この後: コミットして push し、CI を確かめる。ユーザが、Firefox の E2E テストと、全長の試合ログの 3D で、歩きと走りの足の運び、傾き、大きさを確かめる。GPU で動かしたブラウザで重さも確かめる。

### 2026-12-05: Phase 2 動作とライブの 2 サイクル遅れ

- ユーザが Phase 1 を確かめた (Firefox の E2E テスト、Chrome での動き、60 fps)。ユーザの確認を受けて、同じ `feature/figure-motion` で Phase 2 に着手した。
- Phase の初めに決めることはなかった。
- rcssmonitor の動作 (7-3 の `d0b9580` と、その後の直し) を移した。キックの瞬間をビットの 1 つ前にし、続けたキックを 1 つにまとめ、触る、パス、シュートを分け、キックの足を IK でボールに寄せる。首を胸、首、頭に分ける。ファウルを受けた選手は、タックルが滑り込んだ後に座り込む。キーパーのキャッチは、ボールの高さで低い姿勢と高い姿勢を混ぜる (宙を飛ぶボールの計画 D5 の `heightAtFrame()` を使う)。指差しは指す側の腕で。ライブの 3D を 2 サイクル遅れにした (D5)。詳しくは 4.2.2。S13、S14 を足した。
- 照らし合わせの道具で、全長の試合ログ 2 本の動作の読み取りと、579 通りの動作の姿勢が rcssmonitor のコードと同じことを確かめた (4.2.2)。
- `docs/parity.md` の「人型の動き (3D)」と「ライブの 3D の描く時刻」の行、README、`docs/todo.md` の W29 と W24 を直した。
- 確かめたこと: lint、format:check、型検査、単体テスト 48 ファイル 586 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML は 1,482,436 バイト。
- この後: コミットして push し、CI を確かめる。ユーザが、全長の試合ログで、キック (振りかぶりと瞬間、足がボールに届く)、タックル、ファウル、キーパーのキャッチ (宙を飛ぶボールで低いものと高いもの)、首、指差しを確かめ、擬似サーバのライブで振りかぶりが見えることを確かめる。

### 2026-12-05: Phase 3 後ろと横の歩きと走り、その場の向き変え

- ユーザが Phase 2 を確かめた (ブラウザでの動き、キャッチの高さ、ライブの振りかぶり、Firefox の E2E テスト)。ユーザの確認を受けて、同じ `feature/figure-motion` で Phase 3 に着手した。
- Phase の初めに決めることはなかった。
- rcssmonitor の 9-4a (同梱の BVH に要る分)、9-4b、9-5b を移した。同梱の 100STYLE の BVH 4 本を人型を読み込むときに読み、撮った部屋から落ち着け、マネキンの骨格へ焼き直す。片側の横のクリップは鏡に映す。進む向きの両側の 2 つの向きのクリップを、地面の足が進む向きへ動く重みで混ぜ、その歩幅で周期を進める。前と後ろから 30° までは腰をひねる。止まって向きを変えるときは、脚を体の向きから遅らせ、腰を脚へ戻し、歩きのクリップで足踏みする。出典に 100STYLE を足した。詳しくは 4.3.2。S15 を足した。
- 照らし合わせの道具で、向きごとのクリップの解析、焼き直したクリップの姿勢、向きの混ぜ方、向きと向き変えの姿勢の組み立て (1,440 通り) が rcssmonitor のコードと同じこと、全長の試合ログ 2 本の歩いた周期の表 (脚の遅れ、回る速さ、足踏みの歩数を含む) の差が 0.01 周期未満であることを確かめた (4.3.2)。
- `docs/parity.md` の「人型の動き (3D)」の行、README の人型の説明と出典、`models/README.md`、`docs/todo.md` の W29 と W9 を直した。
- 確かめたこと: lint、format:check、型検査、単体テスト 50 ファイル 609 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML は 1,573,473 バイト。
- この後: コミットして push し、CI を確かめる。ユーザが、全長の試合ログの 3D で、後ろと横へ動く選手 (足が滑らないこと、腰のひねり) と、止まって向きを変える選手の足踏みと腰の戻りを確かめ、設定ダイアログと About の出典の表示を確かめる。

### 2026-12-05: Phase 4 動作のクリップ

- ユーザが Phase 3 を確かめた (ブラウザでの動き、出典の表示、Firefox の E2E テスト)。ユーザの確認を受けて、同じ `feature/figure-motion` で Phase 4 に着手した。
- Phase の初めに決めることはなかった。
- rcssmonitor の 9-5a のうち、同梱のクリップに要る分を移した。`Actions.glb` (UAL2 Standard) を圧縮して置き、マネキンと一緒に読み込む。タックルはスライディングのクリップを、瞬間 (腰が下りた時刻) をログの瞬間に合わせて流す。タックルの後とファウルを受けた後は、動作の終わりに終わるよう、起き上がりのクリップへ移る。出典に UAL2 を足した。詳しくは 4.4.2。S16 を足した。
- 同梱のクリップは移動が小さく、計画で留めるとしたスライディングも留めずに載せることになった (rcssmonitor と同じ。4.4.2)。
- 照らし合わせの道具で、動作のクリップの読み取りと起き上がりの時間割が rcssmonitor のコードと同じこと、クリップとタックルとファウルの姿勢 (372 通り) の差が圧縮による 7.2×10⁻⁵ rad 未満であることを確かめた (4.4.2)。
- `docs/parity.md` の「人型の動き (3D)」の行、README の人型の説明と出典、`models/README.md`、`docs/todo.md` の W29 と W9 を直した。
- 確かめたこと: lint、format:check、型検査、単体テスト 50 ファイル 614 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML は 1,659,353 バイト。
- この後: コミットして push し、CI を確かめる。ユーザが、全長の試合ログの 3D で、スライディングとその起き上がり、ファウルを受けた後の起き上がりを確かめる。

### 2026-12-05: Phase 5 人の体と個性

- ユーザが Phase 4 を確かめた (ブラウザでの動き、Firefox の E2E テスト)。ユーザの確認を受けて、同じ `feature/figure-motion` で Phase 5 に着手した。
- Phase の初めに決めたこと: ユーザが、圧縮した人の体を入れた単一 HTML の大きさ (2,141,581 バイト) と、Chrome (GPU) で 22 体を描く重さ (4K の全画面に近い大きさで 45〜50 fps、GPU の時間 10 ms 前後。rcssmonitor と同じくらい) を確かめて、進めた。骨の重みは量子化したまま圧縮する (S17)。選手ごとに複製し、髪型はメッシュの表示で出し分け、写しの骨格は 1 体に 1 つにする (S18)。
- rcssmonitor の 7-4 と 7-5 を移した。男女の体を圧縮して置き、マネキンのモーションを役割の層を通して載せ、体の歩幅で歩く。首、動作の姿勢、キックの足の IK は描く体で作る。選手ごとの見た目 (体、髪型とひげ、肌と髪の色) をチーム名、サイド、背番号から決め、選手視点では背番号の確かさで標準に寄せる。ユニフォームを材質のシェーダで塗り分け、髪型の下の頭皮を髪の色で塗る。`player_model_3d` を `simple`、`mannequin`、`human` にし (前の `figure` は `mannequin`)、`figure_bodies_3d` を足した。出典に Universal Base Characters を足した。詳しくは 4.5.2。S17〜S19 を足した。
- 作業中に、Chrome (GPU) でデスクトップが再び落ちた。人型のモデルを切り替えたときに GPU の資源を捨てていなかったことと、写しの骨格がメッシュごとに分かれていたことを直したが、それでも落ちた。ユーザと調べて、Chrome と Ubuntu 24.04 の Mesa (radeonsi) の組み合わせの不具合と見た (ANGLE を Vulkan にした Chrome と Firefox では落ちない)。Smooth Edges の切り替えで文脈を作り直すことが、きっかけの 1 つ。ユーザが、Smooth Edges を次にページを開いたときから効かせ、そのことを設定ダイアログに出し、README に Chrome の問題であることを書くと決めた。この計画の後に新しい計画書で行い、取りかかるときにユーザにあらためて確かめる。`docs/todo.md` §2 に書いた。
- 照らし合わせの道具で、選手の見た目 (660 通り) が rcssmonitor のコードと同じこと、ユニフォームの面、部位、塗り分け、頭皮の印が rcssmonitor のファイルで同じこと (圧縮した男性の体で 2 頂点と 3 頂点だけ違う) を確かめた (4.5.2)。
- `docs/parity.md` の「3D 表示」と「人型の動き (3D)」の行 (済にした)、README の人型の説明と出典、`models/README.md` を直した。「3D 表示」の行に残っていた、目の高さに掛ける人型の拡大倍率 (前の 1.2 倍の固定) を、`figure_scale_3d` に直した。Phase 4 の CI で 1 回落ちた Firefox の E2E テスト (「shows a live game two cycles behind, to move smoothly」。動かし直すと通った) を、ユーザの了承を受けて、`docs/todo.md` の CI の E2E テストの揺らぎの項目に書き足した。
- 確かめたこと: lint、format:check、型検査、単体テスト 52 ファイル 637 件、2 つのビルド、Chromium の E2E テスト 101 件が通った。単一 HTML は 2,153,771 バイト。
- この後: コミットして push し、CI を確かめる。ユーザが、ANGLE を Vulkan にした Chrome か Firefox で、男女の体、髪型と色、ユニフォーム、選手視点で見た目が標準に近づくこと、出典の表示を確かめ、Firefox の E2E テストを動かす。その後、計画の全体を PR で develop に取り込む。

### 2026-12-05: CI の Firefox で揺らいだ E2E テストの直し

- Phase 4 と Phase 5 の CI で、Firefox の `test/e2e/view3d.spec.ts` の「shows a live game two cycles behind, to move smoothly」が続けて落ちた (どちらも、落ちたジョブを動かし直すと通った)。ユーザの了承を受けて、Phase に属さない作業として、同じ `feature/figure-motion` で直した (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/62 )。
- 調べてわかったこと: このテストの擬似サーバは、フレームを 200 ms ごとに送っていた (Phase 6 の 2026-11-10 に「one cycle behind」として作ったときの値で、ライブの時計を入れる前のもの)。時計はシミュレーションの 1 ステップ (100 ms) に 1 サイクル進むので、200 ms のうちに 2 サイクルの遅れを使い切り、毎回最新のフレームに追いついて待っていた。描いたフレームが最新の 3 つ前 (2 サイクル遅れ) になるのは、接続した直後に時計が後れている間だけで、テストはその間を 50 ms ごとの待ちで捉えたときだけ通っていた。遅い Firefox で、その間を待ちの前に過ぎると落ちる。
- 直したこと: 擬似サーバの間隔を、サーバの 1 ステップ (100 ms。遅延ライブのテストと同じ) にした。描いたフレームが最新からいくつ遅れているかを、ページの中で `requestAnimationFrame` のたびに 50 回 (10 秒まで) 数え、半分より多くが 2 サイクル遅れであることを確かめる形にした。失敗したときは、数えた結果をメッセージに出す。
- 確かめたこと:
  - 接続から 3 秒後に 150 回数えると、2 サイクル遅れ (今の値) では 2 つ遅れが 124〜132 回、1 つ遅れが 18〜26 回だった。遅れを一時的に 1 サイクル (`LIVE_DELAY = 1`) にすると、2 つ遅れは 0 回だった。
  - 遅れを 1 サイクルにすると、直したテストは 3 回とも落ちた (接続した直後の 7〜9 回だけが 2 つ遅れ)。元に戻すと通った。始めは「2 つ遅れを 5 回見たら通る」としたが、遅れを 1 サイクルにしても通ってしまったので、半分より多くとした。
  - Chromium で、このテストが 2 並列と 4 並列で 20 回ずつ続けて通った。
  - lint、format:check、型検査、単体テスト 52 ファイル 637 件、2 つのビルド、Chromium の E2E テスト 101 件が通った。
- `docs/todo.md` の CI の E2E テストの揺らぎの項目に、2 回目に落ちたことと、原因と直したことを書き足した。
- この後: コミットして push し、CI を確かめる。ユーザが、手元の Firefox でこのテストを 20 回続けて動かす。その後、計画の全体を PR で develop に取り込む。

### 2026-12-05: 揺らいだ E2E テストの直しの続き

- 直したテストが、CI の Chromium で落ちた。描いた 50 回のうち、2 つ遅れが 25 回、1 つ遅れが 21 回、3 つ遅れが 3 回、最新と同じが 1 回で、「半分より多くが 2 つ遅れ」にちょうど届かなかった。負荷のある CI では、フレームの届き方が揺らぐたびに時計が最新に近づくので、手元 (2 つ遅れが 83〜88%) より 2 つ遅れが減る。
- 条件を直した: 接続した直後の時計の後れを数えないよう、数え始めを 1 秒遅らせる。2 つ以上遅れが 3 割より多ければ通る (CI の上の例では 56%)。
- 確かめたこと:
  - 遅れを一時的に 1 サイクルにすると、2 つ以上遅れは 50 回のうち 0 回で、3 回とも落ちた。元に戻した。
  - Chromium で、2 並列、4 並列、8 並列 (負荷をかけた場合) で 20 回ずつ続けて通った。
  - lint、format:check、型検査、単体テスト 52 ファイル 637 件、2 つのビルド、Chromium の E2E テスト 101 件が通った。
- この後: コミットして push し、CI を確かめる。ユーザが、手元の Firefox でこのテストを 20 回続けて動かす。

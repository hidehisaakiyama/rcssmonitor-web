# デスクトップ版 rcssmonitor 20 の機能の移植 計画

| 項目 | 内容 |
|---|---|
| 作成日 | 2026-12-02 |
| 最終更新日 | 2026-12-07 |
| 対象 | develop (`c99fbd5`。20.0.0-beta.4 に、再生ボタンの直し `a5d1605` を足したもの)。移植の元は rcssmonitor の develop (`70e9b72`) |
| ブランチ | 計画書は develop から切った `docs/desktop-port-plan` で作り、PR で develop に取り込む。各章 (§A〜§F) は develop から切った `feature/*` で行う (§5.2) |
| 計画 ID | RMW-01 |
| 計画 Issue | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 |
| 関連 | 開発計画 [`2026-11-07-00_development.md`](2026-11-07-00_development.md) §5「正式リリース 20.0.0」。[`docs/todo.md`](../todo.md) §4 (W1〜W29)、§1 (再生ボタンの直しを次の版で出す)。rcssmonitor の TODO [`docs/dev/todo.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/dev/todo.md) §2。rcssmonitor の 3D の計画 [`2026-11-11_3d-view.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-11_3d-view.md) §0.2、§5.9、§5.10。rcssmonitor の総合の計画 [`2026-11-22-00_v20-features.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-22-00_v20-features.md) U21、§A。rcssmonitor のアイコンの計画 [`2026-11-22-01_icon-redesign.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-22-01_icon-redesign.md)、リモートのログの計画 [`2026-11-22-02_remote-logs.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-22-02_remote-logs.md)。rcssmonitor への追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 (§5.4) |

## Phase と Issue

総合の計画書なので、作業の単位は章 (§A〜§G) にする (S6)。単独の計画書にする機能とリリースは、1 列目を「—」にした。

| Phase | 内容 | 実装の記録 | Issue |
|---|---|---|---|
| §A | 3D の小さな直し (§A。W12、W13、W19、W25、W26、W27。U7、U11、U14、U15、U20、U21) | A.7 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/10 |
| §B | 設定ダイアログと 3D の設定 (§B。W17、W18、W20、W22、W23。U10、U11、U13、U22〜U24) | B.7 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/11 |
| §C | 3D の見た目 (§C。W16、W21、W28。U9、U12、U16、U25〜U28) | C.7 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/12 |
| §D | 3D の操作とフォーカス点 (§D。W14、W15。U8、U29〜U31) | D.7 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/13 |
| §E | アイコンと配色 (§E。W1、W3。U3、U4、U32、U33) | E.7 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/14 |
| §F | ライブの時計 (§F。W24。U14) | F.7 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/15 |
| §G | ログを開けないときのエラーのダイアログ (§G。U34〜U38、S23、S24) | G.7 (2026-12-03) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/31 |
| §H | 観客席の最上段 (§H。W28 の直し。U43〜U45、S25) | H.7 (2026-12-06) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/67 |
| — | 単独の計画: ログの一覧 (§6.1。W2。U3。RMW-02、[`2026-12-03-00_log-browser.md`](2026-12-03-00_log-browser.md)) | — | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/25 |
| — | 単独の計画: 宙を飛ぶボールと遅延ライブ (§6.2。W7、W8。U5。RMW-03、[`2026-12-03-01_ball-flight-live-delay.md`](2026-12-03-01_ball-flight-live-delay.md)) | — | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36 |
| — | 単独の計画: 人型の動き (§6.3。W29。U17。RMW-06、[`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md)) | — | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/55 |
| — | プレリリース 20.0.0-beta.5 (§5.3。U1、U18) | 5.3.1 (2026-12-02) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/16 |
| — | プレリリース 20.0.0-beta.6 (§5.3。§B〜§G と W2。U39) | 5.3.2 (2026-12-03) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/33 |
| — | プレリリース 20.0.0-beta.7 (§5.3。W7、W8。U40〜U42) | 5.3.3 (2026-12-05) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/52 |
| — | プレリリース 20.0.0-beta.8 (§5.3。W29、W24、RMW-07、§H。U46) | 5.3.4 (2026-12-07) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/69 |

## 1. 目的と方針

### 目的

rcssmonitor (Qt 版) は、20.0.0 に向けて機能を足した。また、3D 表示を Web 版から移した後に、その 3D 表示を改善した。そのうち Web 版にまだないものを、Web 版に移す。Web 版は「機能は rcssmonitor になるべく準拠する」ことを方針にしている (開発計画 §1)。

### 方針

- **採否:** 項目ごとに採否 (入れる / 見送り / 未決) を決める。計画書の確定前に、§4 の表を一行ずつ検討して決める (U2)。
- **単位:**
  - 小さい項目は、設定やファイルの重なりでまとめて章 (§A〜§F) にする (S7)。
  - 大きい機能 (W2、W7 と W8、W29) は単独の計画書にする (§6)。
- **移し方:**
  - コードは共有しない。rcssmonitor の振る舞いと数値を、TypeScript で書き直す。
  - rcssmonitor の今の振る舞いを正とする (S3)。
  - rcssmonitor の単体テストの値を手本にする (S4)。
- **リリース:** 正式リリース 20.0.0 の前に、まとまりごとにプレリリースで出す (U1)。

## 2. 現状

### 2.1 Web 版 (develop `c99fbd5`)

- **版:** 20.0.0-beta.4 に、再生ボタンの直し (`a5d1605`) を足したもの。beta.4 の単一 HTML は 1.39 MB。
- **設定:**
  - 一覧は `src/options/settings.ts` の `SETTINGS` で、localStorage の `rcssmonitor-web.settings` に保存する。名前は rcssmonitor と同じで、URL パラメータでも指定できる。
  - 設定ダイアログ (`src/ui/dialogs/config-dialog.ts`) のタブは 6 つ: Show、Canvas、Color、Font、3D、Player Camera。
  - Default のボタンがあるのは Color、Font、3D、Player Camera。
- **3D:**
  - 描画は `src/view/render3d/` にあり、中心の `render3d.ts` は 1,935 行。
  - 人型は `figures/models/Mannequin.glb` (346 kB) を使う。動きは `figures/` の `figures.ts`、`gltf.ts`、`pose.ts` (合わせて約 840 行)。
- **テスト:**
  - 単体テストは 30 ファイル。
  - E2E テストは 7 ファイルで、3D の `view3d.spec.ts` には 24 テストがある。
  - E2E の `openApp()` は、URL で指定しなければ `shadows_3d=off` を付ける。

### 2.2 rcssmonitor (develop `70e9b72`)

- 総合の計画の F1〜F6 と 3D 表示を、develop に取り込んである。
- TODO の §2 に、Web 版へ移す候補 W1〜W29 がある。
- 3D の計画 §0.2 に、Web 版へ反映することの詳しい記録がある。
- 移植の元のソースは rcssmonitor の `src/` で、3D の描画は `src/view3d/` にある。

### 2.3 外部のサーバの CORS (2026-12-02 に確かめた)

W2 では、ログの一覧とログのファイルを、ブラウザから他のサイトに読みに行く。読めるかどうかは、サーバが `Access-Control-Allow-Origin` を返すかで決まる。

| サーバ | 確かめたもの | 結果 |
|---|---|---|
| `api.github.com` | Git Trees API | `Access-Control-Allow-Origin: *` |
| `raw.githubusercontent.com`、`media.githubusercontent.com` | ログのファイル (開発計画 §5「URL を指定してログを開く」) | `*` |
| `archive.robocup.info` | h5ai の一覧の応答 (ディレクトリへの POST) | `*` |
| `archive.robocup.info` | ログのファイル (`.rcg.gz`) | `*` |
| Apache、nginx の一般のサーバ | — | サーバの設定による |

## 3. 決定事項

### 3.1 ユーザの決定

| # | 決定 | 決めた日 |
|---|---|---|
| U1 | 移植は正式リリース 20.0.0 の前に行い、まとまりごとにプレリリース (20.0.0-beta.5〜) で出す | 2026-12-02 (計画の作成時) |
| U2 | 採否 (入れる / 見送り / 未決) は、計画書の確定前にまとめて決める。未決のまま残してもよい。既定値などの細部は、各章の初めに決める | 2026-12-02 (計画の作成時) |
| U3 | rcssmonitor の総合の計画の U21 を引き継ぐ。W1 (アイコン) と W2 (ログの一覧) は入れる。W4 (デスクトップから起動する)、W5 (審判の笛)、W6 (画像と動画の出力) は入れない | 2026-11-25 (rcssmonitor の総合の計画) |
| U4 | W3 (配色を選ぶ) は入れる。§E で W1 と一緒に行う | 2026-12-02 (計画のレビュー) |
| U5 | W7 (宙を飛ぶボール) と W8 (遅延ライブ) は入れる。どちらも既定はオフ。1 つの単独の計画書にし、§F の後に行う (§6.2) | 2026-12-02 (計画のレビュー) |
| U6 | W9 (人型パック) は未決とし、W29 の後で決める。そのときに、パックの置き場所 (開くたびに渡す、File System Access API、OPFS や IndexedDB に写す、URL から読む) とローダ (FBX、BVH、VRM) を検討する。→ 2026-12-05 に、人型の動きの計画 [`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md) で、rcssmonitor に同梱の人の体 (human のパック) と、同梱の BVH の読み込みは W29 で入れると決めた (その計画の D3、D4)。W9 に残るのは、ユーザのパックだけで使うもの (その計画の S1) | 2026-12-02 (計画のレビュー) |
| U7 | W12 (容量のバーを 0.15 m に) と W13 (キャッチの向きの制限。2D と 3D) は入れる。§A で行う | 2026-12-02 (計画のレビュー) |
| U8 | W14 (3D の操作を 2D にそろえる) と W15 (フォーカス点の表示。2D と 3D) は入れる。§D で行う | 2026-12-02 (計画のレビュー) |
| U9 | W16 (影の 3 択、既定は simple) は入れる。§C で行う。rcssmonitor の T13 で影を 1 つに絞ると決まれば、それに合わせる | 2026-12-02 (計画のレビュー) |
| U10 | W17 (要約と説明の行をツールチップへ) と W18 (3D のタブを 3 つに分ける) は入れる。§B で行う。タッチの端末で説明を読む方法は、§B の初めに決める | 2026-12-02 (計画のレビュー) |
| U11 | W19 (選手視点のキーパーの色) は入れ、§A で行う。W20 (`ball_size_3d`) は入れ、§B で行う。W20 で既定の 3D のボールが実寸 (今は半径 0.35 m) になることは、リリースノートに書く | 2026-12-02 (計画のレビュー) |
| U12 | W21 (リアルな芝) は入れる。§C で行う | 2026-12-02 (計画のレビュー) |
| U13 | W22 (FPS の表示) と W23 (なめらかな縁の切り替え) は入れる。§B で行う | 2026-12-02 (計画のレビュー) |
| U14 | W24 (ライブの時計) は入れ、§F で行う。遅れは 1 サイクルのままにし、2 サイクルにするかは W29 で決める。W25 (目の高さを身長の比に合わせる) は入れ、§A で行う。→ 2026-12-05 に、人型の動きの計画 [`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md) で、2 サイクル遅れにすると決めた (その計画の D5) | 2026-12-02 (計画のレビュー) |
| U15 | W26 (ボールの転がりと軌跡の切れ目) と W27 (精緻な影の高さを 4 m に) は入れる。§A で行う | 2026-12-02 (計画のレビュー) |
| U16 | W28 (観客席を作り直す) は入れる。§C で行う | 2026-12-02 (計画のレビュー) |
| U17 | W29 (人型の動きの改善) は入れる。単独の計画書にし、最後に行う (§6.3)。その計画書で Phase に分け、人の体を入れるか (単一 HTML の大きさ) などの範囲を決める。→ 2026-12-05 に、人型の動きの計画 [`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md) で決めた。Phase は 5 つ、人の体は最後の Phase で圧縮して入れる (単一 HTML は約 2.2 MB の見込み)、拡大倍率の設定 `figure_scale_3d` (既定 1.0) を足す (その計画の D3〜D8) | 2026-12-02 (計画のレビュー) |
| U18 | 順序は §5.1 の表のとおり (§A → §B → §C → §D → §E → §F → W2 → W7 と W8 → W29)。20.0.0-beta.5 は §A を取り込んだ後に、再生ボタンの直しと一緒に出す | 2026-12-02 (計画のレビュー) |
| U19 | W5 (審判の笛) は、この計画では入れない (U3 のまま)。技術的には作れるので、将来また検討する。`docs/todo.md` の §7 (対象外) から §3 (将来の拡張) へ移し、検討のメモを書いた | 2026-12-02 (計画のレビュー) |
| U20 | W13: キャッチの向きのパラメータ (`min_catch_angle`、`max_catch_angle`) がないログ (サーバ 17 より前) は、±180° (制限なし) として読む。rcssmonitor と同じ | 2026-12-02 (§A の初め) |
| U21 | W25: 選手視点の目の高さには、身長の比に加えて、人型の拡大倍率 (1.2) も掛ける。円柱の選手では掛けない。rcssmonitor と同じ | 2026-12-02 (§A の初め) |
| U22 | W23: なめらかな縁は、切り替えたときにレンダラ (canvas と WebGL の文脈) を作り直して切り替える (B.3 の案 1)。描き先に描いて写す案 2 は、three.js では描き先に色を線形のまま書くので、オンのときだけ半透明の重なり方が変わるため採らない。→ 2026-12-06 に計画 RMW-07 ([`2026-12-06-00_smooth-edges.md`](2026-12-06-00_smooth-edges.md) D1) で変えた: 文脈を作り直さず、次にページを開いたときから効かせる。切り替えのたびに文脈を作り直すことが、Linux で AMD の GPU を使う Chrome で GPU が止まるきっかけになったため (`docs/todo.md` §2) | 2026-12-02 (§B の初め) |
| U23 | W17: ツールチップのある項目の点線を、ラベルに加えて、チェックボックス、ラジオボタン、グループの見出しにも引く。rcssmonitor と同じ | 2026-12-02 (§B の初め) |
| U24 | W17: タッチの端末で説明を読めるように、設定ダイアログに説明を出す切り替え (Descriptions) を置く。オンにすると、各項目の下にツールチップの説明を出す。マウスのない端末 (`hover: none`) では最初からオンにする。Web 版だけの機能 | 2026-12-02 (§B の初め) |
| U25 | W16、W21: 保存してある古い値と URL パラメータのオンとオフは、新しい既定に寄せて読む。`shadows_3d` のオフは `off`、オンは `simple` (今のオンは影の地図 = `detailed` だが、新しい既定にする)。`grass_stripes_3d` のオンは `stripes`、オフは `plain` | 2026-12-02 (§C の初め) |
| U26 | W16: 簡易な影は、rcssmonitor と同じ式 (中心から 0.35 まで濃く、縁へ smoothstep で薄く) でぼかしの円を小さな絵に描き、それを貼った板を選手の数だけ、three.js の標準の材質で 1 回に並べて描く (C.3 の案のうち、板を並べる案) | 2026-12-02 (§C の初め) |
| U27 | W21: 芝のシェーダは、地面の今の材質に `onBeforeCompile` で式を差し込む (C.3 の案 1)。差し込む先の three.js の部品の名前が、three.js の材質のシェーダにあることを単体テストで確かめ、three.js を上げて壊れたら CI で気づけるようにする。ボールの模様 (`ball.ts`) にも同じテストを足す | 2026-12-02 (§C の初め) |
| U28 | W28: 観客席の段、座席、観客を、rcssmonitor の 2 倍の大きさにし、列を 16 から 8 に減らす (`stands.ts` の `CROWD_SCALE`)。rcssmonitor の観客は、高さ 0.42 m の段の面に収めて描くので実際の半分ほどで、実寸の 1.2 倍で描く選手に比べて小さすぎるため (rcssmonitor も同じ作り)。§C の中で倍率 1、1.6、2、2.4 を試作し、スクリーンショットで見比べて決めた。rcssmonitor と完全に同じ機能は目指さない。rcssmonitor には、ユーザが別に Issue を作る | 2026-12-02 (§C の実装の後) |
| U29 | W14: マウスの中ボタンのドラッグで寄せる・離す操作を残す。ほかのカメラからドラッグすると自由カメラになる。rcssmonitor と同じ (100 画素ごとに 5%) | 2026-12-02 (§D の初め) |
| U30 | W15: 3D で選んだ選手の目からフォーカス点へ引く線は、描いた頭の中心の高さ (円柱で 1.65 m、人型で 1.98 m) から引く。選手視点のカメラの目の高さ (W25) は使わない。rcssmonitor と同じ。人型の始点は U31 で改めた | 2026-12-02 (§D の初め) |
| U31 | W15: 人型 (マネキン) の線は、選手の真上の 1.98 m ではなく、描いた頭そのものの中心から引く。選手の真上では、頭が体の軸からずれた分 (立っていても 5 cm ほど)、後頭部や首の上から線が出て見え、違和感があるため。頭の骨とともに動くので、体を傾けても首を回しても頭の中心から出る。§D の中で直す | 2026-12-02 (§D の確かめのとき) |
| U32 | W1: Web 版にだけある 3D と Viewpoints のボタンのアイコンは、rcssmonitor の描き方 (16×16 の格子、`palette.txt` の色) で描き直す。暗い配色でも、ほかのアイコンと同じく色を置き換える | 2026-12-02 (§E の初め) |
| U33 | W1: favicon は、RoboCup のロゴを使わず、rcssmonitor のアプリのアイコンと同じモニタの枠に、ピッチを描いた絵にする。RoboCup のロゴの使い方の決まり (https://robocup.org/logo_guidelines) は、ロゴを使えるのをパートナーと参加チームに限り、メディアでの使用は事前に事務局に相談するよう求めていて、アイコンについては書いていないため | 2026-12-02 (§E の初め) |
| U34 | ログを開けないときのエラーのダイアログ (rcssmonitor のメッセージボックスと同じもの) を入れる。ログの一覧の計画 (RMW-02) を取り込んだ後に、この計画の章 §G として行う。ログの一覧の計画の確かめで、バイナリの rcg を開いたときに、読めないことがステータスバーにしか出ず気づきにくかったため | 2026-12-03 (RMW-02 の Phase 2 の確かめのとき) |
| U35 | §G: エラーのダイアログは、ログを開けないときすべてに出す。ファイルの中身を読めないとき (バイナリの rcg、壊れた gzip、空のファイルなど)、URL が正しくないとき、URL から読めないとき (HTTP の誤り、CORS、つながらない)。ログの一覧から開いたときと、URL パラメータ `log` で開いたときも同じ | 2026-12-03 (§G の作成時) |
| U36 | §G: エラーのダイアログを出しても、ステータスバーの今の文 (と Download のリンク) は残す。rcssmonitor はステータスバーを「Ready」に戻すが、ダイアログを閉じた後も何が起きたかがわかるように残す | 2026-12-03 (§G の作成時) |
| U37 | §G: URL から読めないときは、エラーのダイアログにも、URL を新しいタブで開くリンク (Download) を置く (ステータスバーに置くときと同じとき)。rcssmonitor のメッセージボックスにはない | 2026-12-03 (§G の作成時) |
| U38 | §G: 読めない形式のときの文に、読める形式の案内を足す。バイナリ (v1〜v3) では、rcssmonitor なら開けることも書く。ダイアログとステータスバーで同じ文にする | 2026-12-03 (§G の初め) |
| U39 | §G を取り込んだ後に、プレリリース 20.0.0-beta.6 を出す。beta.5 の後に develop に入った §B〜§F、ログの一覧 (W2、RMW-02)、§G を出す (§5.3 の「beta.6 から」の決め方による) | 2026-12-03 (§G の取り込みの後) |
| U40 | プレリリース 20.0.0-beta.7 を出す。beta.6 の後に develop に入った、宙を飛ぶボールと遅延ライブ (W7、W8、RMW-03) を出す。CI の高速化 (RMW-04) と開発用の依存パッケージの直し (RMW-05 の Phase 1) も入るが、配布物は変わらない。RMW-05 の Phase 2 (cross-spawn。2026-12-14 以降) は待たない | 2026-12-05 (RMW-05 の Phase 1 の取り込みの後) |
| U41 | リポジトリは個人の管理のままにし、rcsoccersim の Organization への移転は当面計画しない。正式リリース 20.0.0 は、rcssserver 20.0.0 のリリースの後に出す。README とリリースノートには、そのことだけを書く。開発計画 §5「正式リリース 20.0.0 (rcsoccersim の Organization へ移転した後)」の移転の前提を改める (開発計画は直さず、20.0.0 に取りかかるときの計画書で扱う)。`docs/release.md` の「リポジトリを移したとき」の節は、移すと決めたときのための手順として残し、今は計画していないと書き添える | 2026-12-05 (beta.7 の準備の途中) |
| U42 | Release ワークフローの E2E テストは、beta.7 では変えない (runner にブラウザとパッケージを入れるまま)。正式リリース 20.0.0 の前に、もう一度決める (`docs/todo.md` §2) | 2026-12-05 (beta.7 の準備の初め) |
| U43 | 観客席 (W28) の最上段の観客が、脚だけ描かれている (`docs/todo.md` §4.3) のを、この計画の章 §H で直す。計画 RMW-07 の後、プレリリース 20.0.0-beta.8 の前に行う | 2026-12-06 |
| U44 | §H: 最上段は床だけにする (座席と観客を描かない)。最上段の後ろに上半身を描いた壁を足す案は採らない | 2026-12-06 |
| U45 | §H: rcssmonitor も同じ作りなので、rcsoccersim/rcssmonitor に追従 Issue を作って知らせる | 2026-12-06 |
| U46 | プレリリース 20.0.0-beta.8 を出す。beta.7 の後に develop に入った、人型の動きと人の体、ライブの 3D の 2 サイクル遅れ (W29、W24、RMW-06)、次にページを開いたときから効く Smooth Edges と README の「Known issues」(RMW-07)、観客席の最上段の通路 (§H) を出す。Release ワークフローは変えない (U42 と同じ)。出した後に、rcssmonitor の追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 に、W29 が beta.8 に入ったことを知らせる | 2026-12-06 (出すこと)、2026-12-07 (beta.8 の準備の初め。Release ワークフローと知らせ) |

各項目の採否は、§4 の表を検討して決めたものから足す。

### 3.2 設計上の判断 (Claude)

| # | 判断 | 理由 |
|---|---|---|
| S1 | 機能の番号は、F ではなく rcssmonitor の TODO の W をそのまま使う | 両方の TODO と照らし合わせやすい |
| S2 | W10 (ドラッグで選手を動かす) と W11 (msg の一覧) は、この計画の対象外にする | rcssmonitor にない、Web 版そのものの拡張。`docs/todo.md` §3 にある |
| S3 | rcssmonitor の今の振る舞いを正とする。3D の計画 §0.2 の記述と今の rcssmonitor が違うときは、今の rcssmonitor に合わせる | §0.2 は書いた時点の記録で、その後の作業で変わったものがある (例: W14 の I キー。§D) |
| S4 | rcssmonitor の単体テストの値と場面を、Web 版の単体テストの手本にする | 同じ振る舞いであることを確かめられる |
| S5 | 2D と 3D で共通の計算は、共有のモジュール (`src/view/overlay-math.ts` など) に置く | CLAUDE.md の設計の規則 |
| S6 | 「Phase と Issue」の表の 1 列目には、章 (§A〜§F) を書く。章の Issue のタイトルは `[<計画 ID>] §<記号>: <名前>` にする | 総合の計画書の単位は章 (CLAUDE.md の「計画 ID と Issue のタイトル」) |
| S7 | 章は、設定とファイルが重なるものでまとめる。§B は設定ダイアログ、§C は 3D の見た目、§D は 3D の操作 | 同じファイルを何度も直さない。テストをまとめられる |
| S8 | 新しい設定の名前は rcssmonitor と同じにする (`ball_size_3d`、`fps_3d`、`antialias_3d`、`show_all_focus_points`、`ui_color_scheme` など) | 今の設定の決まり (`settings.ts`) |
| S9 | 設定ダイアログのグループのツールチップは、グループの見出し (`legend`) に付ける。rcssmonitor はグループの枠全体に付ける | 枠全体 (`fieldset`) に付けると、項目の間のすき間でもグループの説明が出る (Qt も同じ)。点線を引く見出しに限り、点線のある所にだけツールチップがあるようにする |
| S10 | Descriptions (U24) のオンとオフは保存しない。既定は、マウスのない端末 (`hover: none`) でオン、それ以外でオフ | 端末ごとの使い勝手の切り替えで、rcssmonitor の設定にない。URL や設定ファイルで渡す必要がない |
| S11 | なめらかな縁を切り替えて WebGL の文脈を作れなかったときは、前のレンダラのまま描き続け、設定を元に戻し、ステータスバーに理由を出す | 3D 表示を開けなかったときの扱い (2D のままにして理由を出す) にそろえる。CI のヘッドレスの Firefox は、ときどき文脈を作れない |
| S12 | 観客席は、rcssmonitor の自前のシェーダ (`stand.frag`) を移さず、three.js の `MeshLambertMaterial` で、シーンの光 (半球、環境、太陽) で照らす | Web 版のほかの立体 (選手、ゴール) と同じ光で照らすため。rcssmonitor の `stand.frag` も「立体と同じ光」を目指している |
| S13 | 観客の柄を決める 64 ビットのハッシュ (rcssmonitor の `mix()`) は、32 ビットの組 (上位と下位) で計算する。単体テストで BigInt の計算と照らし合わせる | BigInt では、4 か所の絵を描き直すのに数百 ms かかる見込み。32 ビットの組なら、1 か所 5〜17 ms で描ける |
| S14 | リアルな芝のシェーダは、テクスチャの色を sRGB に直してから係数を掛け、線形に戻す (three.js の `sRGBTransferOETF()` と `sRGBTransferEOTF()`) | rcssmonitor は色空間を扱わず、テクスチャの sRGB の値に係数を掛ける。three.js は線形の値で計算するので、そのまま掛けると明暗の幅が変わる |
| S15 | 影と芝のモードの一覧 (`SHADOW_MODES`、`GRASS_MODES`) と、簡易な影の楕円の計算は、three.js に依存しない `scene-math.ts` に置く。古い設定の名前と値は、設定の表 (`settings.ts`) で読み替え、古い名前では保存しない | 設定 (`settings.ts`) が three.js を読み込まないようにするため。保存した値と URL パラメータが同じ読み替えを通るようにするため |
| S16 | 3D の上のホイールは、OrbitControls の寄せる操作を止めず (`enableZoom` は中ボタンのドラッグも止める)、ホイールの出来事だけを OrbitControls に届かないようにする (`stopImmediatePropagation()`)。フレームの進め戻しは、2D と同じ `app.ts` の処理に任せる | 中ボタンのドラッグで寄せる操作を残す (U29) ため |
| S17 | 3D のカメラの倍率の計算 (`dollyPose()`、`zoomCamera()`、`topView()`) は、three.js に依存しない `cameras.ts` に置く。Z、X、Ctrl+Z は、`I` キーと同じく、3D のときだけウィンドウのキー (`handleWindowKey()`) として扱い、2D では今までどおり 2D の倍率を変える | 単体テストで rcssmonitor の `test_cameras_3d` の場面を確かめるため。2D と 3D でキーの意味を切り替える所を 1 つにするため |
| S18 | 3D の注視点は、rcssmonitor と同じく、視野の幅がわかる選手 (`viewWidth > 0`) だけに描く。2D は注視点の距離だけを見る (rcssmonitor と同じ) | rcssmonitor の 3D は `hasView()` を、2D は `focusDist()` だけを見ている |
| S19 | ページの色は、CSS の `light-dark(明るい色, 暗い色)` で 1 か所に書き、ルートの `color-scheme` で切り替える。システムに従うときは `light dark`、選んだときは `data-theme` の属性で `light` か `dark` にする | 明るい配色と暗い配色の色を 2 か所 (`prefers-color-scheme` と `data-theme`) に重ねて書かずに済む。`color-scheme` は、入力欄やスクロールバーなどのブラウザの部品の配色も決めるので、E.2 の「ブラウザの部品」も同時に満たす。`light-dark()` は Chrome 123、Firefox 120、Safari 17.5 から使える |
| S20 | ツールバーのアイコンは、rcssmonitor の SVG を明るい色のまま `icons.ts` に持ち、暗い配色では `palette.txt` の対応で色を置き換えた文字列を作る (rcssmonitor の `generate.sh` と同じ)。ツールバーは、見せている配色が変わったときだけアイコンを描き直す | SVG の色を CSS の変数にすると、元の SVG ファイルと形が変わり、rcssmonitor の絵との比べやすさがなくなる。描き直しを配色の変化に限るのは、再生ボタンの直し (`a5d1605`) と同じく、押している間にアイコンを差し替えないため |
| S21 | favicon は SVG だけにし、`index.html` から `?inline` で参照して、分割ビルドと単一 HTML の両方に data URI で埋め込む | 単一 HTML は file:// で 1 つのファイルとして開くので、別のファイルにできない (`?inline` がないと、単一 HTML でも別のファイルになった)。SVG の favicon は Chrome と Firefox で使える (Safari での表示は確かめていない)。1.3 KB で小さい |
| S22 | ライブの時計は、描画の中の時刻 (`performance.now()`) ではなく、画面のフレームの時刻 (`requestAnimationFrame` の時刻) で進め、新しいフレームが届いた時刻も同じ時刻で測る | 描画に時間がかかる (ソフトウェア描画で 20 ms ほど) と、描画の中の時刻は画面のフレームの時刻からずれる。描画の中の時刻で進めると、16.7 ms の間隔でも 33.3 ms の間隔でも同じだけ進み、跳びが減らなかった (F.7)。今の作りも、補間に描画の中の時刻を、届いた時刻に画面のフレームの時刻を使っていて、跳びの一因になっていた |
| S23 | §G: エラーのダイアログは、About と同じモーダルの `<dialog>` (OK だけ) にする。題名は rcssmonitor と同じく、ファイルを読めないときは「Error」、URL のときは「Open Game Log from URL」。本文は、ステータスバーと同じ文 (ログの名前と理由) にする | 題名を rcssmonitor にそろえる。rcssmonitor の本文 (`Failed to read [ファイル]`) は理由を書かないが、Web 版の文は理由まで書くので、そのまま使う。ステータスバーとダイアログで文がずれない |
| S24 | §G: エラーのダイアログは 1 度に 1 つにする。開いている間に次の失敗があれば、前のダイアログを閉じてから出す | 失敗が続いても、閉じるダイアログが積み重ならない |
| S25 | §H: 最上段の帯は、絵の中で、踏み面の色だけで塗る (座席、観客、通路の階段、出入口を描かない)。スタンドの形 (段の数、高さ 7.08 m、奥行き) は変えない。ほかの段の観客は、今と同じ並びと色のまま | 最上段がスタンドの後ろの端の通路に見える。階段は、その手前の段で通路の高さまで上がっている。形を変えないので、スタンドの中のカメラの判定や影に関わらない。観客の並びは段ごとのハッシュで決まるので、最上段を描かなくてもほかの段は変わらない |

### 3.3 章の初めに決めること

詳しくは各章の「X.3 章の初めに決めること」に書いた。

- §A:
  - キャッチの向きのパラメータがないログの扱い。
  - 目の高さに人型の拡大倍率 (1.2) を掛けるか。
- §B:
  - なめらかな縁を切り替える作り方。→ レンダラを作り直す (U22)。
  - チェックボックスとラジオボタンにも点線を引くか。→ 引く (U23)。
  - タッチの端末で説明を読む方法。→ 説明を出す切り替え (U24)。
- §C:
  - 保存してある `shadows_3d` と `grass_stripes_3d` (どちらも真偽値) の移し方。→ 新しい既定に寄せる (U25)。
  - 簡易な影の描き方。→ ぼかしの絵を貼った板 (U26)。
  - 芝のシェーダの作り方。→ 今の材質に式を足し、名前をテストで確かめる (U27)。
- §D:
  - マウスの中ボタンのドラッグで寄せる操作を残すか。→ 残す (U29)。
  - 3D の目の高さからの線に、W25 の目の高さを使うか。→ 描いた頭の中心から引く (U30)。
- §E:
  - Web 版にだけあるアイコン (3D、Viewpoints) の描き方。→ rcssmonitor の描き方で描き直す (U32)。
  - favicon に RoboCup のロゴを使うか。→ 使わず、モニタの枠にピッチを描く (U33)。
- §F:
  - 2 サイクル遅れにするか。→ 1 サイクルのまま。W29 で決める (F.2 のとおり。F.7 に測った値)。→ 2026-12-05 に、W29 で 2 サイクルにすると決めた (U14)。
  - カクつきが見えなかったときも、時計を入れるか。→ 今の作りで、3D の描く時刻の跳びが測れたので、この問いは起きなかった。時計を入れた (F.7)。
- §G:
  - 読めない形式 (バイナリの rcg v1〜v3) のときの文に、読める形式の案内を足すか。→ 足す。バイナリでは、rcssmonitor なら開けることも書く (U38)。
- §H:
  - なし (直し方は U44 で決めた)。

## 4. 機能の一覧

rcssmonitor の TODO §2 の W1〜W29 のうち、Web 版に入れるかを検討する項目。

- **入れないと決まっているもの:** W4〜W6 は入れない (U3)。W10 と W11 はこの計画の対象外 (S2)。
- **規模:** Web 版での見込み。
- **勧め:** Claude の勧め。
- **決定:** 検討して決めたら書く。

| W | 内容 | Web 版の今 | 規模 | 勧め | 章 | 決定 |
|---|---|---|---|---|---|---|
| W1 | アイコン 15 個 (明るい配色用と暗い配色用) と、アプリのアイコン (favicon) | 自前の SVG 16 個 (`currentColor`)。favicon はない | 中 | 入れる。RoboCup のロゴの扱いは §E の初めに決める | §E | 入れる (U3) |
| W2 | ログの一覧 (GitHub、h5ai、Apache / nginx。出どころの追加と削除、絞り込み、キャッシュ) | URL から開く機能だけ (`src/io/fetch-log.ts`) | 大 (rcssmonitor で約 4,800 行) | 入れる。GitHub と archive.robocup.info はブラウザから読める (§2.3) | §6.1 | 入れる (U3) |
| W3 | 配色を選ぶ (System / Light / Dark) | OS に従う (`prefers-color-scheme`) | 小 | 入れる。アイコンの明暗と一緒に切り替える | §E | 入れる (U4) |
| W7 | 宙を飛ぶボール (既定はオフ) | ボールの高さ (`ball.z`) を受け取って描けるだけ | 中 (約 1,000 行。GL に依存しない) | 入れる。W8 と一緒に単独の計画書にし、後半に回す | §6.2 | 入れる (U5) |
| W8 | 遅延ライブ (1〜7 秒) | 1 サイクル遅れで固定 | 中 | 入れる (W7 と一緒) | §6.2 | 入れる (U5) |
| W9 | 人型パック (glTF、VRM、FBX、BVH) | ない | 大 | 未決。W29 の後で決める | — | 未決 (U6) |
| W12 | スタミナ容量のバーを 0.15 m に太くする | 0.1 m | 小 | 入れる | §A | 入れる (U7) |
| W13 | キャッチ範囲に、キャッチの向きの制限を反映する (2D と 3D) | 円で描く。`min_catch_angle` と `max_catch_angle` は既定値にあるが、使っていない | 小〜中 | 入れる | §A | 入れる (U7) |
| W14 | 3D の操作を 2D にそろえる (ホイールでフレームを進め戻し、Z / X でカメラを寄せる・離す) | 3D ではホイールでカメラが寄る。Z / X は 2D の倍率しか変えない | 中 | 入れる | §D | 入れる (U8) |
| W15 | フォーカス点の表示 (誤差が同じになる線、照準とスポットライト、全員のフォーカス点) | 選手からの線と円だけ | 中 | 入れる | §D | 入れる (U8) |
| W16 | 影を `off` / `simple` / `detailed` の 3 択にし、既定を `simple` にする | オンとオフだけ (オンは影の地図) | 中 | 入れる。rcssmonitor の T13 で影を 1 つに絞ると決まれば、それに合わせる | §C | 入れる (U9) |
| W17 | 設定ダイアログの要約と説明の行をツールチップへ移す | 3D と Player Camera のタブに、要約と説明の行がある | 小 | 入れる | §B | 入れる (U10) |
| W18 | 3D のタブを 3 つ (3D、Players & Ball、Camera) に分け、Default をタブごとにする | 3D と Player Camera の 2 つ | 小〜中 | 入れる | §B | 入れる (U10) |
| W19 | 選手視点で、背番号の見えないキーパーをフィールドプレイヤーの色にする | キーパーの色のまま、灰色へ薄れる | 小 | 入れる | §A | 入れる (U11) |
| W20 | ボールの大きさを 2D と 3D で別にする (`ball_size_3d`) | 2D と 3D で `ball_size` (既定 0.35 m) を共有する | 小 | 入れる | §B | 入れる (U11) |
| W21 | リアルな芝 (`plain` / `stripes` / `realistic`) | 縞のあり・なしだけ | 中 (シェーダが要る) | 未決。rcssmonitor の T13 (価値の低い描画の機能の見直し。リアルな芝が候補) の結論を待つ | §C | 入れる (U12) |
| W22 | FPS の表示 (`fps_3d`) | ない | 小 | 入れる。GPU の時間は、タイマーの拡張が使えるときだけ出す | §B | 入れる (U13) |
| W23 | なめらかな縁の切り替え (`antialias_3d`) | いつもオン | 中 (WebGL では、作った後に切り替えられない) | 入れる | §B | 入れる (U13) |
| W24 | ライブの時計 (描く時刻が、届いた時刻の決める時刻に時定数 3 サイクルで追いつく) | 届いた時刻から測り直す | 小 | 入れる。先にカクつきがあるかを確かめる | §F | 入れる (U14) |
| W25 | 選手視点の目の高さを、選手の身長に合わせる | 1.65 m で固定 | 小 | 入れる。身長の比までにし、拡大倍率の設定は W29 で扱う | §A | 入れる (U14) |
| W26 | ボールの転がりと軌跡を、補間と同じ規則で切る | 5 m の置き直しだけを見る | 小 | 入れる | §A | 入れる (U15) |
| W27 | 精緻な影が覆う高さを 4 m にする | 3 m | 小 | 入れる | §A | 入れる (U15) |
| W28 | 観客席を作り直す (4 か所のスタンド、閉じた立体、人の並びと色) | タッチライン沿いの 2 か所だけ。同じ柄の繰り返し | 中〜大 (rcssmonitor で約 630 行) | 入れる | §C | 入れる (U16) |
| W29 | 人型の動きの改善 | 約 840 行 | 大 (rcssmonitor で約 5,400 行、素材 2.3 MB) | 入れる。単独の計画書にし、最後に回す | §6.3 | 入れる (U17) |
| — | ログを開けないときのエラーのダイアログ (rcssmonitor のメッセージボックス。W の番号はない。2026-12-03 に足した) | ステータスバーに出すだけ | 小 | 入れる | §G | 入れる (U34) |
| — | 観客席の最上段を床だけにする (W28 の直し。W の番号はない。2026-12-06 に足した) | 最上段の観客は脚だけ (蹴上げがない) | 小 | 入れる | §H | 入れる (U43、U44) |

## 5. 順序とブランチ

### 5.1 順序 (U18)

| 順 | 単位 | 理由 |
|---|---|---|
| 1 | §A 3D の小さな直し | 小さく、ほかに依存しない。早くベータで出せる |
| 2 | §B 設定ダイアログと 3D の設定 | §C、§D、単独の計画の設定の置き場所になる |
| 3 | §C 3D の見た目 | §B のタブに設定を置く |
| 4 | §D 3D の操作とフォーカス点 | |
| 5 | §E アイコンと配色 | W8 (遅延ライブ) のボタンのアイコンもここで描く |
| 6 | §F ライブの時計 | W8 と W29 の土台になる |
| 7 | §6.1 ログの一覧 (W2) | 大きく、3D と重ならない。§E の後ならどこでもよい |
| 8 | §6.2 宙を飛ぶボールと遅延ライブ (W7、W8) | §F の時計の上に作る |
| 9 | §6.3 人型の動き (W29) | 最も大きい。W9 は、その後で決める |

§G (ログを開けないときのエラーのダイアログ) は、2026-12-03 に足した。§6.1 (W2) を取り込んだ後、§6.2 の前に行う (U34)。

§H (観客席の最上段) は、2026-12-06 に足した。計画 RMW-07 (Smooth Edges) を取り込んだ後、プレリリース 20.0.0-beta.8 の前に行う (U43)。

### 5.2 ブランチと取り込み

- **計画書のブランチ:** 計画書と `docs/todo.md` は、develop から切った `docs/desktop-port-plan` (案) でコミットする。PR で develop に取り込む (前例は `docs/plan-reorg`)。
- **章のブランチ:** 各章は、develop から切った `feature/*` (例 `feature/3d-small-fixes`) で行う。ブランチはユーザが GitHub で作る。
- **取り込み:** 章ごとに PR を作り、Squash Merge で develop に取り込む。章の実装の記録 (X.7) は、実装と同じコミットに含める。
- **単独の計画書:** 着手するときに作り、その計画のブランチで進める。
- **プレリリース:** 版とリリースノートは、develop から切った `feature/release-X.Y.Z` でコミットし、PR で develop に取り込む。develop には直接コミットしない (2026-12-03、beta.6 から。`docs/release.md`)。

### 5.3 プレリリース

- **beta.5:** §A を取り込んだ後に出す (U18)。develop にある再生ボタンの直し (`docs/todo.md` §1) も一緒に出す。手順は `docs/release.md` に従い、タグはユーザが付ける。
- **beta.6 から:** 章を取り込むたびに、出すかをユーザが決める。決めたら、ここと「Phase と Issue」の表に足す。
- **beta.6:** §G を取り込んだ後に出す (U39)。§B〜§F、ログの一覧 (W2)、§G が入る。準備は 5.3.2。
- **beta.7:** RMW-05 の Phase 1 を取り込んだ後に出す (U40)。宙を飛ぶボールと遅延ライブ (W7、W8) が入る。準備は 5.3.3。
- **beta.8:** §H を取り込んだ後に出す (U46)。人型の動きと人の体 (W29、RMW-06)、ライブの 3D の 2 サイクル遅れ (W24)、Smooth Edges (RMW-07)、観客席の最上段 (§H) が入る。準備は 5.3.4。
- **20.0.0:** 正式リリース 20.0.0 は開発計画 §5 で行う。この計画で入れると決めた項目が済んでから出す (U1)。rcssserver 20.0.0 のリリースの後に出し、リポジトリは移さない (U41)。

#### 5.3.1 20.0.0-beta.5 の準備 (2026-12-02)

§A を develop に取り込んだ後に、`docs/release.md` の手順 1〜2 を develop で行った。

- **版:** `npm version 20.0.0-beta.5 --no-git-tag-version` で、`package.json` と `package-lock.json` の版を 20.0.0-beta.5 にした。
- **リリースノート:** `docs/release-notes/v20.0.0-beta.5.md` を書いた (英語)。beta.4 と同じ形で、次を書いた。
  - rcssmonitor 20 からの 6 つの変更 (§A の W13、W19、W25、W12、W26、W27)。
  - 再生ボタンの直し (`a5d1605`。beta.4 のタグの後に develop に入れたもの)。
  - 確かめた範囲は、Linux のヘッドレスの Chrome と Firefox (ログと擬似サーバ) と、ユーザの手での確認。asio 版の rcssserver にはつないでいないので、そう書かなかった。
- **README:** 「Beta.」の行の版を 20.0.0-beta.5 にした。ほかの説明は、§A の後も合っている。
- **TODO:** `docs/todo.md` §1 の、再生ボタンの直しを次の版で出す項目を片付けた。
- **この後:** コミットして develop に push し、CI を確かめる。develop を main に通常の merge で取り込み、main の CI を確かめてから、ユーザがタグ `v20.0.0-beta.5` を付けて push する (`docs/release.md` の手順 3〜5)。

#### 5.3.2 20.0.0-beta.6 の準備 (2026-12-03)

§G を develop (`9f10ab5`) に取り込んだ後に、`docs/release.md` の手順 1〜2 を、develop から切った `feature/release-20.0.0-beta.6` で行った。beta.5 は develop に直接コミットしたが、develop には直接コミットしない決まりなので、ブランチと PR で進める。`docs/release.md` の手順 1 と 3 も、そのように直した。

- **版:** `npm version 20.0.0-beta.6 --no-git-tag-version` で、`package.json` と `package-lock.json` の版を 20.0.0-beta.6 にした。
- **リリースノート:** `docs/release-notes/v20.0.0-beta.6.md` を書いた (英語)。beta.5 と同じ形で、次を書いた。
  - 新しいもの: ログの一覧 (W2。出どころ、読み方、CORS の要件、絞り込み)、ログを開けないときのエラーのダイアログ (§G)、ツールバーのアイコンと favicon (W1)、UI の配色 (W3)、注視点 (W15)。
  - 変わったもの: 設定ダイアログの 3D のタブを 3 つに (W17、W18)、3D のボールの大きさと既定の実寸 (W20。U11 のとおりリリースノートに書いた)、FPS となめらかな縁 (W22、W23)、影と芝の 3 択 (W16、W21)、観客席 (W28。rcssmonitor の 2 倍の大きさ)、3D のホイールと Z / X (W14)、ライブの時計 (W24)、前の版の設定の読み替え。
  - 入れていないもの: beta.5 の一覧に、rcssmonitor 20 が URL から開く機能に足したもの (D5) を足した。
  - 確かめた範囲: ヘッドレスの Chrome と Firefox (ログ、擬似サーバ、GitHub と Web サーバの代わり) と、ユーザの手での確認 (RoboCup2026、archive.robocup.info、もう 1 つの Web サーバの実際の一覧)。まだ確かめていないものに、Ctrl+Shift+B の横取りを足した。
  - 既知の制限: GPU が一度止まったこと (`docs/todo.md` §2) を、起きた条件とともに書いた。
- **README:** 「Beta.」の行の版を 20.0.0-beta.6 にした。冒頭の機能の一覧に、ログを URL とログの一覧からも開けることを足した。ほかの説明は、各章で直してある。
- **`docs/parity.md`:** 各章で直してあり、beta.6 で足すことはなかった。
- **`docs/release.md`:** 手順 1 を、develop から切った `feature/release-X.Y.Z` で行うように直した (develop と main には直接コミットしない。`feature/` の下にするのは、push で CI を動かすため)。手順 3 の取り込みを、手元の `git merge` と `git push` から、GitHub の PR に直した (リリースのブランチは develop に Squash Merge、develop は main に通常の merge)。
- **この後:** コミットして `feature/release-20.0.0-beta.6` に push し、CI を確かめる。PR で develop に取り込む (Squash Merge)。その後、develop を main に取り込む PR (通常の merge) を作り、main の CI を確かめてから、ユーザがタグ `v20.0.0-beta.6` を付けて push する (`docs/release.md` の手順 3〜5)。

#### 5.3.3 20.0.0-beta.7 の準備 (2026-12-05)

RMW-05 の Phase 1 を develop (`4c5398a`) に取り込んだ後に、`docs/release.md` の手順 1〜2 を、develop から切った `feature/release-20.0.0-beta.7` で行った。

- **入るもの:** beta.6 (`v20.0.0-beta.6`) の後に develop に入ったもののうち、使う人に見えるのは、宙を飛ぶボールと遅延ライブ (W7、W8。RMW-03、[`2026-12-03-01_ball-flight-live-delay.md`](2026-12-03-01_ball-flight-live-delay.md))。CI の高速化 (RMW-04) と開発用の依存パッケージの直し (RMW-05 の Phase 1) は、配布物を変えていない (RMW-05 では、ビルドの出力が上げる前とバイトまで同じことを確かめた)。
- **版:** `npm version 20.0.0-beta.7 --no-git-tag-version` で、`package.json` と `package-lock.json` の版を 20.0.0-beta.7 にした (3 か所だけが変わった)。
- **リリースノート:** `docs/release-notes/v20.0.0-beta.7.md` を書いた (英語)。beta.6 と同じ形で、次を書いた。
  - 新しいもの: 3D で宙を飛ぶボール (設定、浮かせる理由、止めても戻しても同じ見た目、影と軌跡、サーバの高さのあるログ、考えの出典)、遅延ライブ (切り替える所、秒数と URL、`LIVE -3.0 s`、待ちと接続が切れたとき、審判の操作の知らせ、フレームが途切れたときの 3D)、遅延ライブで飛ぶボール。
  - 変わったもの: Change Playmode を、選んだときのボールから始めること。遅延ライブでは最新のフレームのボールから始めること (rcssmonitor と違う所)。
  - 入れていないもの: beta.6 の一覧に、キーパーの高低のキャッチ (W29 で入れる) を足した。
  - 既知の制限と確かめた範囲: 確かめた範囲を、全長の試合ログと 3 秒遅らせた擬似サーバのライブでの手の確認、rcssmonitor のコードとの照らし合わせ (10 本のログで、ログの再生と遅延ライブ 1〜3 秒) に直した。まだ確かめていないものは beta.6 と同じ。
  - 正式リリースの文は、U41 のとおり「The stable 20.0.0 will be released after rcssserver 20.0.0.」だけにした。
- **README:** 「Beta.」の行の版を 20.0.0-beta.7 にし、正式リリースの文を U41 のとおりに直した。宙を飛ぶボールと遅延ライブの説明は、RMW-03 で書いてある。冒頭の「It adds a 3D view of the game (not in rcssmonitor)」は、リリース済みの rcssmonitor (19.0.1) に 3D がないので、そのままにした。rcssmonitor 20 が出るときに直す。
- **`docs/parity.md`:** RMW-03 で直してあり、beta.7 で足すことはなかった。
- **`docs/release.md`:** 「リポジトリを移したとき」の節に、今は移すことを計画していないことを書き添えた (U41)。
- **Release ワークフロー:** 変えない (U42)。これまでの 5 回 (beta.2〜beta.6) は 2.7〜5.3 分で終わった。`docs/todo.md` の §1 の項目を片付け、20.0.0 の前にもう一度決める項目を §2 に足した。
- **rcssmonitor への知らせ:** 追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 に、W29 を除いて、採用した項目がすべて片付いたことを、入ったベータとあわせてコメントで知らせる。beta.7 を出した後に書き込む (ユーザの了承を受けた)。
- **この後:** コミットして `feature/release-20.0.0-beta.7` に push し、CI を確かめる。PR で develop に取り込む (Squash Merge)。その後、develop を main に取り込む PR (通常の merge) を作り、main の CI を確かめてから、ユーザがタグ `v20.0.0-beta.7` を付けて push する (`docs/release.md` の手順 3〜5)。

#### 5.3.4 20.0.0-beta.8 の準備 (2026-12-07)

§H を develop (`a82aa37`) に取り込んだ後に、`docs/release.md` の手順 1〜2 を、develop から切った `feature/release-20.0.0-beta.8` で行った。

- **入るもの:** beta.7 (`v20.0.0-beta.7`) の後に develop に入ったもの。
  - 人型の動きと人の体 (W29)、ライブの 3D の 2 サイクル遅れ (W24) (RMW-06、[`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md))。
  - 次にページを開いたときから効く Smooth Edges と、README の「Known issues」(RMW-07、[`2026-12-06-00_smooth-edges.md`](2026-12-06-00_smooth-edges.md))。この計画の外の計画。
  - 観客席の最上段の通路 (§H)。
- **版:** `npm version 20.0.0-beta.8 --no-git-tag-version` で、`package.json` と `package-lock.json` の版を 20.0.0-beta.8 にした (3 か所だけが変わった)。
- **リリースノート:** `docs/release-notes/v20.0.0-beta.8.md` を書いた (英語)。beta.7 と同じ形で、次を書いた。
  - 新しいもの (rcssmonitor 20 と同じ): 人型の動き (歩きと走り、後ろと横、傾き、向き変え、動作の瞬間とキックの種類と足、スライディングと起き上がり、指差し、首、キーパーの高低のキャッチ、同じフレームなら同じ姿勢)、人の体 (`player_model_3d=human`、ユニフォーム、選手ごとの見た目、`figure_bodies_3d`、選手視点での標準の見た目)、素材の出典。
  - 変わったもの (rcssmonitor 20 と同じ): 人型が既定で実物大になり、前 (1.2 倍で固定) より小さくなること (RMW-06 の D6 のとおり、リリースノートに書いた)。大きくする `figure_scale_3d` (Figure Scale)。前の版の `figure` は、保存した設定でも URL でも `mannequin` として読むこと。ライブの 3D の 2 サイクル遅れ。
  - 変わったもの (Web 版だけ): Smooth Edges は次にページを開いたときから効くこと (そのページでまだ 3D にしていなければ、初めて 3D にしたときから)。観客席の最上段は通路にしたこと。
  - 入れていないもの: beta.7 の「キーパーの高低のキャッチは人型の新しい動きと一緒に入る」を消した。rcssmonitor 20 の人型パック (W9) が入っていないことを足した (今後どうするかは書いていない)。
  - 既知の制限と確かめた範囲: GPU の項目を、Linux で AMD の GPU を使う Chrome の問題と回避策 (README の「Known issues」と同じ) に書き直した。描く速さに、人の体 22 体の GPU の時間 (内蔵 GPU、2480×1395、影なしで約 3 ms。RMW-06 の 2.3) と、4K の画面と内蔵 GPU では Smooth Edges を切り、芝を Realistic 以外にするのが最も効くこと (RMW-07 の 4.1.2) を足した。単一 HTML が約 2.2 MB になったこと (beta.7 は 1,476,981 バイト) を足した。確かめた範囲に、人型を rcssmonitor のコードと照らし合わせたこと (姿勢 3,927 通りなど。RMW-06) を足した。まだ確かめていないものは beta.7 と同じ。
- **README:** 「Beta.」の行の版を 20.0.0-beta.8 にした。人型、Smooth Edges、観客席の説明は、各計画で直してある。
- **`docs/parity.md`:** 観客席の行の、観客を 2 倍にした理由 (U28) に、「実寸の 1.2 倍の選手」とあったのを、決めたときの選手の大きさとして書き直した (今は既定で実物大)。`src/view/render3d/stands.ts` の `CROWD_SCALE` の説明も同じように直した (コメントだけ)。
- **Release ワークフロー:** 変えない (U46)。
- **rcssmonitor への知らせ:** beta.8 を出した後に、追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 に、W29 が 20.0.0-beta.8 に入ったことをコメントで知らせる (U46)。
- **この後:** コミットして `feature/release-20.0.0-beta.8` に push し、CI を確かめる。PR で develop に取り込む (Squash Merge)。その後、develop を main に取り込む PR (通常の merge) を作り、main の CI を確かめてから、ユーザがタグ `v20.0.0-beta.8` を付けて push する (`docs/release.md` の手順 3〜5)。

### 5.4 他のリポジトリ

- この計画で、rcssmonitor のコードは変えない。
- rcssmonitor の TODO §2 の状態 (未決、完了など) は、Web 版の採否と作業に合わせて直す必要がある。3D の計画 §0.2 は「web 版を直したら todo.md の状態を完了にする」としている。
- そこで、計画の確定時に、rcsoccersim/rcssmonitor に追従 Issue を作った: https://github.com/rcsoccersim/rcssmonitor/issues/81
  - Issue は英語で書いた (rcssmonitor の規則)。
  - タイトル: `[RMW-01] Follow-up: Update the status of W1–W29 in docs/dev/todo.md`
  - 独立した追従なので、この計画の計画 Issue (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9) に blocked by を付けた。採否は今すぐ反映でき、完了は Web 版で片付けるたびに付けてもらう。
  - 本文には、採否の結果に加え、調べて気づいた次の 2 点を書いた。
    - 総合の計画の U21 は「W1〜W11」と書くが、TODO の §2 は W29 まである。
    - 3D の計画 §0.2 の W14 は「I で戻す」と書くが、今の rcssmonitor は I をピッチ脇の視点にしている。
- §H の観客席の最上段も、rcssmonitor (develop `d68ce41`、`src/view3d/stands_3d.cpp`) は同じ作りなので、追従 Issue を作って知らせた (U45): https://github.com/rcsoccersim/rcssmonitor/issues/89
  - Issue は英語で書いた (rcssmonitor の規則)。
  - タイトル: `[RMW-01] Follow-up: The top row of the stands shows only the crowd's legs`
  - 独立した追従なので、§H の Issue (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/67) に blocked by を付けた。
  - 本文には、原因 (段のループと `top()`)、Web 版の直し方 (最上段を床だけにする)、もう 1 つの案 (最上段の後ろに上半身を描いた蹴上げを足す) を書いた。

## §A 3D の小さな直し

W12、W13、W19、W25、W26、W27。どれも小さく、互いに独立している。W13 だけは 2D にも効く。

### A.1 現状と移植の元

| W | Web 版 | rcssmonitor |
|---|---|---|
| W12 | `render3d.ts` の `BAR.capacity` = 0.1 m | `src/view3d/scene_builder.h` の `BAR_CAPACITY` = 0.15 m。ほかの値 (幅 1.4、スタミナ 0.2、間 0.08、枠 0.03、`BAR_LIFT` 0.45) は Web 版と同じ |
| W13 | 計算は `overlay-math.ts` の `catchAreaRadii()`。描くのは 2D の `render2d/player-painter.ts` の `drawCatchArea()` と、3D の `render3d/overlays.ts`。どれも全周の円。`core/param-defaults.ts` の `min_catch_angle: -90` と `max_catch_angle: 90` は使っていない | `src/overlay_math.cpp` の `OverlayMath::catchOutline()`。2D は `src/player_painter.cpp` の `drawCatchArea()`、3D は `src/view3d/overlay_builder.cpp`。パラメータがないログは ±180 (`rcss/rcg/types.cpp`) |
| W19 | `player-style.ts` の `playerStyle()` は、キーパーならキーパーの色を使う。`render3d.ts` は、チームのわかる確からしさ (`seen.team`) で灰色へ寄せる | `src/player_style.cpp` の `playerStyle(..., goalie)`。`SceneBuilder::addShow()` が知覚の背番号の不透明度を渡す。キャッチ範囲の濃さにも同じ値を掛ける |
| W25 | `player-camera.ts` の `EYE_HEIGHT` = 1.65 m、見る点は 10 m 先の高さ 1.0 m | `src/view3d/player_camera_3d.cpp`。目の高さは 1.65 × 倍率、見る点の高さは 1.0 × 倍率。倍率は身長の比 (`heightRatio`) × 人型の拡大倍率 |
| W26 | `ball.ts` の `PLACED` = 5 m を超える移動だけで、転がりと軌跡 (`ball-aids.ts`) を切る | `src/view3d/ball_3d.cpp` の `Ball3D::rolls()`。プレイモードが同じで、地面の上の移動が `Interpolate::MAX_BALL_STEP` (4 m) 以下のときだけ転がす。軌跡 (`ball_aids_3d.cpp`) も同じ |
| W27 | `render3d.ts` の `SHADOW_HEIGHT` = 3 m | `src/view3d/sun_3d.h` の `SHADOW_HEIGHT` = 4 m |

### A.2 方針

- **W12:** `BAR.capacity` を 0.15 にする。
- **W13:** キャッチ範囲の形を計算する。
  - **計算の置き場所:** `overlay-math.ts` に `catchOutline()` を移す。2D と 3D の両方から使う (S5)。
  - **半径と幅:** 半径は √((w/2)² + L²)、遠い角の角度は diagonal = atan2(w/2, L)、向きの幅は span = max − min。
  - **円にする場合:** span + 2·diagonal ≥ 360° なら円にする。
  - **それ以外の弧:** 体の向き + min − diagonal から、span + 2·diagonal の弧を描く。
    - span < 2·diagonal なら、弧を 2 つに分けてつなぐ。
  - **後ろの閉じ方:** span によって変わる。
    - 180° 未満: 近い角を通ってキーパーで会う。
    - 180°: 幅の半分の直線。
    - 180° を超える: 両端の箱の横の辺の交点。
  - **伸ばした範囲:** 伸ばさない長さを実線、最大と最小を点線で描く。今の作りと同じ。
- **W19:**
  - **色:** `playerStyle()` に引数 `goalie` (0〜1、既定 1) を足す。1 未満なら、フィールドプレイヤーの色とキーパーの色を、その割合で混ぜる。
  - **値の渡し方:** 選手視点では、知覚の背番号の不透明度 (`sight.ts` の `seen.unum`) を渡す。
  - **キャッチ範囲:** 濃さにも同じ値を掛け、0 なら描かない。
  - **変えない所:** ミニマップと 2D は変えない。
- **W25:** 目の高さと見る点の高さに、身長の比を掛ける。
  - 身長の比 = (type.player_size + type.kickable_margin) / (sp.player_size + sp.kickable_margin)。既定のパラメータで 0.9〜1.1。
  - 見下ろす角度は変わらない。肩越しのカメラは変えない。
- **W26:**
  - `interpolate.ts` が持つ規則 (プレイモードの変化、`MAX_BALL_STEP` 4 m) を関数として出し、`ball.ts` と `ball-aids.ts` から使う。
  - `PLACED` はやめる。
- **W27:** `SHADOW_HEIGHT` を 4 にする。
  - 今の Web 版の人型は、どの選手も 1.85 × 1.2 = 2.22 m で、両手を上げると約 2.6 m。3 m に収まる。
  - W29 で選手ごとの身長の比 (最大 1.1) と拡大倍率が入ると、約 2.9 m 以上になり、3 m では頭や手の影が欠けるおそれがある。
  - rcssmonitor と同じ 4 m にしておく。

### A.3 章の初めに決めること

- **W13 のパラメータがないログ:** キャッチの向きのパラメータがないログ (サーバ 17 より前) を ±180 (制限なし) として読むか。
  - 今は、ログにない値を 19.0.0 の既定値 (`param-defaults.ts`、±90) で埋める。
  - rcssmonitor は ±180 で埋める。
  - 案: rcssmonitor と同じく、既定値を ±180 にする。ライブではサーバが必ず値を送るので、困らない。
  - → ±180 にした (U20)。
- **W25 の拡大倍率:** 目の高さに、人型の拡大倍率 (Web 版は 1.2 で固定) も掛けるか。
  - rcssmonitor は人型のとき拡大倍率を掛ける。円柱の選手では 1 にする。
  - 掛けると、人型での目の高さが約 2 m になる。
  - → 掛ける (U21)。

### A.4 変更するファイル (見込み)

- `src/view/overlay-math.ts`
- `src/view/player-style.ts`
- `src/view/render2d/player-painter.ts`
- `src/view/render3d/render3d.ts`
- `src/view/render3d/overlays.ts`
- `src/view/render3d/sight.ts`
- `src/view/render3d/player-camera.ts`
- `src/view/render3d/ball.ts`
- `src/view/render3d/ball-aids.ts`
- `src/view/render3d/interpolate.ts`
- `src/core/param-defaults.ts`
- `docs/parity.md`

### A.5 テスト

- **単体テスト (W13):** `catchOutline()` の形を確かめる。
  - 対象の場面: 円、span が 180° 未満、ちょうど 180°、180° を超える、弧を 2 つに分ける。
  - 手本: rcssmonitor の `test_overlay_math` の場面と、サーバと同じ判定で 0.05° ごとに照合する試験。
- **単体テスト (W19):** 混ぜた色。
- **単体テスト (W25):** 身長の比による目の高さ。
- **単体テスト (W26):** プレイモードが変わる所と、4 m を超える置き直しで切れること。
- **E2E テスト:**
  - 2D と 3D で、キャッチ範囲が円でなくなること。
  - 3D で容量のバーが太くなること。

### A.6 完了条件

- W12、W13、W19、W25、W26、W27 が rcssmonitor と同じ振る舞いになる。
- 単体テストと E2E テスト (Chromium と Firefox) が通る。
- `docs/parity.md` を直す。

### A.7 実装 (2026-12-02)

章の初めに、W13 の古いログの扱い (U20) と W25 の拡大倍率 (U21) を決めた。

- **W12:** `render3d.ts` の `BAR.capacity` を 0.15 m にした。
- **W13 (計算):** `overlay-math.ts` の `catchAreaRadii()` を、次の 2 つに置き換えた。
  - `catchArea()`: 半径に加えて、キャッチの箱の長さも返す。
  - `catchOutline()`: rcssmonitor の `OverlayMath::catchOutline()` を移した。弧 (1 つか 2 つ)、2 つの弧の間の線、キーパーの後ろを閉じる線を返す。
- **W13 (描画):**
  - 2D: `player-painter.ts` の `drawCatchArea()` で、弧と折れ線を描く。折れ線のために、`qt-painter.ts` に `drawPolyline()` を足した (QPainter と同じ)。
  - 3D: `overlays.ts` で同じ形を描く。
  - 伸ばした範囲は、2D も 3D も点線で描く。
- **W13 (既定値):** `param-defaults.ts` の `min_catch_angle` と `max_catch_angle` を ±180 にした (U20)。19.0.0 の値からの例外なので、先頭のコメントに理由を書いた。
- **W19 (色):**
  - `player-style.ts` の `playerStyle()` に引数 `goalie` (0〜1、既定 1) を足した。キーパーの色を、その割合でフィールドプレイヤーの色と混ぜる。混ぜる関数 `mix()` は `palette.ts` に足した。
  - `render3d.ts` は、選手視点の知覚の背番号の確からしさ (`seen.unum`) を渡す。円柱、頭、足元の円、人型のどれもこの色になる。2D とミニマップは変えない。
- **W19 (キャッチ範囲):**
  - 3D の重ね描きの線が、それぞれ不透明度を持つようにした。頂点の色を RGBA にし、材質を半透明にした (rcssmonitor の `overlay_builder.cpp` と同じ)。
  - `Overlays.update()` に、キーパーとわかる確からしさを返す引数 `knownGoalie` を足した。キャッチ範囲をその不透明度で描き、0 なら描かない。
- **W25:**
  - `scene-math.ts` に `heightRatio()` を足した。選手タイプの (player_size + kickable_margin) を、既定のタイプの値で割る。
  - `player-camera.ts` の `playerCameraPose()` と `PlayerCamera.update()` に引数 `scale` を足した。目の高さ (`EYE_HEIGHT`) と見る点の高さ (`EYE_TARGET_HEIGHT`) に掛ける。肩越しのカメラは変えない。
  - `render3d.ts` は、身長の比 × (人型を読み込んでいれば 1.2) を渡す (U21)。
  - 設定ダイアログの「目の高さ 1.65 m」の説明を、既定のタイプを実寸で描いたときの値として書き直した。
- **W26:**
  - `interpolate.ts` に `ballRolls()` を足した。同じプレイモードで、1 サイクルの移動が `MAX_BALL_STEP` (4 m) 以下なら真。
  - `ball.ts` の転がりと `ball-aids.ts` の軌跡は、これで切る。`PLACED` (5 m) はやめた。
- **W27:** `render3d.ts` の `SHADOW_HEIGHT` を 4 m にした。
- **文書:** `docs/parity.md` のキャッチ範囲の行と、3D 表示の行を直した。
- **計画から変えたこと:**
  - サーバの判定との照合は、0.05° ではなく 0.1° ごとにした。2.6 m 先で 5 mm 未満の差で、輪郭から 2 cm 以内の点は除くので、結果は変わらない。8 つの場面を単体テストで速く回すため。
  - E2E テストでは、2D のスクリーンショット `json-options` (Chromium と Firefox) を撮り直した。フィクスチャのログは ±90° を持つので、キーパーの背中側の輪がなくなる。画素の差は 208 個で、テストの許容 (0.5%) に収まるため、`--update-snapshots=all` で撮り直した。
  - 3D のキャッチ範囲の形と、容量のバーの太さは、E2E テストにしなかった。E2E テストのフックは、重ね描きの数しか出さないため。形は単体テストで確かめた。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト 30 ファイル 292 件が通った。足したテストは次のとおり。
    - キャッチ範囲の形 (円、後ろが直線、後ろで会う、2 つの弧、後ろで交わる、サーバの判定との照合 8 場面)。
    - 3D のキャッチ範囲の不透明度。
    - キーパーの色と色の混ぜ方。
    - 目の高さと身長の比。
    - プレイモードの変化と 4 m を超える移動で、転がりと軌跡が切れること。
  - 分割ビルドと単一 HTML (1.39 MB) ができた。
  - E2E テスト 142 件が通った。
    - Chromium の 71 件と、Firefox の 3D 以外の 47 件は、Claude Code のサンドボックスの中で通った。
    - Firefox の 3D の 24 件 (`test/e2e/view3d.spec.ts`) は、ユーザがサンドボックスの外で、CI と同じく `xvfb-run -a` で動かして通った。
  - Firefox の 3D がサンドボックスの中で動かない理由を調べた。
    - サンドボックスは Unix ドメインソケットの作成を止めているので、Firefox は X の画面 (デスクトップの X も Xvfb も) に接続できず、WebGL を作れない (`Exhausted GL driver options`)。変更の前のコードでも同じく落ちる。
    - Mesa の GPU を使わない描画 (EGL surfaceless) はサンドボックスの中でも初期化できたが、`playwright.config.ts` で Firefox の設定や環境変数を変えても、Firefox はそれを使わなかった。そのため、`playwright.config.ts` は変えていない。

## §B 設定ダイアログと 3D の設定

W17、W18、W20、W22、W23。3D のタブを分け、そこに新しい設定を置く。§C 以降の設定も、ここで作るタブに置く。

### B.1 現状と移植の元

- **Web 版:**
  - **タブとグループ:** 3D のタブと Player Camera のタブがある。
    - 3D のタブ: Close-up Camera、Guides、Players (Model、Shadows)、Ball、Stadium。
    - Player Camera のタブ: Camera、Player Sight。
  - **要約と説明の行:** 選択肢 (`choice()`) は、選んだものの要約を下の行 (`config-hint`) に出す。説明の段落 (`note()`) もある。
  - **点線:** ツールチップのあるラベル (`.config-label[title]`) に点線を引く。チェックボックスとラジオボタンには引かない。
  - **Default:** `settings.ts` の `resetView3d()` (`VIEW_3D_KEYS` の 16 項目) と `resetPlayerCamera()` (8 項目)。
  - **ボールの大きさ:** `ViewOptions.ballSize` を、2D (`render2d/ball-painter.ts`) と 3D (`render3d/scene-math.ts` の `ballRadius()`) で共有する。
  - **描き方:** レンダラは `new WebGLRenderer({ antialias: true })` で作る。FPS の表示はない。
- **rcssmonitor:**
  - **ダイアログ:** `src/config_dialog.cpp` の `create3DTab()`、`createPlayersBallTab()`、`createCameraTab()`。タブの名前がすべて見えるようにしている。
    - 3D: Guides (Compass、Minimap、FPS)、Rendering (Smooth Edges、Shadows)、Stadium (Boards、Banners、Stands、Sky、Grass)。
    - Players & Ball: Players (Model、Bodies、Figure Scale)、Ball (Pattern、Flight、Ring、Trail、Size、Ring Radius、Trail Cycles)。
    - Camera: Close-up Camera、Player Camera、Player Sight。
    - Default は、タブごとにそのタブの項目だけを戻す。
  - **点線:** `src/tooltip_marker.cpp` が、ラベル、チェックボックス、ラジオボタン、グループの見出しに点線を引く。
  - **`ball_size_3d`:** 既定 0 は実寸 (サーバの `ball_size`)。範囲は 0〜1 m で、0.01 未満は実寸。
  - **`fps_3d`:** `src/view3d/fps_meter.cpp`。
    - 直近 1 秒のフレーム数を、右下 (ミニマップを出すときはその上) に「60 fps · GPU 5.6 ms」と書く。
    - 1 秒にフレームが 2 つ未満のときは「- fps」と書く。
  - **`antialias_3d`:** 既定はオン。4 倍のマルチサンプリングの描き先に描く。

### B.2 方針

- **W17 (説明をツールチップへ):**
  - 3D と Player Camera のタブの、要約の行と説明の段落をやめる。
  - その中身は、選択肢、グループ、タブのツールチップ (`title`) に移す。
- **W18 (タブを分ける):**
  - 3D の 2 つのタブを、3D、Players & Ball、Camera の 3 つにする。中身は rcssmonitor にそろえ、Web 版にない項目は置かない。
  - `VIEW_3D_KEYS` と `PLAYER_CAMERA_KEYS` を、タブごとのキーの一覧に分ける。Default はタブごとにする。
  - 新しい設定 (W20、W22、W23、§C の W16) は、rcssmonitor と同じ場所に置く。
- **W20 (`ball_size_3d`):**
  - `ball_size_3d` を足し、`ballRadius()` と、ボールの大きさを使う 3D の所 (影、転がり、軌跡) はそれを読む。
  - `ball_size` は 2D だけのものにし、そのツールチップに、3D 用が別にあることを書く。
- **W22 (`fps_3d`):**
  - `fps_3d` を足す (既定はオフ)。描いたフレームを 1 秒の窓で数え、3D の HUD (`src/view/hud/`) に書く。
  - GPU の時間は、`EXT_disjoint_timer_query_webgl2` が使えるときだけ書く。
- **W23 (`antialias_3d`):** `antialias_3d` を足す (既定はオン)。作り方は B.3 で決める。

### B.3 章の初めに決めること

- **W23 の作り方:** なめらかな縁を切り替える作り方。WebGL の `antialias` は、文脈を作った後に変えられない。
  - 案 1: canvas とレンダラを作り直す。簡単だが、テクスチャなどを作り直す時間がかかる。
  - 案 2: 既定の描き先は `antialias: false` にし、`samples: 4` の `WebGLRenderTarget` に描いて写す。rcssmonitor と同じ作りで、その場で切り替えられる。写す手間が毎フレーム増える。
  - 調べたこと: three.js (0.186) は、`WebGLRenderTarget` に描くとき、色を作業用の色空間 (線形) のまま書く (`WebGLPrograms.js` の `outputColorSpace`)。画面に直接描くときは sRGB に直してから書く。そのため案 2 では、半透明の物 (軌跡、輪、影など) を重ねる計算が線形の値で行われ、オンとオフで重なり方が少し変わる。rcssmonitor は自前の OpenGL で、どちらも同じ値で重ねるので、この違いは出ない。
  - → 案 1 にした (U22)。
- **W17 の点線:** チェックボックスとラジオボタンのツールチップにも、点線を引くか。rcssmonitor は引く。
  - → 引く。グループの見出しにも引く (U23)。
- **W17 のタッチの端末:** タブレットなど、マウスを重ねられない端末では、ツールチップ (`title`) が出ない。そこで説明を読む方法 (説明を開く小さなボタンなど) が要るか (U10)。
  - → 説明を出す切り替えを置く (U24)。
- **既定値の一覧:** Default のボタンのツールチップにある既定値の一覧 (`defaultView3d()` など) を、タブごとに分けるか。
  - → Default をタブごとにするので、一覧もタブごとに分ける (rcssmonitor と同じ)。

### B.4 変更するファイル (見込み)

- `src/ui/dialogs/config-dialog.ts`
- `src/options/settings.ts`
- `src/view/view-state.ts`
- `src/view/render3d/scene-math.ts`
- `src/view/render3d/render3d.ts`
- `src/view/hud/` (FPS)
- `index.html` (CSS)
- `docs/parity.md`

### B.5 テスト

- **単体テスト:**
  - タブごとの Default が、そのタブの項目だけを戻すこと。
  - `ball_size_3d` の実寸の扱い (0 と 0.01 未満)。
  - FPS の数え方 (窓の中のフレーム数、フレームが少ないときの「-」)。
- **E2E テスト (タブ):** タブが 3 つになり、それぞれの項目と Default が効くこと。
- **E2E テスト (設定):**
  - `ball_size_3d` を変えても 2D のボールは変わらないこと。
  - `fps_3d` で数が出ること。
  - `antialias_3d` を切り替えても描き続けること。

### B.6 完了条件

- 設定ダイアログの 3D の 3 つのタブが、rcssmonitor と同じ並びになる。
- 要約と説明の行がなくなる。
- 新しい設定 3 つ (`ball_size_3d`、`fps_3d`、`antialias_3d`) が効き、保存され、URL パラメータでも指定できる。
- テストが通り、`docs/parity.md` を直す。

### B.7 実装 (2026-12-02)

章の初めに、W23 の作り方 (U22)、点線を引く所 (U23)、タッチの端末で説明を読む方法 (U24) を決めた。

- **W18 (設定):**
  - `settings.ts` の `VIEW_3D_KEYS` (16 項目) と `PLAYER_CAMERA_KEYS` (8 項目) を、タブごとの 3 つの一覧にした。
    - `VIEW_3D_KEYS` (3D): 方位の帯、ミニマップ、FPS、なめらかな縁、影、広告板、看板、観客席、芝の縞、空。
    - `PLAYERS_AND_BALL_3D_KEYS` (Players & Ball): 選手の描き方、ボールの模様、ボールの大きさ、輪と軌跡 (4 つ)。
    - `CAMERA_3D_KEYS` (Camera): 寄りのカメラ (2 つ)、選手のカメラ (8 つ)。
  - Default のための関数を `resetView3d()`、`resetPlayersAndBall3d()`、`resetCamera3d()` にした。`resetPlayerCamera()` は `resetCamera3d()` に置き換えた。
- **W18 (ダイアログ):**
  - `config-dialog.ts` の 3D のタブを、3D、Players & Ball、Camera の 3 つにした。グループは rcssmonitor と同じ並び。
    - 3D: Guides (Compass、Minimap、FPS)、Rendering (Smooth Edges、Shadows)、Stadium (Boards、Banners、Stands、Sky、Grass Stripes)。
    - Players & Ball: Players (Model)、Ball (Pattern、Ring、Trail、Size、Ring Radius、Trail Cycles)。
    - Camera: Close-up Camera、Player Camera、Player Sight。
  - Web 版にまだない項目 (Flight、Bodies、Figure Scale) は置かない。影と芝の縞は、§C で 3 択になるまでチェックボックスのまま、rcssmonitor の位置 (Rendering と Stadium) に置いた。
  - Default はタブごとにした。ツールチップの既定値の一覧も、rcssmonitor の並びでタブごとにした (B.3)。
  - タブの id は、名前からではなく明示して付けた (`config-tab-players-ball` など)。`&` を id に入れないため。
  - 7 つのタブの名前が 1 行に収まるよう、タブの左右の余白を 12 px から 8 px にした。12 px では 441 px になり、440 px の幅を 1 px 超えた。
- **W17:**
  - 選択肢の下の要約の行 (`config-hint`) と、説明の段落 (`note()`) をやめた。説明は、グループの見出しのツールチップ (S9) に移した。
  - ツールチップのある文字の点線を、ラベルに加えて、チェックボックス、ラジオボタン、グループの見出しにも引くようにした (U23。CSS)。
  - Ring Radius、Trail Cycles、Model のツールチップと、Trail Cycles のラベル (前は `Trail (cycles):`) を rcssmonitor の文に合わせた。
- **Descriptions (U24):**
  - ダイアログの下に Descriptions のチェックボックスを置いた。オンにすると、各行の下に、その行のラベル、チェックボックス、ラジオボタンのツールチップを「名前: 説明」の形で出す。グループの見出しの下には、グループのツールチップを出す。
  - 説明の要素は、タブを作った後に、ツールチップを集めて作る (`addDescriptions()`)。どのタブにも効く。
  - `matchMedia('(hover: none)')` が真の端末では、最初からオンにする。保存しない (S10)。
- **W20:**
  - 設定 `ball_size_3d` (既定 0、範囲 0〜1 m) を足した。`scene-math.ts` の `ballRadius()` は、2D の `ViewOptions` ではなく、この値を受け取る。0.01 未満は実寸 (サーバの `ball_size`)。
  - 3D のボール、影、転がり、軌跡は、この半径を使う。既定の 3D のボールは、0.35 m から実寸 (0.085 m) になった (U11。リリースノートに書く)。
  - Canvas タブの Ball のラベルに、rcssmonitor と同じく、3D には別の設定があることを書いたツールチップを付けた。
- **W22:**
  - `hud/fps-meter.ts` に `FpsMeter` を移した (rcssmonitor の `fps_meter.cpp`)。直近 1 秒のフレームの数と、GPU の時間から「60 fps · GPU 5.6 ms」の文を作る。
  - `render3d/gpu-timer.ts` に `GpuTimer` を移した (rcssmonitor の `gpu_timer.cpp`)。`EXT_disjoint_timer_query_webgl2` の問い合わせを 4 つの輪で使い回し、数フレーム後に結果を読む。拡張がない (WebGL 1、Firefox の既定など) ときは作らない。
  - `Render3D` は、描くたびにフレームを数え、`fpsText()` で文を返す。`FieldRenderer` に `fpsText?()` を足した。
  - `field-view.ts` は、この後も描き続けるか (`moving()`) を見て、描き続けないときは「- fps」にさせる。HUD (`hud.ts`) が右下 (ミニマップがあればその上) に、暗い箱に白い文字で書く。
  - 設定 `fps_3d` (既定はオフ) を足した。
- **W23:**
  - 設定 `antialias_3d` (既定はオン) を足した。
  - `Render3D` の作り方を `makeRenderer()` にまとめ、作るときに antialias を渡す (`new Render3D({ antialias })`)。`canvas` は、その時のレンダラの canvas を返す getter にした。
  - `setAntialias()` は、新しいレンダラを作ってから、古い canvas と入れ替え、古いレンダラを捨てる (`dispose()`、`forceContextLoss()`)。シーンはそのままで、新しい文脈にはバッファ、テクスチャ、シェーダが次の描画で送られる。太陽の影の地図は古い文脈のものなので捨て、新しいレンダラに作らせる。GPU のタイマーも作り直す。
  - 文脈を作れなかったときは、前のレンダラのまま描き、`app.ts` が設定を戻してステータスバーに理由を出す (S11)。
- **文書:** `docs/parity.md` の設定ダイアログの行と 3D 表示の行、README の 3D の段落 (タブの名前、ボールの大きさ、FPS、なめらかな縁、Descriptions) を直した。
- **計画から変えたこと:**
  - E2E のテストのフック (`inspect()`) に `rendering` (なめらかな縁、作ったレンダラの数、GPU のタイマーの有無) を足した。HUD は書いた FPS の文と位置を `fps` に残す。
  - B.5 にない E2E テストを足した: 文脈を作れないとき前のレンダラが残ること、タッチの端末で Descriptions が最初からオンになること。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト 31 ファイル 302 件が通った。足したテストは次のとおり。
    - タブごとの設定の一覧が重ならず、3D の設定をすべて含むこと。タブごとの Default がそのタブの項目だけを戻すこと。
    - 3 つの新しい設定の既定値、URL パラメータ、`ball_size_3d` の範囲。
    - `ballRadius()` の実寸の扱い (0 と 0.01 未満)。
    - FPS の数え方 (窓の中のフレーム数、フレームが少ないときと止まっているときの「-」、GPU の時間の文)。
    - GPU のタイマー (拡張がないとき、数フレーム後に読むこと、輪が埋まったときに飛ばすこと、disjoint で捨てること)。偽の WebGL で確かめた。
  - 分割ビルドと単一 HTML (1.40 MB) ができた。
  - Chromium の E2E テスト 75 件が通った。既存のテストは、新しいタブと、3D のボールの既定の大きさ (0.085 m) に合わせて直した。足したテストは次のとおり。
    - タブの名前が 1 行に収まり、グループが rcssmonitor と同じ並びであること。点線、ツールチップ、Default の一覧、Descriptions。
    - タッチの端末で Descriptions が最初からオンになること。
    - FPS の表示 (止まっているときの「-」、再生中の数、ミニマップの上の位置) と、なめらかな縁の切り替え (canvas が入れ替わり、描き続け、保存され、Default で戻る)。
    - 文脈を作れないとき、前のレンダラと設定が残ること。
    - `ball_size_3d` を変えても 2D のボールは変わらず、2D の Ball Size を変えても 3D のボールは変わらないこと。
  - Chromium で、3 つのタブ、Descriptions をオンにしたダイアログ、FPS の表示のスクリーンショットを撮り、見た目を確かめた。ヘッドレスの Chromium (SwiftShader) には GPU のタイマーの拡張がなく、FPS はレートだけを書いた。
  - Firefox の E2E テスト 75 件は、サンドボックスの中では WebGL を作れないので、ユーザがサンドボックスの外で `npm run test:e2e:firefox` で動かして通った。
  - ユーザが、内蔵 GPU の PC の Chrome で、FPS の表示に GPU の時間が出ることと、Smooth Edges の切り替えが想定どおりに動くことを確かめた。

## §C 3D の見た目

W16、W21、W28。

### C.1 現状と移植の元

- **Web 版:**
  - **影の設定:** `shadows_3d` (真偽値、既定はオン)。
  - **影の作り:** オンのときは、影の地図を描く。
    - 地図の大きさは 4096 px (GPU が 8192 px を扱えなければ 2048 px)。
    - 方式は `PCFShadowMap`。
    - 真上のカメラでは隠す。
  - **芝:** 設定 `grass_stripes_3d` (真偽値、既定はオン) で、芝刈りの縞のあり・なしを選ぶ。
    - 縞の幅は 5.25 m (105 m / 20) で、明るさは 1.05 倍と 0.92 倍。
    - 縞はフィールドの絵に描き込む (`scenery.ts` の `paintGrassStripes()` を、`field-texture.ts` から呼ぶ)。
  - **観客席:** `scenery.ts` の `Stands`。
    - タッチライン沿いの 2 か所だけ。
    - 観客は 8 m ごとに同じ柄を繰り返す絵 (`paintCrowd`)。
- **rcssmonitor の影 (W16):**
  - **設定:** `shadows_3d` = `off` / `simple` / `detailed` (既定は `simple`)。
  - **simple の作り:** `src/view3d/sun_3d.cpp` の `Sun3D::blobShadow()` と、シェーダ `blob`。
  - **simple の形:**
    - 選手ごとに、足元から太陽と反対の向きへ伸ばした楕円。
    - 長さは、高さ × |sun.xz| / sun.y。中心は足元から長さの半分の所。
    - 半径は (長さ + 幅) / 2 と、幅 / 2。幅は胴の太さ。
  - **simple の濃さ:** 黒の 0.4 倍。縁へ `1 − smoothstep(0.35, 1, r)` で薄くなる。
  - **simple で描かないもの:** ゴールの枠は影なし。真上のカメラでは描かない。
  - **detailed:** 今の Web 版の影の地図と同じもの。
  - **計測:** 内蔵 GPU で、simple は 0.04〜0.1 ms、detailed は 1.2〜2.3 ms 増える。
- **rcssmonitor の芝 (W21):** `src/view3d/grass_3d.cpp` の `Grass3D` と、シェーダ `ground`。
  - **設定:** `grass_3d` = `plain` / `stripes` / `realistic` (既定は `stripes`)。設定ダイアログの 3D のタブの Stadium に置く。
  - **見る向きで明暗が変わる縞 (シェーダ):**
    - 明るさを ×(1 + 0.065·(0.35·light + 0.65·along)) にする。
    - light は、縞の偶奇で ±1。
    - along は、見る向き (水平) と、葉が倒れた向き (0, −light) の内積。
  - **葉の細かい模様 (シェーダ):** 1.7 m ごとに繰り返すノイズで ±8%。カメラから 15 m までは全部、30 m より遠くは描かない。
  - **地面の絵に描き込むもの:**
    - 色むら: 23 m ごとに繰り返すノイズで ±6%。
    - すり減り: ゴール前 (中心 x = ±49.5、半径 7 × 9 m)、PK マーク (半径 2.5 m)、センター (半径 4 m)。色 (0.50, 0.50, 0.28) へ最大 0.6 混ぜ、ノイズで斑にする。
    - 白線にも縞と模様が掛かる。
  - **ノイズ:** 256 px の、縦横に繰り返すノイズの絵を 1 枚作る (種は固定)。
  - **計測:** 中継のカメラでは縞と変わらない。寄りのカメラと選手視点で 0.5 ms 増える。
- **rcssmonitor の観客席 (W28):** `src/view3d/stands_3d.cpp` の `Stands3D`。
  - **配置:** 4 か所。両タッチラインは ±58 m、両ゴール裏は ±39.5 m で、角は空ける。
  - **寸法:** 前の壁は線から 7.5 m、高さ 1.2 m。16 列で、1 列は奥行き 0.85 m、高さ 0.42 m。
  - **形:** 閉じた立体で、裏と外からは壁に見える。
  - **通路と出入口:** 通路の階段は 14 m ごと、出入口もある。
  - **カメラが中に入ったとき:** そのスタンドだけを描かない (`insideStand()`)。
  - **観客の絵 (`image()`):**
    - スタンドの全長を 1 枚に描き、柄を繰り返さない。1 m と 1 列をそれぞれ 24 px にする。
    - ファンは、自分のチームのゴール側に固まる。
    - 中央ほど埋まる。
    - 人は座った正面の姿。
    - チームの色か名前が変わったときだけ描き直す。

### C.2 方針

- **W16 (影の 3 択):**
  - `shadows_3d` を 3 択にし、既定を `simple` にする。
  - `detailed` は今の影の地図とする。
  - `simple` は、楕円を 1 回のインスタンス描画で描く。
  - `off` は今のオフと同じ。
- **W21 (芝):**
  - `grass_stripes_3d` を、3 択の `grass_3d` に置き換える (既定は `stripes`)。
  - 色むらとすり減りは、`field-texture.ts` でフィールドの絵に描き込む。
  - 見る向きで変わる縞と葉の模様は、地面の材質にシェーダを差し込んで描く。
  - 定数は rcssmonitor の値をそのまま使う (S3)。
- **W28 (観客席):**
  - `Stands` を作り直す。寸法と観客の分け方の式は rcssmonitor の値をそのまま使う (S3)。
  - 素材は使わず、Canvas で描く。そのため、単一 HTML は大きくならない。
- **E2E テスト:** E2E の `openApp()` は今と同じく `shadows_3d=off` を付ける。影のテストは `simple` と `detailed` の両方を見る。
- **性能:** fps は E2E テストでは測らない。GPU で動かしたブラウザで、`fps_3d` (§B) を使って比べる。

### C.3 章の初めに決めること

- **W16 の前の値:** 保存してある `shadows_3d` (true / false) と、URL パラメータの `shadows_3d=true` / `false` の移し方。
  - 案: false は off、true は既定の simple。
  - 調べたこと: rcssmonitor は、知らない名前の値を読み飛ばして既定のままにする (`camera_mode.h` の `shadowModeFromName()`)。古い値を移すことはしていない。
  - → 案のとおり。`grass_stripes_3d` も案のとおり (U25)。
- **W16 の描き方:** 簡易な影を、自前のシェーダで描くか、放射状のぼかしのテクスチャを貼った板をインスタンスで並べるか。
  - → 板を並べる (U26)。
- **rcssmonitor の T13:** rcssmonitor の T13 (精緻な影と簡易な影を 2 つ持つことの見直し) の結論が出ていれば、それに合わせる。
  - → 2026-12-02 に、手元のクローン (`f2898ed`) と GitHub の develop (`70e9b72`) の `docs/dev/todo.md` を見た。T13 は「未決: 減らすものを決める」のままなので、U9 と U12 のとおり 3 択を入れる。
- **W21 の前の値:** 保存してある `grass_stripes_3d` (true / false) と、その URL パラメータの移し方。
  - 案: true は `stripes`、false は `plain`。
- **W21 のシェーダ:** 地面のシェーダの作り方。
  - 案 1: three.js の材質の `onBeforeCompile` で、今の材質に式を足す。光と影の計算をそのまま使える。
  - 案 2: `ShaderMaterial` で地面を自前で描く。光と影の計算も自分で書く。
  - 調べたこと: Web 版の地面は光を受けない `MeshBasicMaterial` で、影は別の板 (`shadowGround`) に落とす。そのため、案 1 の「光と影の計算をそのまま使える」は当たらない。案 1 で three.js に任せられるのは、テクスチャの色空間の変換、霧 (空のもや)、出力の色空間。
    - 案 1: 約 40〜50 行。差し込む先の three.js の部品は 3 つ (`common`、`begin_vertex`、`map_fragment`)。名前が消えると、エラーにならずに式が入らなくなる。
    - 案 2: 約 100〜130 行。霧と色空間を three.js の部品で取り込むと、頼る名前は 4〜6 つになる。すべて手で書くと three.js に頼らないが、描画全体の設定 (出力の色空間、霧の種類、霧を色空間の変換の後に掛ける順序) が変わったとき、地面だけがずれる。
    - three.js は部品の名前を変えたことがある (r154 で `encodings_fragment` → `colorspace_fragment`)。空とボールの軌跡はすでに `colorspace_fragment` を取り込んでいるので、案 2 にしてもプロジェクト全体の頼り方は減らない。
  - → 案 1 にし、名前を単体テストで確かめる (U27)。

### C.4 変更するファイル (見込み)

- `src/view/render3d/render3d.ts`
- `src/view/render3d/scenery.ts`
- `src/view/render3d/field-texture.ts`
- 影を描く新しいモジュール
- 芝のシェーダの新しいモジュール
- `src/options/settings.ts`
- `src/ui/dialogs/config-dialog.ts`
- `test/e2e/helpers.ts`
- `docs/parity.md`

### C.5 テスト

- **単体テスト (W16):** 簡易な影の楕円 (向き、長さ、中心、半径)。
- **単体テスト (W21):**
  - 縞の明るさ (見る向きと縞の偶奇)。
  - すり減りの場所と量。
  - ノイズの絵が縦横に繰り返すこと。
- **単体テスト (W28):**
  - スタンドの配置。
  - カメラが中にあるときの判定。
  - 観客の割合の式。
  - 手本は rcssmonitor の `test_stands_3d`。
- **E2E テスト:**
  - 影の 3 択がそれぞれ描かれる (真上のカメラでは描かない)。
  - 芝の 3 択がそれぞれ描かれる。
  - スタンドが 4 か所にある。

### C.6 完了条件

- 影の 3 択、芝の 3 択、作り直した観客席が rcssmonitor と同じになる。
- テストが通る。
- 内蔵 GPU のブラウザで、simple の影が detailed より軽いことを確かめる。`realistic` の芝で、寄りのカメラの描画が遅くなりすぎないことも確かめる。
- `docs/parity.md` を直す。

### C.7 実装 (2026-12-02)

章の初めに、古い値の読み替え (U25)、簡易な影の描き方 (U26)、芝のシェーダの作り方 (U27) を決めた。rcssmonitor の T13 は未決のままだった (C.3)。

- **設定 (W16、W21、U25):**
  - `settings.ts` の `shadows3d` を、3 択 (`off` / `simple` / `detailed`、既定は `simple`) にした。
  - `grassStripes3d` (`grass_stripes_3d`) を、3 択の `grass3d` (`grass_3d` = `plain` / `stripes` / `realistic`、既定は `stripes`) に置き換えた。3D タブの Default の一覧 (`VIEW_3D_KEYS`) も置き換えた。
  - 選択肢の設定に、前の版のオンとオフをどれと読むかを持たせた (`fromBool`)。`shadows_3d` のオンは `simple`、オフは `off`。
  - 前の名前 `grass_stripes_3d` は、名前の読み替えの表 (`RENAMED`) で `grass_3d` として読む (オンは `stripes`、オフは `plain`)。保存した値も URL パラメータも同じく読み、前の名前では保存しない (S15)。
  - モードの一覧 (`SHADOW_MODES`、`GRASS_MODES`) は `scene-math.ts` に置いた (S15)。
- **W16 (影):**
  - `scene-math.ts` に、太陽の向き (`SUN`。`render3d.ts` から移した)、影の濃さ、`smoothstep()`、簡易な影の濃さ (`blobAlpha()`)、楕円 (`blobShadow()`。rcssmonitor の `Sun3D::blobShadow()`) を置いた。
  - `blob.ts` で、ぼかしの円を 64 × 64 の絵に描く (U26)。`render3d.ts` は、この絵を貼った板を選手の数だけ、`MeshBasicMaterial` (黒、不透明度 0.4、深さを書かない) の 1 つのインスタンス描画で並べる。
  - 楕円の大きさは、選択用の円柱と同じ値から取る。高さは頭の上、幅は胴の太さで、人型では 1.2 倍になる。
  - `detailed` は、前のオンと同じ影の地図。`simple` と `detailed` のどちらも、真上のカメラでは描かない。
- **W21 (芝):**
  - `grass.ts` に、rcssmonitor の `grass_3d.cpp` を移した。
    - ノイズの絵 `noiseImage()`。
    - 見る向きで変わる縞 `stripeShade()`、葉の見える割合 `bladesFade()`、すり減り `wearAt()`。
    - 地面の絵に色むらとすり減りを描き込む `paintGround()`。
  - `field-texture.ts` は、`realistic` のとき縞なしで描いてから、`paintGround()` で画素を描き直す (白線にも掛かる)。地面の絵のキーにモードを含めた。
  - 地面の材質に、`onBeforeCompile` で `injectGrass()` を差し込んだ (U27)。差し込む先は `common`、`begin_vertex`、`map_fragment` の 3 つで、一覧 (`GRASS_CHUNKS`) にした。式は rcssmonitor の `ground.frag` と同じで、sRGB の値に掛ける (S14)。オンとオフは一様変数で切り替え、シェーダを作り直さない。カメラの位置は、毎フレーム一様変数に入れる。
  - ボールの模様 (`ball.ts`) も同じ形にし、差し込む関数 `injectBallPattern()` と、差し込む先の一覧 `BALL_CHUNKS` にした (U27)。
- **W28 (観客席):**
  - `stands.ts` に、rcssmonitor の `stands_3d.cpp` を移した。前の観客席 (`scenery.ts` の `Stands`、タッチライン沿いの 2 か所、8 m ごとに繰り返す柄) はやめた。
    - スタンドの配置 `stand()`、立体の三角形 `standMesh()`、カメラが中にあるかの判定 `insideStand()`。
    - 観客の絵 `standImage()`。RGBA の画素を返すので、canvas なしで単体テストできる。ハッシュは 32 ビットの組で計算する (S13)。
  - `Stands` は、4 つのスタンドをそれぞれの絵で、`MeshLambertMaterial` で描く (S12)。絵は `DataTexture` で、初めから絵の大きさで作る。three.js のテクスチャは、最初に GPU に送った大きさを変えられないため。チームの色が変わったときだけ描き直す。
  - `render3d.ts` は、毎フレーム、カメラが中にあるスタンドを隠す。
  - 実装の後、ユーザの指摘で、段、座席、観客を rcssmonitor の 2 倍にした (U28)。
    - `stands.ts` の `CROWD_SCALE` (2) を掛けるもの: 段の高さ (0.84 m) と奥行き (1.7 m)、座席の幅 (1 m)、通路の幅、出入口の幅。
    - 列は 16 ÷ 2 = 8 にした。スタンドの高さは 7.08 m (rcssmonitor は 7.5 m)、奥行きは同じ 13.6 m。
    - 出入口の列は 16 列の 5〜7 列目を割った 3〜4 列目にし、後ろの列ほど空く割合も倍率で掛けた。
    - 1 人の絵は rcssmonitor と同じ画素 (座席 1 つに 12 画素) のまま、絵の 1 m あたりの画素を半分 (12) にして引き伸ばす。寄るとやや粗く見える。
    - 倍率 1、1.6、2、2.4 でビルドし、中継、寄り、自由カメラのスクリーンショットで見比べた。倍率 2 で、寄りのカメラの観客の上半身が選手の頭に近い大きさになった。
- **ダイアログ:**
  - 3D タブの Rendering の Shadows と、Stadium の Grass を、3 択の選択肢にした。選択肢のツールチップは rcssmonitor の文に合わせた。
  - rcssmonitor の文にある内蔵 GPU での ms の数は、Web 版では測っていないので書かなかった。
  - Stands のツールチップを、4 か所の観客席に合わせて直した。Default の一覧は「Shadows Simple」「Grass Stripes」にした。
- **文書:** `docs/parity.md` の 3D 表示の行と設定ダイアログの行、README の 3D の段落を直した。
- **計画から変えたこと:**
  - E2E のテストのフック (`inspect()`) の影に、モード、簡易な影の数、最初の簡易な影の位置と半径を足した。観客席は、描いたスタンドの番号を返す。
  - E2E の `openApp()` が `shadows_3d=off` を付けるのは今と同じ。理由の説明に、簡易な影が選手の数だけ描かれることを足した。
  - C.5 の E2E テストに加えて、カメラが中にあるスタンドを描かないことを E2E テストにした。寄りのカメラを 50 m、5° にすると、手前のスタンドの中に入る。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト 32 ファイル 316 件が通った。足したテストは次のとおり (`test/unit/look3d.test.ts` など)。
    - 簡易な影の楕円 (両端、中心、幅、向き。rcssmonitor の `test_sun_3d` の場面)、濃さの式、ぼかしの絵。
    - 芝 (rcssmonitor の `test_grass_3d` の場面): ノイズの絵の平均とばらつきと継ぎ目、縞の明暗、葉の見える割合、すり減り、地面の絵への描き込み。
    - three.js の基本の材質と Lambert の材質のシェーダに、差し込む先の 3 つがあり、差し込めること。sRGB の関数が three.js にあること (U27)。
    - 観客席 (rcssmonitor の `test_stands_3d` の場面): 4 か所の配置、閉じた立体の面の向きと数、カメラが中にあるかの判定、観客の分け方 (ファンが自分のチームの側に固まる、ゴール裏は守るチームが多い、階段に人がいない)。ハッシュが BigInt の計算と一致すること。倍率 2 の寸法 (U28)。倍率を 2 にしても、rcssmonitor から移した観客の分け方の確認はそのまま通った。
    - 古い値の読み替え (保存した値と URL パラメータ、前の名前で保存しないこと)。
  - 分割ビルドと単一 HTML (1.41 MB。§B から 11 kB 増えた) ができた。
  - Chromium の E2E テスト 76 件が通った。直したテストは、影の 3 択 (`simple` の楕円の数と形、`detailed` の地図、`off`、真上のカメラ、Default) と、芝の 3 択と 4 つのスタンドのテスト。リアルな芝で three.js のシェーダのエラーが出ないことも見た。
  - Chromium で、中継、寄り、ゴール裏、自由カメラのスクリーンショットを撮り、簡易な影と精緻な影、リアルな芝、4 つのスタンドの見た目を確かめた。
  - Firefox の E2E テストは、ユーザがサンドボックスの外で `npm run test:e2e:firefox` で動かして、すべて通った (観客席の倍率を 2 にする前。倍率は観客席の寸法と絵だけを変える)。
  - ユーザが、内蔵 GPU の PC のブラウザで `fps_3d` を使い、次を確かめた (C.6)。
    - 影を Detailed にすると GPU の時間が増えるが、実用的な速さで動く。
    - 寄りのカメラでも、Realistic の芝の影響は小さい。

## §D 3D の操作とフォーカス点

W14、W15。

### D.1 現状と移植の元

- **Web 版の操作:**
  - **ホイール:** 2D ではフレームを進め戻す (`app.ts` の `wheel`)。3D ではカメラを寄せる。
    - three.js の OrbitControls の zoom が効く。
    - 寄りのカメラでは、自分の距離を変える (`closeupWheel()`)。
  - **Z / X / Ctrl+Z:** 3D でも 2D の倍率 (`ViewState`) だけを変える。
  - **I キー:** 3D では、I でピッチ脇の視点、Ctrl+I で次の視点 (`keyViewpoint`)。今の rcssmonitor と同じ (rcssmonitor が Web 版から移した)。
- **Web 版のフォーカス点:**
  - **描くもの:** 選手からの線と円だけ。
  - **計算:** `overlay-math.ts` の `focusPointOf()`。
  - **描く所:** 2D は `player-painter.ts` の `drawFocusPoint()`、3D は `overlays.ts`。
- **rcssmonitor の操作 (W14):**
  - **ホイール:** 3D でもフレームを進め戻す (`main_window.cpp` の `stepByWheel()`)。
  - **Z / X / Ctrl+Z:** Z は 1/1.5 倍、X と Ctrl+Z は 1.5 倍で、3D のカメラを寄せる・離す。
  - **倍率の範囲:** 0.04〜4 (`src/view3d/cameras_3d.cpp` の `CameraController::zoom()`)。
  - **カメラごとの寄り方:**
    - 追うカメラ (中継、ゴール裏) は、追ったまま距離が倍率倍になる。
    - 真上のカメラは見える高さが倍率倍になり、寄るとボールのまわりを映す。
    - free カメラは、見ている点に向かって寄る。
    - 寄りのカメラは、自分の距離 (`closeup_distance_3d`) を変える。
  - **カメラを変えたとき:** 倍率は 1 に戻る。
  - **I キー:** ピッチ脇の視点。Ctrl+I は視点を順に回る。どちらも Web 版と同じなので、変えない。3D の計画 §0.2 には「I で倍率を戻す」とあるが、今の rcssmonitor はそうなっていない (S3)。
- **rcssmonitor のフォーカス点 (W15):** 計算は `src/overlay_math.cpp` にある。
  - **誤差が同じになる線 (`focusNoiseLines()`):**
    - 誤差 = a·|q − 選手| + b·|q − フォーカス点|。a と b は、選手タイプの `dist_noise_rate` と `focus_dist_noise_rate`。
    - 線の値 = min(a, b)·d + (a + b)/2·step。step は {10, 20, 40}。
    - 誤差の最も小さい点から 96 本の光線を出し、二分法で線の値の点を求める。それを視野の両側で切る。
    - 濃さは、内側から {0.8, 0.55, 0.3}。
  - **照準 (`focusTicks()`、`FocusLook`):** 半径 r の円と、0.5r〜1.5r の目盛り 4 本。1 本は選手に向く。
  - **スポットライト:** 半径 {1, 0.66, 0.33}·r の円盤 3 枚。濃さはそれぞれ 0.12。
  - **ほかの選手:** 0.6 倍の照準を、チームの色で描く。
  - **3D:** 目の高さから地面へ線を引く。
  - **設定:** `show_all_focus_points` (既定はオフ)。Focus Point がオンのときだけ効く。

### D.2 方針

- **W14 (操作):**
  - 3D でも、ホイールでフレームを進め戻す。
  - Z / X / Ctrl+Z は、3D のときは 3D のカメラの倍率を変える。
  - カメラごとの寄り方と、カメラを変えたら倍率を戻すことは、rcssmonitor に合わせる。
  - 寄りのカメラの距離を変えたら、開いている設定ダイアログの欄も直す。
- **W15 (フォーカス点):**
  - 計算 (`focusNoiseLines()`、`focusTicks()`、見た目の定数) は `overlay-math.ts` に置く。2D と 3D の両方から使う (S5)。
  - `show_all_focus_points` を、Show のタブに足す。

### D.3 章の初めに決めること

- **W14 のマウス:** OrbitControls の中ボタンのドラッグで寄せる操作を残すか。
  - 調べたこと: rcssmonitor は残している (`field_view_3d.cpp` の `mouseMoveEvent()`。100 画素ごとに 5%、ドラッグすると自由カメラになる)。
  - → 残す (U29)。
- **W15 の 3D:** 3D での目の高さからの線に、W25 の目の高さを使うか。
  - 調べたこと: rcssmonitor は、描いた選手の頭の中心の高さ (`PlayerPick::head_height`) から引く (`overlay_builder.cpp` の `add_focus_point()`)。W25 の目の高さは使っていない。
  - → 描いた頭の中心から引く (U30)。

### D.4 変更するファイル (見込み)

- `src/ui/app.ts`
- `src/ui/shortcuts.ts`
- `src/view/render3d/cameras.ts`
- `src/view/render3d/render3d.ts`
- `src/view/overlay-math.ts`
- `src/view/render2d/player-painter.ts`
- `src/view/render3d/overlays.ts`
- `src/options/settings.ts`
- `src/ui/dialogs/config-dialog.ts`
- `docs/parity.md`

### D.5 テスト

- **単体テスト (W14):** カメラごとの寄り方と、倍率の範囲。手本は rcssmonitor の `test_cameras_3d`。
- **単体テスト (W15):**
  - 誤差が同じになる線。
  - 照準の目盛り。
  - 手本は rcssmonitor の `test_overlay_math`。
- **E2E テスト:**
  - 3D でホイールがフレームを進めること。
  - Z / X でカメラが動くこと。
  - 全員のフォーカス点が 2D と 3D で描かれること。

### D.6 完了条件

- 3D の操作と、フォーカス点の表示が rcssmonitor と同じになる。
- テストが通る。
- `docs/parity.md` (§4、§8) を直す。

### D.7 実装 (2026-12-02)

章の初めに、中ボタンのドラッグを残すこと (U29) と、注視点への線を描いた頭の中心から引くこと (U30) を決めた。どちらも rcssmonitor と同じ。実装の後のユーザの確かめで、人型の線を、選手の真上ではなく描いた頭そのものの中心から引くことにした (U31)。

- **W14 (ホイール):**
  - `app.ts` の `wheel()` は、3D でもフレームを進め戻す (前は 3D では何もせず、OrbitControls が寄せていた)。
  - `render3d.ts` は、寄りのカメラの距離をホイールで変える `closeupWheel()` をやめた。かわりに `blockWheel()` で、ホイールの出来事を OrbitControls に届かないようにした (S16)。
  - OrbitControls の寄せる操作 (`enableZoom`) は、いつも有効にした。中ボタンのドラッグで寄せる・離すと、自由カメラになる (U29)。
- **W14 (Z、X、Ctrl+Z):**
  - `cameras.ts` に `ZOOM` (倍率 0.04〜4、カメラの距離 3〜400 m)、`dollyPose()`、`zoomCamera()`、`topView()` を足した。rcssmonitor の `Cameras3D::dolly()`、`CameraController::zoom()` と真上のカメラの寄せ方を移した (S17)。
  - `Render3D.zoom()`: カメラによって次のように寄せる。
    - 自由カメラは、見ている点に向かって寄せる。
    - 寄りのカメラは、自分の距離 (設定 `closeup_distance_3d`) を変え、`onCloseupDistanceChange` で設定、ダイアログ、ステータスバーに伝える。
    - 中継、ゴール裏、真上のカメラ、選手のいない選手視点のカメラは、倍率を変える。
  - 倍率は、中継とゴール裏ではカメラの距離に掛け、真上では見える高さに掛けてボールのまわりを映す (`applyTop()`)。カメラを変えると 1 に戻る。
  - `shortcuts.ts` の `handleWindowKey()` に `zoom(out)` を足した。3D のときは Z で寄せ、X と Ctrl+Z で離す。2D では今までどおり 2D の倍率を変える。倍率の比は 2D と同じ 1.5 (`ZOOM_RATIO`)。
  - ショートカットの一覧、Camera タブの Distance のツールチップ、README の説明を直した。
- **W15 (計算):** `overlay-math.ts` に、rcssmonitor の `OverlayMath` の次を移した。2D と 3D の両方から使う。
  - 見た目の定数 `FOCUS_LOOK`。
  - 照準の目盛り `focusTicks()`。
  - 誤差が同じになる線 `focusNoiseLines()` と、その段 `FOCUS_NOISE_STEPS`。96 本の光線を二分法で求め、視野の両側で切る。
- **W15 (2D):** `player-painter.ts` の `drawFocusPoint()` を作り直した。
  - 選んだ選手: スポット (円盤 3 枚、不透明度 0.12)、誤差が同じになる線 (外ほど淡く)、選手からの線、照準。
  - ほかの選手 (`show_all_focus_points`): 0.6 倍の照準を、チームの色で描く。
  - 色の不透明度のために、`palette.ts` に `withAlpha()` を足した。
- **W15 (3D):** `overlays.ts` で、2D と同じ形を地面に描く。
  - スポットは、円盤のインスタンス描画で描く。
  - 選手からの線は、描いた頭の中心から引く (U30、U31)。`Overlays.update()` は、選手ごとの頭の中心 (ワールドの X、Y、Z) を返す関数を受け取る。
    - 円柱: 選手の真上の、頭の球の中心 (`render3d.ts` が選手ごとに覚える `headHeights`)。
    - 人型: `Figures.headCenter()`。マネキンの頭の骨は首の付け根にあるので、頭の中心はメッシュから求める。読み込みのとき、すべてのスキンのメッシュ (本体と関節の 2 つ) について、頭の骨の重みが 0.5 以上の頂点を、頭の骨の空間 (逆バインド行列 × バインド行列) に移して箱で囲み、その中心を覚える (`figures/head-center.ts` の `boneBox()`、`gltf.ts` の `findHeadCenter()`)。描くたびに、頭の骨のワールド行列で移す。人型で描いていない選手 (真上のカメラ、向きのわからない選手) では、円柱の頭の中心から引く。
  - テストのフックに、選んだ選手の線の始点 (`focusEye`) を足した。
  - 視野の幅がわかる選手だけに描く (S18)。
  - テストのフックの数に、誤差が同じになる線の数 (`focusNoiseLines`) とスポットの数 (`focusSpots`) を足した。
- **W15 (設定):** 設定 `show_all_focus_points` (既定はオフ) を足した。Show タブの Focus Point の隣に All Focus Points を置いた。rcssmonitor と同じく、Focus Point がオンのときだけ選べ、ツールチップを持つ。Descriptions は、Show タブのチェックボックスの並び (`.config-checks`) にも説明を出すようにした。
- **文書:** `docs/parity.md` の注視点の行、拡大と縮小の行、1 フレーム送りの行、3D 表示の行、キーの表 (Ctrl+Z) と、README の 3D の段落を直した。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト 33 ファイル 328 件が通った。足したテストは次のとおり (`test/unit/controls3d.test.ts` など)。
    - カメラの倍率 (rcssmonitor の `test_cameras_3d` の場面): 見ている点への寄せ方と距離の範囲、カメラごとの倍率と範囲、寄りのカメラの距離、真上のカメラの見え方 (ボールのまわり、地面の端)。
    - 注視点 (rcssmonitor の `test_overlay_math` の場面): 注視点の位置、照準の目盛り、線がないとき、同じ割合での楕円、狭い視野で切ること、閉じた線、割合が違うときの重みつきの和。
    - Z、X、Ctrl+Z が 3D ではカメラを、2D では 2D の倍率を変えること。
    - 3D の重ね描きの数 (誤差が同じになる線とスポット) と、線の始点 (既定は円柱の頭、渡した関数の点)。
    - 頭の中心を求める箱 (`boneBox()`): 骨の重みが 0.5 以上の頂点だけ (4 つの枠の重みは足す)、骨の空間に移すこと、メッシュをまたいで箱を広げること、動かす頂点のない骨。
  - 分割ビルドと単一 HTML ができた。
  - Chromium の E2E テスト 79 件が通った。足したテストと直したテストは次のとおり。
    - 3D の上のホイールでフレームが進み、カメラは変わらないこと。
    - Z と X でカメラが寄る・離れること (中継、真上、自由カメラ)。カメラを変えると倍率が戻ること。2D の Z は 2D の倍率を変えること。中ボタンのドラッグで寄り、自由カメラになること。
    - 寄りのカメラの距離を X で変えると、ステータスバーとダイアログに出ること (前はホイール)。
    - 注視点を 3D で描くこと (選んだ選手の線とスポット、全員の照準、Focus Point がオフのときの All Focus Points)。2D で、ほかの選手の照準がチームの色で描かれること (画素で確かめた)。
    - 人型の線が、選手の真上の 1.98 m ではなく頭の中心 (高さ 1.9〜2.1 m、選手から水平に 1〜15 cm) から出ること。真上のカメラ (円柱) では、選手の真上の 1.65 m から出ること。
  - Chromium で、2D と 3D の注視点のスクリーンショットを撮り、見た目を確かめた。
  - 人型の頭の中心: マネキンのスキンのメッシュは本体 (M_Main、頭の骨の頂点 178) と関節 (M_Joints、24) の 2 つで、関節の頭の部分は本体の頭の箱に収まる (どちらから先に読んでも、両方を囲んでも同じ中心になる)。立っている選手と走っている選手を真横から写し、求めた点を画面に投影して印を付け、描いた頭の輪郭の中心にあること、前の始点 (選手の真上の 1.98 m) が 5〜7 cm 後ろにあることを確かめた。

## §E アイコンと配色

W1、W3。アイコンは配色ごとに色を変えるので、配色を選ぶ機能と一緒に行う。

### E.1 現状と移植の元

- **Web 版:**
  - **アイコン:**
    - `src/ui/icons.ts` に 16×16 の SVG が 16 個ある。すべて `currentColor` で描く。
    - 一覧: open、connect、disconnect、kickOff、live、view3d、play、stop、stepBackward、stepForward、decelerate、accelerate、previousScore、nextScore、viewpoints、loop。
    - 使うのはツールバー (`toolbar.ts`) だけ。
  - **favicon:** ない。
  - **配色:** `index.html` の CSS 変数を、`prefers-color-scheme` で切り替える。手で選ぶ設定はない。
- **rcssmonitor のアイコン:**
  - **一覧:** `icons/svg/` に 15 個ある。
    - open、live_mode、play、stop、step_back、step_forward、slower、faster、prev_score、next_score、connect、disconnect、kick_off、loop、live_delay。
    - 10 個は soccerwindow2 の SVG。5 個は、Web 版の形を soccerwindow2 の描き方で描き直したもの。
  - **描き方:** `viewBox="0 0 16 16"` で、明るい配色の色で描く。
  - **暗い配色用:** `icons/palette.txt` の色の対応で作る (例: fg `#303030` → `#e0e0e0`、paper `#ffffff` → `#505050`)。
  - **アプリのアイコン:** `icons/app/svg/rcssmonitor.svg` (約 100 KB)。モニタの画面に、RoboCup の公式ロゴ (PNG) を埋め込んだもの。
  - **ロゴのライセンス:** 記述はない。使い方の決まりは https://robocup.org/logo_guidelines にある。
- **rcssmonitor の配色 (W3):**
  - **設定:** `ui_color_scheme` = `system` / `light` / `dark` (既定は `system`)。
  - **メニュー:** View > UI Color Scheme。選んだらすぐ保存する。
  - **変えない所:** フィールド (2D と 3D) と 3D の HUD の色は、配色で変えない。

### E.2 方針

- **W1 (アイコン):**
  - **SVG:** rcssmonitor の SVG を `icons.ts` に取り込む。
  - **暗い配色:** 暗い配色のときは、`palette.txt` の対応で色を置き換えた SVG を使う。
  - **描き直すとき:** 配色が変わったときだけ、アイコンを描き直す (再生ボタンの直し `a5d1605` と同じく、毎フレームは作り直さない)。
  - **live_delay:** live_delay のアイコンも取り込み、W8 で使う。
- **W1 (favicon):**
  - `index.html` に `<link rel="icon">` を置く。
  - 単一 HTML では、data URI で埋め込む。
- **W3 (配色):**
  - **設定:** `ui_color_scheme` を足す。
  - **メニュー:** View > UI Color Scheme で選ぶ。
  - **切り替え方:** `index.html` の CSS 変数を、ルートの属性 (`data-theme`) と `prefers-color-scheme` の両方で切り替える。
  - **ブラウザの部品:** CSS の `color-scheme` も指定し、入力欄やスクロールバーなどのブラウザの部品も配色に合わせる (今は指定がない)。
  - **変えない所:** フィールドの色は変えない (rcssmonitor と同じ)。

### E.3 章の初めに決めること

- **Web 版にだけあるアイコン:** 3D と Viewpoints のアイコンを、rcssmonitor の描き方で描き直すか、今のまま残すか。
  - → rcssmonitor の描き方で描き直す (U32)。
- **favicon:** RoboCup のロゴを使うか。使うなら、ロゴの使い方の決まりを確かめる。単一 HTML は約 100 KB 大きくなる。
  - 調べたこと: 約 100 KB は、ロゴを埋め込んだ SVG の大きさ。rcssmonitor の PNG なら、16 px で 690 B、32 px で 1.7 KB。ロゴの使い方の決まり (https://robocup.org/logo_guidelines) は、ロゴを使えるのを RoboCup のパートナーと参加チームに限り、メディアでの使用は事前に事務局に相談するよう求めている。ロゴの加工やアイコンでの使い方は書いていない。
  - → ロゴを使わず、rcssmonitor のアプリのアイコンと同じモニタの枠に、ピッチを描く (U33)。
- **ライセンス:** soccerwindow2 由来のアイコンのライセンスを確かめ、README の謝辞に書く。
  - 調べたこと: soccerwindow2 (手元の `dc684f9`) と rcssmonitor は、どちらも GPLv3 またはそれ以降 (ソースの冒頭に「either version 3, or (at your option) any later version」)。アイコンに別のライセンスの記述はない。このリポジトリ (GPL-3.0-or-later) と合う。

### E.4 変更するファイル (見込み)

- `src/ui/icons.ts`
- `src/ui/toolbar.ts`
- `src/ui/menubar.ts`
- `src/options/settings.ts`
- `index.html`
- `README.md`
- `docs/parity.md`

### E.5 テスト

- **単体テスト:**
  - 色の対応で、暗い配色用の SVG ができること。
  - `ui_color_scheme` の保存と読み込み。
- **E2E テスト:**
  - 配色を選ぶとページの色とアイコンが変わること。
  - 再生ボタンがクリックで止まること (今のテストを残す)。
  - favicon があること。

### E.6 完了条件

- ツールバーのアイコンが rcssmonitor と同じ絵になる。
- 配色を手で選べる。
- favicon が出る。
- テストが通り、`docs/parity.md` を直す。

### E.7 実装 (2026-12-02)

章の初めに、E.3 を調べた。そのうえで、Web 版にだけある 3D と Viewpoints のアイコンを rcssmonitor の描き方で描き直すこと (U32) と、favicon に RoboCup のロゴを使わず、モニタの枠にピッチを描くこと (U33) を決めた。

- **W1 (アイコン):**
  - `icons.ts` に、rcssmonitor の `icons/svg/` の 15 個の SVG の中身を、明るい配色の色のまま写した。元のファイルの説明 (soccerwindow2 のどのファイルの写しか) も、コメントに残した。
  - 色の対応 `ICON_PALETTE` (rcssmonitor の `palette.txt` の 13 の役割) を持つ。`iconSvg(name, scheme)` は、暗い配色では明るい色を暗い色に置き換える (S20)。
  - 3D と Viewpoints のアイコンを、16×16 の格子と `palette.txt` の色で描いた (U32)。
    - 3D: LIVE と同じ角ばった字で「3D」を、`fg` の色で描く。
    - Viewpoints: 四隅のかぎ (`fg`) の中に、ピッチ (`field` の緑と、`field_line` の白い中央の線) を描く。
  - Live Delay のアイコン (`liveDelay`) も取り込んだ。ツールバーにはまだ置かない (W8 で使う)。
  - `toolbar.ts` の `setScheme()` は、見せている配色が変わったときだけ、すべてのボタンのアイコンを描き直す。再生ボタンは、再生中なら停止のアイコンを描く。
- **W1 (favicon):** `src/ui/favicon.svg` (1.3 KB) を作った。
  - 絵: rcssmonitor の `make_rcssmonitor_svg.py` と同じモニタの枠 (黒いベゼル、銀色の縁、支柱、台) の画面に、ピッチ (緑の地に、白い外枠、中央の線、センターサークル、ペナルティエリア) を描いた (U33)。画面はピッチの縦横比 (27×17.5) にした。
  - 埋め込み: `index.html` から `?inline` で参照し、分割ビルドと単一 HTML の両方に data URI で埋め込む (S21)。`?inline` がないと、単一 HTML でも別のファイルになった。開発サーバでも出る。
- **W3 (配色):**
  - `color-scheme.ts` を足した。
    - 設定の選択肢 `UI_COLOR_SCHEMES` (system、light、dark)、メニューの文字とツールチップ (rcssmonitor のステータスのヒント)、`effectiveScheme()` を持つ。
    - `ColorScheme` は、選んだ配色をルートの `data-theme` に書く (system では消す)。システムの配色の変化 (`matchMedia`) も見て、見せている配色が変わったらツールバーに伝える。
  - `index.html`: 色の変数を `light-dark()` で 1 か所に書き、ルートの `color-scheme` を `light dark` にした。`data-theme` が `light` か `dark` のときは、`color-scheme` をそれだけにする (S19)。入力欄、選択欄、スクロールバーも配色に合う。
  - 設定 `ui_color_scheme` (既定は `system`) を足した。URL パラメータでも指定できる (保存しない)。
  - View > UI Color Scheme (System、Light、Dark) を、rcssmonitor と同じく Full Screen と Preference のあいだに置いた。選んだらすぐ保存する (rcssmonitor と同じ)。
  - フィールド (2D と 3D) の色は変えない。
- **文書:**
  - README: View の説明に配色を足し、ライセンスの節に謝辞を書いた (ツールバーのアイコンは rcssmonitor のもので、10 個は soccerwindow2 のもの。人型は Quaternius のマネキン)。
  - `docs/parity.md`: ツールバーのアイコン、UI の配色、アプリのアイコンの行を足し、URL パラメータの行に `ui_color_scheme` を足した。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト 34 ファイル 334 件が通った。足したテスト (`test/unit/icons.test.ts`) は次のとおり。
    - アイコンの一覧 (rcssmonitor の 15 個と、3D、Viewpoints)。
    - どのアイコンも、`palette.txt` の明るい色だけを使うこと (rcssmonitor の決まり)。
    - 暗い配色では、色だけが暗い色に置き換わること。
    - 配色の決め方 (システムの配色、選んだ配色)。
    - `ui_color_scheme` の既定、保存と読み込み、URL パラメータ。
  - 分割ビルドと単一 HTML ができた。どちらも favicon を data URI で持ち、別のファイルを作らない。
  - Chromium の E2E テスト 81 件が通った。足したテストは次のとおり (`test/e2e/settings.spec.ts`)。
    - 既定ではシステムの配色に従い、途中で変わっても追うこと。
    - View > UI Color Scheme で選ぶと、ページの背景とアイコンの色が変わり、システムの配色に左右されないこと。再生と停止でも、アイコンがその配色の色のままであること。
    - 選んだらすぐ保存され、読み込み直しても残ること。メニューのチェックとツールチップ。
    - URL パラメータで指定でき、保存しないこと。
    - ページのアイコンが SVG の data URI で、32×32 の絵として読めること。
  - 再生ボタンがクリックで止まるテスト (`test/e2e/player.spec.ts`) は、そのまま通った。
  - 1 回目の全体の実行で、3D の審判のテスト (擬似サーバからのライブ) が 1 件落ちた。単独で 5 回、全体でもう一度動かすと通った。`docs/todo.md` のフレークの項目に書いた。
  - Chromium で、明るい配色と暗い配色のツールバーと、favicon (16 px と 32 px) のスクリーンショットを撮り、見た目を確かめた。

## §F ライブの時計

W24。

### F.1 現状と移植の元

- **Web 版:**
  - **描く時刻:** ライブでは、`app.ts` の `scenePosition()` が描く時刻を決める。最新の 1 つ前のフレームから、新しいフレームが届いた時刻 (`lastFrameAt`) からの経過で補間する。
  - **遅れ:** 1 サイクル遅れ。
- **rcssmonitor:** `src/view3d/interpolate.cpp` の `LiveClock::advance(target, elapsed, latest)`。
  - **跳ぶとき:** 初めてのとき、または目標との差が `SNAP` (2 サイクル) を超えたら、目標へ跳ぶ。
  - **進め方:** それ以外は、time += clamp(elapsed, 0, `MAX_ELAPSED` 1) × clamp(1 + (target − time) / `TIME_CONSTANT` 3, 0, 2)。
  - **範囲:** [0, latest] に収め、後ろへは戻らない。
  - **作った理由:** フレームが届くたびに描く時刻が最大 ±0.17 サイクル跳び、速いボールが 0.3〜0.5 m 跳んで見えた。
  - **遅れ:** 2 サイクル (`LIVE_DELAY`)。人型の振りかぶりをログと同じに見せるため。

### F.2 方針

- **先に確かめる:** 擬似サーバ (`npm run replay-server`) で、今の作りで速いボールがカクつくかを確かめる。
- **時計を移す:**
  - `LiveClock` を `src/view/render3d/interpolate.ts` に移す (three.js に依存しない、単体テストできる形)。
  - `scenePosition()` からそれを使う。
- **遅れ:** 1 サイクルのまま。2 サイクルにするかは、W29 で人型の振りかぶりを移すときに決める。
- **W8 の土台:** W8 (遅延ライブ) は、この時計の目標をずらして作る (§6.2)。

### F.3 章の初めに決めること

- **カクつきがないとき:** カクつきが見えなかったときも、時計を入れるか。rcssmonitor と同じ作りにしておくと、W8 を移しやすい。
  - 調べたこと: 擬似サーバで測ると、今の作りでは 3D の描く時刻が跳んでいた (F.7 の表)。この問いは起きず、計画どおり時計を入れた。

### F.4 変更するファイル (見込み)

- `src/view/render3d/interpolate.ts`
- `src/ui/app.ts`
- `docs/parity.md`

### F.5 テスト

- **単体テスト:** 時計が跳ぶ条件、追いつく速さ、後ろへ戻らないこと。手本は rcssmonitor の `test_interpolate`。
- **E2E テスト:** ライブで、遅れて描くこと (今のテスト「shows a live game one cycle behind」) が変わらないこと。

### F.6 完了条件

- ライブの描く時刻が、時計で進む。
- テストが通る。

### F.7 実装 (2026-12-02)

章の初めに、F.2 のとおり、今の作りのライブの描く時刻を擬似サーバで測った。3D で跳びが測れたので、F.3 の問いは起きず、計画どおり時計を入れた。遅れは 1 サイクルのまま (F.2)。

- **測り方:** 擬似サーバ (`json-sample.rcg.gz`、1 サイクル 100 ms) に Chromium (ヘッドレス、WebGL はソフトウェア描画) でつなぎ、8 秒のあいだ、画面のフレームごとに描く時刻 (フレーム + 補間の割合) を記録した。むらなく進めば、1 回に「画面のフレームの間隔 / 100 ms」サイクル進む。それとの差を、跳び (多く進んだ) と止まり (少なく進んだ) として数えた。手元の `.tmp/` の使い捨ての Playwright のスクリプトで測り、コミットしない。
- **結果 (3D、1 秒に約 50 回の描画。差の大きさ、単位はサイクル):**

  | 作り | 平均 | 95% 点 | 最大 | 跳び > 0.05 | 止まり > 0.05 |
  |---|---|---|---|---|---|
  | 今の作り | 0.055 | 0.167 | 0.347 | 68 | 80 |
  | 時計 (描画の中の時刻で進める) | 0.055 | 0.132 | 0.278 | 107 | 91 |
  | 時計 (画面のフレームの時刻で進める。入れた作り) | 0.007 | 0.028 | 0.146 | 0 | 8 |
  | 参考: 時計で 2 サイクル遅れ | 0.006 | 0.018 | 0.033 | 0 | 0 |

  - 今の作りでは、フレームが届くたびに 0.17 サイクルほど跳んだ。速いボール (2.7 m/サイクル) なら 0.45 m ほどになる。
  - 2D (描画が軽く、1 秒に 60 回) では、今の作りでも跳びはほとんどなかった (跳び 1、止まり 3)。手元の擬似サーバは送る間隔がそろっていて、画面のフレーム (16.7 ms) の 6 回分にちょうど合うため。
  - 入れた作りで残った 8 回の止まりは、どれも、次のフレームが少し遅れて届き、時計が最新のフレームに追いついたところ。1 サイクル遅れでは余裕が小さいため。2 サイクル遅れにすると、なくなった。W29 で遅れを決めるときの材料として、`docs/todo.md` の W24 に書いた。
- **時計 (`src/view/render3d/interpolate.ts`):** rcssmonitor の `src/view3d/interpolate.cpp` から移した。three.js に依存しない。
  - `LIVE_DELAY` (1)、`liveTime(frameCount, sinceNewest, delay)`: 最新の `delay` 前のフレームから、最新のフレームが届いてからのサイクル数だけ進んだ時刻。最新のフレームの先へは進まない。
  - `positionAt(frameCount, time)`: 時刻を、描くフレームと補間の割合にする。
  - `LiveClock`: rcssmonitor と同じ定数 (追いつく時定数 `TIME_CONSTANT` 3 サイクル、跳ぶ距離 `SNAP` 2 サイクル、1 回に進む上限 `MAX_ELAPSED` 1 サイクル)。速さは 0〜2 倍で、戻らない。`reset()` で、次に目標へ跳ぶ。
  - rcssmonitor の遅延ライブ (W8) のための `delay_frames` と `waitingLive()` は、W8 で移す。`liveTime()` の `delay` の引数だけ持つ。
- **`app.ts` の `scenePosition()`:** ライブでは、`liveTime()` を目標に `LiveClock` を進め、`positionAt()` で描くフレームを決める。ライブでないときは時計を `reset()` する。
  - 時計の経過と、新しいフレームが届いてからの時間は、どちらも画面のフレームの時刻 (`tick(now)` の `now`) で測る (S22)。初めは、時計の経過を描画の中の時刻 (`performance.now()`) で測ったが、跳びが減らなかった (上の表の 2 行目)。描画に 20 ms ほどかかるソフトウェア描画では、描画の中の時刻が画面のフレームの時刻からずれ、16.7 ms の間隔でも 33.3 ms の間隔でも同じだけ進んでいた。
- **文書:** `docs/parity.md` の「接続とライブ表示」に、ライブの 3D の描く時刻の行を足した。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト 35 ファイル 342 件が通った。足したテスト (`test/unit/live-clock.test.ts`、rcssmonitor の `test_interpolate` の `positionOfLive` と `liveClock` の場面を、1 サイクル遅れに合わせた) は次のとおり。
    - ライブの時刻: 1 サイクル遅れ、遅れたときは最新まで、フレームが少ないとき、`delay` が 2 のとき。
    - フレームと割合 (範囲の外を含む)。
    - 時計: 初めは目標へ跳ぶこと。1 秒に 60 回描き、フレームが 15 ms まで早く・遅く届くとき、目標は 1 回に 0〜0.33 サイクル進むが、時計は 0.12〜0.18 サイクルに収まること (rcssmonitor の場面はフレームが描画にちょうど合うので、決まったゆらぎを足した)。先にいるときは遅く、戻らないこと。後ろにいるときは速く、2 倍までであること。離れたら跳ぶこと。最新の先へ進まず、1 回に `MAX_ELAPSED` までであること。`reset()` の後は目標へ跳ぶこと。
  - 分割ビルドと単一 HTML ができた。
  - Chromium の E2E テスト 81 件が通った。今のテスト「shows a live game one cycle behind, to move smoothly」に、描く時刻が戻らず、最新の 2 つ前から最新までにあることの確かめを足した (単独で 3 回通った)。
  - 擬似サーバで、上の表のとおり、3D の描く時刻が跳ばなくなったことを測った。

## §G ログを開けないときのエラーのダイアログ

W の番号はない (rcssmonitor のメッセージボックス)。U34〜U37。2026-12-03 に足した。`docs/todo.md` §4.2 の項目。

### G.1 現状と移植の元

- **Web 版 (develop `97a0f98`):** ログを開けないときは、ステータスバーの文 (`#load-result`) に出すだけ。ステータスバーの文は小さく、開く前の案内と同じ所に出るので、失敗に気づきにくい (2026-12-03。ユーザがバイナリの rcg を開いたとき)。
  - **ファイルの中身を読めないとき:** Open Game Log、開くボタン、ドロップ、URL から読んだ後。`app.ts` の `parse()` が `NAME: 理由` を出す。理由は、`src/io/load.ts` の `LogFormatError` (展開できない、空のファイル、対応しない形式 (バイナリの rcg v1〜v3)、show のレコードがない) か、解析の Worker の失敗。バイナリでは `old.rcg: unsupported log format: binary v3 (not supported)`。
  - **URL が正しくないとき:** `openUrl()` が `Cannot open the log: 理由` を出す (URL パラメータ `log` で、http でも https でもない URL を渡したときなど)。
  - **URL から読めないとき:** `downloadFailed()` が出す。
    - HTTP の誤り: `NAME: HTTP 404 Not Found` (ツールチップに URL)。
    - 読めない (CORS、https のページからの http:// (mixed content)、つながらない): `Cannot read NAME: 理由. Download it and open the file.` と、URL を新しいタブで開くリンク (Download)。
  - ログの一覧 (RMW-02) から開いたときも、URL から開くのと同じ経路を通る。
- **rcssmonitor (develop `d68ce41`、`main_window.cpp`):**
  - `openGameLogFile()`: 読めないときは `QMessageBox::critical` (題名「Error」、`Failed to read [ファイル]`)、空のときは `Empty log file [ファイル]`。ステータスバーは「Ready」に戻す。`--auto-quit-mode` なら、その後に終わる。
  - `openGameLogUrl()`: 正しくない URL は `QMessageBox::warning` (題名「Open Game Log from URL」、理由)。
  - `showDownloadError()`: ダウンロードの失敗は `QMessageBox::warning` (題名「Open Game Log from URL」、`Cannot open the game log from\nURL\n\n理由`)。

### G.2 方針

- **出すとき (U35):** ログを開けないときすべて。ファイルの中身を読めないとき、URL が正しくないとき、URL から読めないとき。ログの一覧から開いたときと、URL パラメータ `log` で開いたときも同じ。
  - ダウンロードを止めたとき (別のログを開いた、サーバにつないだ) は、失敗ではないので出さない。
- **ダイアログ (S23):** `src/ui/dialogs/error-dialog.ts` に、About と同じモーダルの `<dialog>` (OK だけ) を作る。
  - 題名: ファイルを読めないときは「Error」、URL のときは「Open Game Log from URL」(rcssmonitor と同じ)。
  - 本文: ステータスバーと同じ文。HTTP の誤りでは、URL も書く (ステータスバーではツールチップにある)。
  - リンク (U37): URL から読めないとき (ステータスバーに Download のリンクを出すとき) は、ダイアログにも同じリンクを置く。
- **ステータスバー (U36):** 今の文とリンクを残す。
- **1 度に 1 つ (S24):** 前のエラーのダイアログが開いていれば、閉じてから出す。
- **対象外:** ライブの接続の失敗 (rcssmonitor もステータスバーに出す)、ログの一覧の読み込みの失敗 (一覧のダイアログの状態の行に出す)。どちらもログを開く失敗ではない。

### G.3 章の初めに決めること

- **読めない形式の文:** バイナリの rcg (v1〜v3) のときの文 (`unsupported log format: binary v3 (not supported)`) に、読める形式 (JSON と、テキストの v4〜v6) の案内を足すか。足すなら、ステータスバーの文も同じにする。→ 2026-12-03 に、足すと決めた (U38)。

### G.4 変更するファイル (見込み)

- `src/ui/dialogs/error-dialog.ts` (新規)
- `src/ui/app.ts`
- `index.html` (`<style>`)
- `src/io/load.ts` (G.3 で案内を足すとき)
- `test/e2e/load-file.spec.ts`、`test/e2e/open-url.spec.ts`、`test/e2e/log-browser.spec.ts`
- `docs/parity.md`、README、`docs/todo.md`

### G.5 テスト

- **E2E テスト:**
  - バイナリのファイルを開くと、題名「Error」のダイアログに、ステータスバーと同じ文が出る。OK で閉じ、ステータスバーの文は残る。
  - URL: 正しくない `log` パラメータ、HTTP の誤り (404)、読めない (CORS) のそれぞれで、題名「Open Game Log from URL」のダイアログが出る。読めないときだけ、ダイアログに Download のリンクがある。
  - ログの一覧から開いて読めないとき。
  - 続けて失敗したとき、ダイアログは 1 つ。
  - 今の E2E テストのうち、失敗の後にページを操作するもの (ステータスバーの Download のリンクを押すなど) は、ダイアログを閉じてから操作するように直す。モーダルのダイアログが開いている間は、ページのほかの部分を押せないため。
- **単体テスト:** ダイアログは DOM の部品なので、E2E テストで確かめる。

### G.6 完了条件

- ログを開けないとき、エラーのダイアログが出る。
- テストが通る。
- ユーザが、バイナリの rcg や読めない URL で確かめる。

### G.7 実装 (2026-12-03)

章の初めに、G.3 の項目を決めた: 読めない形式の文に、読める形式の案内を足す (U38)。

- **エラーのダイアログ (`src/ui/dialogs/error-dialog.ts`):** `showErrorDialog(parent, title, message, { detail, link })`。
  - About と同じ `formDialog` の、OK だけのモーダルの `<dialog>` (S23)。OK に初めからフォーカスを置くので、Enter でも Escape でも閉じる。
  - 本文の下に、`detail` (URL) と `link` (Download) を置ける。
  - 1 度に 1 つ (S24): 開いている前のダイアログは、閉じて取り除いてから出す (同じ `id` の要素を 2 つ置かない)。
- **`src/ui/app.ts`:** ログを開けないときの 3 か所を、`loadFailed(title, text, url, link, reason)` にまとめた。ステータスバーに今と同じ文とリンクを出し (U36)、同じ文でダイアログを出す (U35)。
  - ファイルの中身を読めないとき (`parse()`): 題名「Error」。URL から読んだファイルも同じ (rcssmonitor も、ダウンロードしたファイルを `openGameLogFile()` で開く)。
  - URL が正しくないとき (`openUrl()`): 題名「Open Game Log from URL」。
  - URL から読めないとき (`downloadFailed()`): 題名「Open Game Log from URL」。本文の下に URL を出す。読めない (CORS、mixed content、つながらない) ときは、Download のリンクも置く (U37)。HTTP の誤りでは置かない (サーバにないため)。
  - ダウンロードを止めたとき (別のログを開いた、接続した) は、今までどおり何も出さない。
- **読めない形式の文 (U38、`src/io/load.ts` の `unsupportedFormatMessage()`):**
  - バイナリ: `unsupported log format: binary v3. This monitor reads JSON and text (v4 to v6) game logs; rcssmonitor reads the binary ones.`
  - 形式がわからない (`ULG` の後が 2〜6 でない): 同じ文の前半まで。
  - `describeFormat()` のバイナリの文から「(not supported)」を除いた (読めないことは、上の文で言う)。
  - rcssmonitor と同じ見分け方なので、ログでないファイル (たとえば HTML) も「binary v1」になる。
- **`index.html`:** ダイアログの本文と URL を、どこででも折り返す。幅は Open Game Log from URL と同じ。
- **文書:** `docs/parity.md` §5 の「ログを開く」「URL を指定してログを開く」「バイナリ rcg v1〜v3」の行、README の Usage、`docs/todo.md` (§4.2 の項目を片付けた。§6 の CI のフレークの 6 回目)。
- **確かめたこと:**
  - lint、format:check、型検査が通った。
  - 単体テスト (`test/unit/load.test.ts`): 読めない形式の文 (バイナリと、わからない形式)。
  - E2E テスト:
    - `load-file.spec.ts`: バイナリのファイルで、題名「Error」のダイアログに、ステータスバーと同じ文が出る。OK に初めからフォーカスがある。続けて失敗してもダイアログは 1 つ。OK と Escape で閉じ、ステータスバーの文は残る。閉じた後にログを開ける。
    - `open-url.spec.ts`:
      - CORS で読めない URL: 題名「Open Game Log from URL」、本文、URL、Download のリンク (押すとダウンロードになる)。閉じた後も、ステータスバーにリンクが残る。
      - HTTP 404: リンクがない。
      - 正しくない `log` パラメータ。
      - URL から読んだ、ログでないファイル: 題名「Error」。
    - `log-browser.spec.ts`: 一覧から開いて 404 のとき。閉じた後も一覧は開いたまま。
    - 失敗の後にステータスバーのリンクを押す今のテストは、ダイアログを閉じてから押すように直した。
  - 単体テストと E2E テストの数、ビルドは、記録の章に書いた。

## §H 観客席の最上段

W28 (観客席、§C) の直し。W の番号はない。U43〜U45、S25。2026-12-06 に足した。`docs/todo.md` §4.3 の項目。

### H.1 現状と移植の元

- **Web 版 (develop `ef3c4ee`、`src/view/render3d/stands.ts`):**
  - スタンドは 8 段で、段ごとに 2 つの面を持つ。踏み面には絵の段の帯の下の部分 (観客の脚と座席の座面) を貼り、その後ろの次の段までの蹴上げには帯の上の部分 (胴と頭と座席の背) を貼る (`standMesh()`)。
  - 最上段には蹴上げがない (段のループの `k < S.rows - 1`)。背の壁は最上段の踏み面の高さ (`standTop()`、7.08 m) までなので、最上段の観客は脚と座面だけが描かれ、その後ろには空が見える。2026-12-05 にユーザが見つけた。
  - 絵 (`standImage()`) は、最上段の帯にも座席と観客を描いている。最上段の帯の上の部分 (胴と頭) は、どの面にも貼られない。
- **rcssmonitor (develop `d68ce41`、`src/view3d/stands_3d.cpp`):** 同じ作りで、段のループは `k < STAND_ROWS - 1`、`top()` は `WALL + (STAND_ROWS - 1) * RISER`。観客が Web 版の半分の大きさなので (U28)、目立ちにくい。

### H.2 方針

- **最上段は床だけ (U44、S25):** `standImage()` で、最上段の帯全体を踏み面の色 (`STEP_TREAD`) で塗り、座席、観客、通路の階段、出入口を描かない。帯の上の部分も踏み面の色にする (形には貼られないが、遠くで絵が縮小されたとき、通路の奥の縁に別の色がにじまないように)。最上段は、スタンドの後ろの端の通路に見える。
- **形は変えない (S25):** `standMesh()`、`standTop()`、`standDepth()`、`insideStand()` は変えない。段の数、高さ、奥行きも同じ。
- **ほかの段は同じ:** 観客の並びと色は段ごとのハッシュ (`chance()`) で決まるので、ほかの段の絵は変わらない。
- **説明:** ファイルの冒頭の説明と、段のループの説明 (the last tread goes back to the back wall) に、最上段が通路であることを書く。
- **rcssmonitor (U45):** 追従 Issue を作って知らせる (§5.4)。rcssmonitor のコードは変えない。

### H.3 章の初めに決めること

- なし (直し方は U44 で決めた)。

### H.4 変更するファイル (見込み)

- `src/view/render3d/stands.ts`
- `test/unit/look3d.test.ts`
- `docs/parity.md` (3D 表示の行の観客席の文)、`docs/todo.md` (§4.3 の項目)

### H.5 テスト

- **単体テスト (`test/unit/look3d.test.ts` の観客席):**
  - 最上段の帯のすべての画素が、踏み面の色になる (座席、観客、階段がない)。
  - 通路の階段は、最上段を除くすべての段に塗られる (今のテストは、すべての段を見ている)。
  - 今の、観客の偏り (ファンが自分の側に固まる、ゴール裏はキーパーのチーム) と、スタンドごとに違う絵のテストが、そのまま通る。
- **E2E テスト:** 変えない (形と設定は変わらない)。
- **見た目:** ユーザが、ブラウザで最上段が通路に見えることを確かめる。

### H.6 完了条件

- 最上段に座席と観客が描かれず、通路に見える。
- テストが通る。
- ユーザが、ブラウザで見た目を確かめる。

### H.7 実装 (2026-12-06)

- **`src/view/render3d/stands.ts`:**
  - `standImage()` の段のループで、最上段 (`r === S.rows - 1`) は、帯全体 (蹴上げの部分も) を踏み面の色 (`STEP_TREAD`) で塗り、座席、観客、階段、出入口を描かずに次へ進む (U44、S25)。
  - ほかの段は今と同じ。観客の並びと色を決める `chance()` は段ごとの座席の値なので、最上段を描かなくても変わらない。
  - `standMesh()`、`standTop()`、`standDepth()`、`insideStand()` は変えていない。
  - ファイルの冒頭の説明 (最上段は通路。rcssmonitor との違い)、段のループの説明 (the last tread, the walkway)、`standImage()` の説明を直した。
- **単体テスト (`test/unit/look3d.test.ts` の観客席の観客の項目):**
  - 4 つのスタンドで、最上段の帯のすべての画素が踏み面の色であること、その下の段にはファンがいることを確かめる。
  - 通路の階段が塗られることは、最上段を除くすべての段で確かめるようにした。
  - 直しを一時的に外すと、最上段の帯に踏み面の色でない画素が 25,700 あって落ちることを確かめ、元に戻した。
- **文書:** `docs/parity.md` の 3D 表示の行に、最上段は通路にすることと、rcssmonitor との違い、追従 Issue を書いた。`docs/todo.md` §4.3 の項目を片付けた。
- **確かめたこと:** `bash .tmp/check-all.sh` が通った: lint、format:check、typecheck、単体テスト (52 ファイル、637 件。項目は足さず、今の項目に確かめることを足した)、build、build:single、Chromium の E2E テスト (101 件)。ユーザが、ブラウザで最上段が通路に見えることを確かめた。

## 6. 単独の計画書にする機能

着手するときに単独の計画書を作る。その計画には、それ自身の計画 ID を振る。計画 Issue は、この計画の計画 Issue のサブ Issue にする。ここには、範囲と課題だけを書く。

### 6.1 ログの一覧 (W2)

- **単独の計画書:** [`2026-12-03-00_log-browser.md`](2026-12-03-00_log-browser.md) (計画 ID RMW-02、計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/25)。2026-12-03 に作った。下の範囲と課題は、計画の作成の前に書いたもの。決めたことは、その計画書にある。
- **範囲:** rcssmonitor の File > Browse Game Logs と同じもの。
  - 出どころ: GitHub のリポジトリ (Git Trees API)、archive.robocup.info (h5ai)、Apache / nginx のページのリンク。
  - 出どころの追加と削除。
  - 絞り込み: チーム、相手、結果、日付。
  - ファイル名の解釈 (日時、チーム名、得点、PK の得点)。
  - 一覧のキャッシュ (GitHub は 1 時間、archive は 1 日)。
- **CORS:** GitHub と archive.robocup.info はブラウザから読める (§2.3)。Apache / nginx は、CORS を許さないサーバなら、案内を出すだけにする (開発計画 §5「URL を指定してログを開く」と同じ)。
- **課題:**
  - **API の上限:** GitHub の API は、認証なしでは 1 時間に 60 回まで。キャッシュの置き場所は、localStorage か IndexedDB。
  - **HTML の解釈:** Apache / nginx の HTML は、`src/io/` で解釈する。`src/io/` は DOM に依存させないので、`DOMParser` を使わずに書く。
  - **ダイアログ:** 作り (出どころの一覧、絞り込み、木の表示) と、URL から開く機能 (`fetch-log.ts`) をどう使い回すか。
- **規模:** rcssmonitor で約 4,800 行。

### 6.2 宙を飛ぶボールと遅延ライブ (W7、W8)

- **単独の計画書:** [`2026-12-03-01_ball-flight-live-delay.md`](2026-12-03-01_ball-flight-live-delay.md) (計画 ID RMW-03、計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36)。2026-12-03 に作った。下の範囲と課題は、計画の作成の前に書いたもの。決めたことは、その計画書にある。
- **W7 (宙を飛ぶボール):** rcssmonitor の `src/view3d/ball_flight_3d.cpp` (約 1,000 行) を移す。
  - **区間:** キック、タックル、キャッチ、衝突、プレイモードの変化、置き直しで区間に切る。
  - **浮かせ方:** 初速、次に触るまでの距離、パスの線の上の相手などから、浮かせるかと最高点を決める。
  - **弾道:** 重力 9.8 m/s² の放物線と、反発係数 0.6 のバウンド。
  - **決まった見た目:** キックの時刻と選手から作る値で決めるので、止めても戻しても同じ見た目になる。
  - **設定:** `ball_flight_3d` (既定はオフ)。
  - **効く所:** ボール、影、軌跡、キーパーの姿勢。
- **W8 (遅延ライブ):**
  - **設定:** `live_delay` (既定はオフ) と `live_delay_seconds` (既定 3 秒、1〜7 秒、0.5 秒刻み)。
  - **遅らせるもの:** 2D と 3D、スコアと時刻の表示をそろえて遅らせる。
  - **UI:** ツールバーのボタン (§E の live_delay のアイコン) と、時刻の欄の「LIVE -3.0 s」。
  - **ボール:** ライブでは、終わりがわかった区間だけを飛ばす。
- **課題:**
  - 宙を飛ぶボールの判定を、ログの再生とライブで同じにすること。
  - 審判の操作は、すぐサーバに届く (画面は数秒前を描いている) ことの見せ方。
- **前提:** §F の時計。

### 6.3 人型の動き (W29)

- **単独の計画書:** [`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md) (計画 ID RMW-06、計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/55)。2026-12-05 に作った。下の範囲と課題は、計画の作成の前に書いたもの。決めたことは、その計画書にある。素材の大きさの見込みは、その計画書の 2.3 で出し直した (下の「2.3 MB、3.5 MB 前後」は、rcssmonitor のマネキンを圧縮なしで数えた値だった)。
- **範囲:** rcssmonitor の 3D の計画 §0.2 の W29 と、そこに挙げた 7-2〜7-5、9-4b、9-5a、9-5b の作業。
  - 位相をそろえた歩きと走り。
  - 方向つきの歩きと走り。
  - 傾き。
  - キックの瞬間。
  - 首、頭、胸の分け方。
  - 動作のクリップ。
  - その場の向き変え。
  - 人の体と個性 (W9 と重なる)。
- **課題:**
  - **作りの変更:** 姿勢を、描くたびにフレームだけから作り直す。three.js の AnimationMixer をやめ、クリップを自前で読む見込み。
  - **素材:** 2.3 MB。単一 HTML は 3.5 MB 前後になる見込み。
    - Quaternius の UAL と Base Characters (CC0)。
    - 100STYLE の BVH (CC BY 4.0。出典の表示が要る)。BVH を読むか、前もって glb に変える。
  - **ほかの項目との関係:**
    - W24 の 2 サイクル遅れ。
    - W25 の人型の拡大倍率。
    - W27 の影の高さ。
    - W16 の簡易な影の幅。
- **規模:** rcssmonitor で、動きの中心だけで約 5,400 行、テストで約 6,000 行。
- **W9 (人型パック):** この計画の後で入れるかを決める (U6)。

## 7. テスト

### 7.1 方針

- **単体テスト:** 計算 (`overlay-math.ts`、`interpolate.ts`、`scene-math.ts` などの three.js に依存しない所) は、単体テストで確かめる。rcssmonitor の単体テストの場面と値を手本にする (S4)。
- **E2E テスト:** 単一 HTML を file:// で開いて、Chromium と Firefox で行う。
  - 3D は、テスト用のフック (`window.rcssmonitorWeb`) で描いた物の数や位置を確かめる。
  - 3D の fps は E2E テストでは測らない (CLAUDE.md)。影 (W16)、芝 (W21)、なめらかな縁 (W23)、観客席 (W28) の重さは、GPU で動かしたブラウザで `fps_3d` を使って測る。

### 7.2 各章のコミットの前

- **確認:** CI と同じ確認 (lint、format:check、typecheck、test、build、build:single、test:e2e) を手元で通す。
- **文書:** `docs/parity.md` を直す。利用者に見える変更は README にも書く。リリースノートは、プレリリースのときに書く。

## 8. 対象外

- **入れないと決まったもの:** W4 デスクトップから起動する、W5 審判の笛、W6 画像と動画の出力 (U3)。W4 と W6 は `docs/todo.md` §7 (対象外) に書いた。W5 は将来また検討するので、`docs/todo.md` §3 (将来の拡張) に書いた (U19)。
- **Web 版そのものの拡張:** W10 ドラッグで選手を動かす、W11 msg の一覧 (S2)。`docs/todo.md` §3 にある。
- **デスクトップ版の作業:** rcssmonitor の TODO の §1 (T1〜T17)。
- **見送りの項目:** §4 の検討で見送りにした項目はない。W9 (人型パック) は対象外ではなく未決で、W29 の後で決める (U6)。

## 9. 記録

### 2026-12-02: 計画の作成

- **ユーザの求め:** rcssmonitor に足された機能のうち、Web 版にないものを、一つずつ検討しながら移す。rcssmonitor の TODO の項目を `docs/todo.md` に写し、移す計画を作る。
- **ユーザが決めたこと:** 移植は 20.0.0 の前にプレリリースで出す (U1)。採否は計画書の確定前にまとめて決める (U2)。
- **調べたこと:**
  - rcssmonitor (develop `70e9b72`) の TODO §2、3D の計画 §0.2、総合の計画、アイコンの計画、リモートのログの計画と、そのソースを調べた。
  - Web 版 (develop `c99fbd5`) の今の作りを、項目ごとに調べた (§4 の「Web 版の今」)。
  - archive.robocup.info と GitHub の API が `Access-Control-Allow-Origin: *` を返すことを確かめた (§2.3)。
- **転記:** `docs/todo.md` に §4「デスクトップ版 rcssmonitor からの移植」を足した。
  - W1〜W3、W7〜W9、W12〜W29 を §4 に写した。番号は rcssmonitor と同じにした。
  - 入れないと決まっている W4〜W6 は、§7 (対象外) に書いた。
  - W10 と W11 は、§3 の項目に番号を書き添えた。
  - 前の §4〜§6 は §5〜§7 になった。
- **気づいたこと (rcssmonitor の文書):**
  - 総合の計画の U21 は「W1〜W11」と書くが、TODO の §2 は W29 まである。
  - 3D の計画 §0.2 の W14 は「I で戻す」と書くが、今の rcssmonitor は I をピッチ脇の視点にしている。
  - どちらも §5.4 の追従 Issue に書く。
- **この後:** §4 の表を一行ずつ検討し、採否と順序を決める。

### 2026-12-02: 採否と順序の検討

- §4 の表を一行ずつ検討し、採否を決めた (U4〜U17)。
  - 入れる: W1〜W3、W7、W8、W12〜W29。W1 と W2 は U3 による。
  - 未決: W9。W29 の後で決める (U6)。
  - 入れない: W4〜W6 (U3)。この検討で見送りにした項目はない。
  - Claude の勧めと違うのは W21 (リアルな芝) だけ。Claude は rcssmonitor の T13 の結論を待つ未決を勧めたが、ユーザは入れると決めた (U12)。§C に、芝の現状、方針、章の初めに決めること (前の設定の移し方、シェーダの作り方)、テストを足した。
- 検討の中で決めた細部:
  - W3 では、CSS の `color-scheme` も指定する (§E)。
  - W17 では、タッチの端末で説明を読む方法を §B の初めに決める (U10)。
  - W20 で既定の 3D のボールが実寸になることを、リリースノートに書く (U11)。
  - W24 の遅れは 1 サイクルのままにし、2 サイクルにするかは W29 で決める (U14)。
- 順序は §5.1 の案のとおりにし、20.0.0-beta.5 は §A の後に出す (U18)。
- 直したこと: §D に「I キーの割り当てを決める」と書いていたが、Web 版はすでに I でピッチ脇の視点、Ctrl+I で次の視点になっていて、今の rcssmonitor と同じだった (rcssmonitor が Web 版から移した)。§3.3 と §D.3 からその項目を消し、§D.1 を直した。
- `docs/todo.md` §4 の各項目に、決めた結果を書き添えた。
- W5 (審判の笛) について、ユーザが Web 版でも作れるかを尋ねた。
  - 作れる。Web Audio API で鳴らせる。音は rcssmonitor が合成した WAV 2 つ (計 93 kB) を使うか、合成を移せる。
  - ブラウザの自動再生の制限 (クリックなどの操作まで音を出せない) への案内が要る。
  - ユーザは、この計画では入れないまま (U3) にし、将来また検討すると決めた (U19)。`docs/todo.md` の §7 から §3 へ移し、検討のメモを書いた。
- この後: 計画を確定する。計画 ID を振り、計画 Issue、章 (§A〜§F) とプレリリースのサブ Issue、rcssmonitor への追従 Issue (§5.4) の案を示す。

### 2026-12-02: 計画の確定

- ユーザが計画を確かめ、Issue の案を了承した。
- 計画 ID を RMW-01 にした。このリポジトリで最初の計画 Issue。
- 計画 Issue (ラベル `plan`): https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9
- サブ Issue (章 §A〜§F とプレリリース): https://github.com/hidehisaakiyama/rcssmonitor-web/issues/10 〜 https://github.com/hidehisaakiyama/rcssmonitor-web/issues/16。「Phase と Issue」の表に書いた。
- rcssmonitor への追従 Issue: https://github.com/rcsoccersim/rcssmonitor/issues/81。計画 Issue に blocked by を付けた (§5.4)。
- これらを Project (owner `hidehisaakiyama`、number 4) に加え、Status を Todo にした。
- 単独の計画 (W2、W7 と W8、W29) の Issue は、それぞれの計画書を作るときに、その計画の ID で作る。
- Issue の本文にある計画書への URL は、作業ブランチ `docs/desktop-port-plan` のパスで書いた。develop に取り込んだ後、develop のパスへ直す。
- この後: このブランチを PR で develop に取り込む。その後、ユーザの確認を受けて §A に着手する。

### 2026-12-02: §A 3D の小さな直し

- §A の初めに、W13 の古いログを ±180° として読むこと (U20) と、W25 で人型の 1.2 倍も掛けること (U21) を決めた。
- W12、W13、W19、W25、W26、W27 を実装した (A.7)。
- 確かめたこと: lint、format:check、型検査、単体テスト 292 件、2 つのビルド、E2E テスト 142 件。Firefox の 3D の 24 件は、サンドボックスの中では X の画面に接続できないので、ユーザがサンドボックスの外で `xvfb-run -a` で動かした。詳しくは A.7。
- `docs/todo.md` §4 の W12、W13、W19、W25、W26、W27 を片付けた。
- この後: ユーザの確認を受けて、§A を取り込み、20.0.0-beta.5 を出す (§5.3)。その後、§B に着手する。

### 2026-12-02: 20.0.0-beta.5 の準備

- §A を develop に取り込んだ後に、ユーザの確認を受けて、beta.5 の準備を始めた (5.3.1)。
- 版を 20.0.0-beta.5 にし、リリースノートを書き、README の版を直し、`docs/todo.md` §1 の再生ボタンの項目を片付けた。
- 確かめたこと: lint、format:check、型検査、単体テスト 292 件、2 つのビルド、Chromium の E2E テスト 71 件が通った。ビルドした単一 HTML の版は 20.0.0-beta.5 になった。この準備はコードを変えないので、Firefox の E2E テストは develop と main の CI で確かめる。
- この後: develop に push して CI を確かめ、develop を main に取り込み、ユーザがタグを付ける。その後、§B に着手する。

### 2026-12-02: §B 設定ダイアログと 3D の設定

- §B の初めに、W23 はレンダラを作り直して切り替えること (U22)、点線をチェックボックス、ラジオボタン、グループの見出しにも引くこと (U23)、タッチの端末のために Descriptions を置くこと (U24) を決めた。
  - W23 の案 2 を調べて、three.js では描き先に色を線形のまま書くので、半透明の重なり方が変わるとわかった (B.3)。
- W17、W18、W20、W22、W23 を実装した (B.7)。設計上の判断 S9〜S11 を足した。
- 確かめたこと: lint、format:check、型検査、単体テスト 302 件、2 つのビルド、Chromium の E2E テスト 75 件、ダイアログと FPS の表示のスクリーンショット。Firefox の E2E テスト 75 件と、GPU のある Chrome での FPS の表示 (GPU の時間) となめらかな縁の切り替えは、ユーザが確かめた。詳しくは B.7。
- `docs/todo.md` §4 の W17、W18、W20、W22、W23 を片付けた。§6 の CI のフレークの項目に、2026-12-02 の develop で 2 つのフレークが同時に起きたことを書き足した。
- 手元の rcssmonitor のクローンは develop の `f2898ed` で、計画の作成時の `70e9b72` より 2 コミット前だった。その 2 コミットは出力 (W6) の直しで、§B で読んだファイルは同じ。
- この後: push して CI を確かめる。§B を取り込んだ後、ユーザの確認を受けて §C に着手する。

### 2026-12-02: §C 3D の見た目

- §C の初めに、古い値を新しい既定に寄せて読むこと (U25)、簡易な影をぼかしの絵を貼った板で描くこと (U26)、芝のシェーダを今の材質に差し込み、差し込む先の名前をテストで確かめること (U27) を決めた。
  - 芝のシェーダの 2 案を比べた (C.3)。案 2 (自前のシェーダ) でも three.js の名前への頼り方は大きくは減らないので、案 1 にした。
  - rcssmonitor の T13 は未決のままだったので、3 択を入れた。
- W16、W21、W28 を実装した (C.7)。設計上の判断 S12〜S15 を足した。
- ユーザが、Firefox の E2E テストと、内蔵 GPU のブラウザでの影と芝の重さを確かめた (C.6)。
- ユーザが、観客席の座席が選手に比べて小さすぎると指摘した (rcssmonitor でも感じていた)。§C の中で倍率 1、1.6、2、2.4 を試作して見比べ、ユーザが倍率 2 に決めた (U28)。rcssmonitor と完全に同じ機能は目指さない。rcssmonitor には、ユーザが別に Issue を作る。
- 確かめたこと: lint、format:check、型検査、単体テスト 316 件、2 つのビルド、Chromium の E2E テスト 76 件、スクリーンショット。詳しくは C.7。
- `docs/todo.md` §4 の W16、W21、W28 を片付けた。
- この後: コミットして push し、CI を確かめる。§C を取り込んだ後、ユーザの確認を受けて §D に着手する。

### 2026-12-02: §D 3D の操作とフォーカス点

- §D の初めに、中ボタンのドラッグで寄せる操作を残すこと (U29) と、3D で注視点への線を描いた頭の中心から引くこと (U30) を決めた。どちらも rcssmonitor の今の作りを調べて、それに合わせた。
- W14、W15 を実装した (D.7)。設計上の判断 S16〜S18 を足した。
- ユーザが Firefox の E2E テストとブラウザでの操作を確かめた。そのとき、人型 (マネキン) の注視点の線が、頭の中心ではなく後頭部や首の上から出ていて違和感があると指摘した。ユーザは、§D の中で直すことに決めた (U31)。人型の線を、頭の骨とともに動く、描いた頭の中心から引くようにした (D.7)。
- 確かめたこと: lint、format:check、型検査、単体テスト 328 件、2 つのビルド、Chromium の E2E テスト 79 件、2D と 3D のスクリーンショット、人型の頭の中心の印。詳しくは D.7。
- `docs/todo.md` §4 の W14、W15 を片付けた。
- 直した後、ユーザが Firefox の E2E テストとブラウザで人型の線を確かめた。
- Z と X の E2E テストを直した。3D で開いたアプリでは、2D の倍率は 2D を最初に描くときに画面に合わせて決まるが、テストは 2D に切り替えた直後、その描画の前に倍率を読むことがあった。読む前に描かせ (`renderNow()`)、倍率が 1 より大きいことも確かめるようにした。Chromium でこのテストが通ることを確かめた。
- この後: コミットして push し、CI を確かめる。§D を取り込んだ後、ユーザの確認を受けて §E に着手する。

### 2026-12-02: §E アイコンと配色

- §E の初めに、E.3 を調べた。soccerwindow2 と rcssmonitor のライセンスは GPLv3 またはそれ以降で、このリポジトリと合う。RoboCup のロゴの使い方の決まりは、ロゴを使えるのをパートナーと参加チームに限っている。
- ユーザが、3D と Viewpoints のアイコンを rcssmonitor の描き方で描き直すこと (U32) と、favicon に RoboCup のロゴを使わず、モニタの枠にピッチを描くこと (U33) を決めた。
- W1、W3 を実装した (E.7)。設計上の判断 S19〜S21 を足した。
- 確かめたこと: lint、format:check、型検査、単体テスト 334 件、2 つのビルド、Chromium の E2E テスト 81 件、ツールバーと favicon のスクリーンショット。詳しくは E.7。
- `docs/todo.md` §4 の W1、W3 を片付けた。フレークの項目に、手元で 1 回落ちたテストを書き足した。
- ユーザが、Firefox の E2E テストを動かし (すべて通った)、ツールバーと favicon の見た目を確かめた。
- この後: コミットして push し、CI を確かめる。§E を取り込んだ後、ユーザの確認を受けて §F に着手する。

### 2026-12-02: §F ライブの時計

- 作業の環境を別のマシンに移した。Node.js 24、依存パッケージ、Playwright のブラウザがそろい、CI と同じ確認が通ることを確かめてから始めた。
- §F の初めに、F.2 のとおり、今の作りのライブの描く時刻を擬似サーバで測った。3D で、フレームが届くたびに 0.17 サイクルほど跳んでいたので、F.3 の問いは起きず、計画どおり時計を入れた。遅れは 1 サイクルのまま。
- W24 を実装した (F.7)。rcssmonitor の `LiveClock` を移し、画面のフレームの時刻で進める (設計上の判断 S22)。3D の描く時刻の跳びは、平均 0.055 から 0.007 サイクルになった。
- 確かめたこと: lint、format:check、型検査、単体テスト 342 件、2 つのビルド、Chromium の E2E テスト 81 件、擬似サーバでの測定。詳しくは F.7。
- `docs/todo.md` §4 の W24 を片付け、2 サイクル遅れにしたときの測定を、W29 で決めるときの材料として書いた。
- ユーザが Chrome (GPU) で擬似サーバのライブの 3D を見ていると、しばらくしてデスクトップのセッションが落ちた。カーネルのログから、Chrome のジョブで amdgpu の GPU が止まり、GPU のリセットで gnome-shell が異常終了したとわかった。同じマシンで、ほかの負荷の高い処理も動いていた。
  - §F は描く時刻を変えただけで、GPU に送る描画の中身と回数は変えていない。サンドボックスの中で同じ設定のライブの 3D を長く動かしても、three.js の資源は増えなかった。
  - 通常の使い方でも起きうるので、原因を後で突き止める。`docs/todo.md` §2 に、起きたこと、ログの要点、調べることを書いた。
  - §F の確かめは、GPU を使わない描画で行う (Firefox の E2E テストはソフトウェア描画で動く。ブラウザでは、Chrome を SwiftShader で開く)。
- この後: ユーザが Firefox の E2E テストを動かし、GPU を使わない描画のブラウザでライブの 3D を確かめる。その後、コミットして push し、CI を確かめる。§F で総合の計画の章 (§A〜§F) は終わる。

### 2026-12-03: §F の確かめ

- ユーザが Firefox の E2E テストを動かした (すべて通った)。
- ユーザが、ほかの負荷の高い処理を止めて (VS Code のコンパイルなどは動いていた)、Chrome (GPU) で擬似サーバのライブの 3D を見直した。デスクトップは落ちず、動きに違和感はなかった。`docs/todo.md` §2 の GPU の項目に書き足した。
- この後: コミットして push し、CI を確かめる。§F で総合の計画の章 (§A〜§F) は終わる。

### 2026-12-03: §6.1 の計画書

- §6.1 ログの一覧 (W2) の単独の計画書 [`2026-12-03-00_log-browser.md`](2026-12-03-00_log-browser.md) を作り、確定した。
- 計画 ID は RMW-02。計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/25 を、この計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue にした。「Phase と Issue」の §6.1 の行に書いた。
- ユーザが決めたこと (その計画書の D2〜D5): 出どころは 3 種類すべて、一覧のキャッシュは localStorage、Phase は 3 つ。rcssmonitor が URL から開く機能に足したもの (コピーの保存、最近の URL、URL のドロップ、ログのキャッシュ、Ctrl+Shift+O) は入れない。
- この後: その計画書のブランチ (`docs/log-browser-plan`) を PR で develop に取り込む。その後、ユーザの確認を受けて、その計画の Phase 1 に着手する。

### 2026-12-03: §G の追加

- ログの一覧の計画 (RMW-02) の Phase 2 を確かめるとき、ユーザがバイナリの rcg を開き、読めないことがステータスバーにしか出ず、気づきにくいと気づいた。rcssmonitor はメッセージボックスを出す。
- ユーザが決めたこと: RMW-02 を取り込んだ後に、この計画の章 §G として入れる (U34)。ログを開けないときすべてに出す (U35)。ステータスバーの文も残す (U36)。URL から読めないときは、ダイアログにも Download のリンクを置く (U37)。
- §G の章 (G.1〜G.6) と、S23、S24 を書いた。「Phase と Issue」の表、§3.3、§4 の表、§5.1 に §G を足した。`docs/todo.md` §4.2 の項目から §G へつないだ。
- ブランチは、develop (`97a0f98`。RMW-02 を取り込んだもの) から切った `feature/load-error-dialog`。この章の計画も、このブランチでコミットする。
- ユーザが章の案と Issue の案を確かめた。§G の Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/31 を、この計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue として作り、Project に加えて Todo にした。「Phase と Issue」の表に書いた。Issue の本文の計画書への URL は、作業ブランチのパスで書いた。取り込みの後、develop のパスへ直す。
- この後: ユーザの確認を受けて §G に着手する。

### 2026-12-03: §G ログを開けないときのエラーのダイアログ

- ユーザの確認を受けて、`feature/load-error-dialog` で §G に着手した。
- G.3 の項目をユーザが決めた: 読めない形式の文に、読める形式の案内を足す (U38)。
- エラーのダイアログ (`src/ui/dialogs/error-dialog.ts`) を作り、ログを開けないときの 3 か所 (ファイルの中身、正しくない URL、URL から読めないとき) から出すようにした。読めない形式の文に案内を足した。詳しくは G.7。
- `docs/parity.md` §5、README、`docs/todo.md` (§4.2 の項目を片付け、§6 に CI のフレークの 6 回目を書いた) を直した。
- 確かめたこと: lint、format:check、型検査、単体テスト 42 ファイル 514 件、2 つのビルド、Chromium の E2E テスト 93 件 (足した 4 件と、直した 3 件を含む) が通った。
- この後: コミットして push し、CI を確かめる。ユーザが、バイナリの rcg と読めない URL で確かめ、Firefox の E2E テストを動かす。その後、`feature/load-error-dialog` を PR で develop に取り込む。

### 2026-12-03: 20.0.0-beta.6 の準備

- §G を develop (`9f10ab5`) に取り込んだ後、ユーザが、次にプレリリース 20.0.0-beta.6 を出すと決めた (U39)。
- プレリリースの Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/33 を、この計画の計画 Issue のサブ Issue として作った (beta.5 の https://github.com/hidehisaakiyama/rcssmonitor-web/issues/16 と同じ形)。「Phase と Issue」の表に書いた。
- 版を上げ、リリースノートを書き、README を直した。初めは手元の develop で準備したが、ユーザから、develop には直接コミットしない決まりだと指摘を受けた。develop から切った `feature/release-20.0.0-beta.6` でコミットし、PR で取り込むことにした。`docs/release.md` の手順 1 と 3 も、ブランチと PR で進めるように直した。詳しくは 5.3.2。
- リリースノートの既知の制限に、GPU が一度止まってデスクトップのセッションが落ちた件 (`docs/todo.md` §2) を書くことを、ユーザが了承した。
- この後: 5.3.2 の「この後」のとおり。

### 2026-12-03: §6.2 の計画書

- §6.2 宙を飛ぶボールと遅延ライブ (W7、W8) の単独の計画書 [`2026-12-03-01_ball-flight-live-delay.md`](2026-12-03-01_ball-flight-live-delay.md) を作り、確定した。
- 計画 ID は RMW-03。計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36 を、この計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue にした。「Phase と Issue」の §6.2 の行に書いた。
- ユーザが決めたこと (その計画書の D2〜D6):
  - Phase は 3 つ (ログの再生で飛ぶボール、遅延ライブ、遅延ライブで飛ぶボール)。
  - 遅延ライブの間の審判の操作: すぐ送り、知らせに画面の遅れを添える。Referee メニューの Change Playmode は、最新のフレームのボールから始める。
  - キーパーの高低のキャッチは W29 に回す。
  - URL の `live_delay` は秒数も受ける。
- rcssmonitor に、遅延ライブの Change Playmode のボールの位置の Issue https://github.com/rcsoccersim/rcssmonitor/issues/86 を作った。
- この後:
  - その計画書のブランチ (`docs/ball-flight-live-delay-plan`) を PR で develop に取り込む。
  - その後、ユーザの確認を受けて、その計画の Phase 1 に着手する。

### 2026-12-05: 20.0.0-beta.7 の準備

- §6.2 (RMW-03) は、2026-12-04 に develop に取り込まれた (取り込みは、その計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36 に記録した)。その後に、CI の高速化 (RMW-04) と、開発用の依存パッケージの直しの Phase 1 (RMW-05) も取り込まれた。どちらもこの計画の外の計画で、配布物は変えていない。
- RMW-05 の Phase 1 を develop (`4c5398a`) に取り込んだ後、ユーザが、次にプレリリース 20.0.0-beta.7 を出すと決めた (U40)。
- プレリリースの Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/52 を、この計画の計画 Issue のサブ Issue として作った (beta.6 の https://github.com/hidehisaakiyama/rcssmonitor-web/issues/33 と同じ形)。「Phase と Issue」の表に書いた。
- ユーザが、Release ワークフローの E2E テストを beta.7 では変えないと決めた (U42)。
- ユーザが、リポジトリを個人の管理のままにし、移転は当面計画しないこと、正式リリース 20.0.0 は rcssserver 20.0.0 の後に出すことを決めた (U41)。README とリリースノートの正式リリースの文を直し、`docs/release.md` に書き添えた。
- 版を上げ、リリースノートを書き、README を直した。詳しくは 5.3.3。
- 確かめたこと: lint、format:check、型検査、単体テスト 44 ファイル 553 件、2 つのビルド、Chromium の E2E テスト 100 件が通った。単一 HTML に版 20.0.0-beta.7 が入り、20.0.0-beta.6 は残っていない。
- この後: 5.3.3 の「この後」のとおり。beta.7 を出した後に、rcssmonitor の追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 にコメントで知らせる。

### 2026-12-05: §6.3 の計画書

- §6.3 人型の動き (W29) の単独の計画書 [`2026-12-05-00_figure-motion.md`](2026-12-05-00_figure-motion.md) を作り、確定した。
- 計画 ID は RMW-06。計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/55 を、この計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue にした。「Phase と Issue」の §6.3 の行に書いた。
- ユーザが決めたこと (その計画書の D3〜D8):
  - Phase は 5 つ (土台と歩きと走り、動作とライブの 2 サイクル遅れ、後ろと横の歩きと走りとその場の向き変え、動作のクリップ、人の体と個性)。
  - 人の体は最後の Phase で、圧縮して入れる。同梱の 100STYLE の BVH は実行時に読む。
  - W24 のライブの遅れは 2 サイクルにする (U14 に書き添えた)。
  - 拡大倍率の設定 `figure_scale_3d` (既定 1.0) を足し、選手ごとの身長の比を掛ける。
  - 素材の出典は、設定ダイアログの Model の下、Help > About、README に出す。
- U6 (W9)、U17 に、決めたことを書き添えた。§6.3 の素材の大きさの見込み (2.3 MB、3.5 MB 前後) は、rcssmonitor のマネキンを圧縮なしで数えた値だったので、その計画書の 2.3 で出し直した (人の体を入れて約 2.2 MB)。
- この後:
  - その計画書のブランチ (`docs/figure-motion-plan`) を PR で develop に取り込む。
  - その後、ユーザの確認を受けて、その計画の Phase 1 に着手する。

### 2026-12-06: §H の追加

- 2026-12-05 にユーザが、観客席 (W28、§C) の最上段の観客が脚だけ描かれていることに気づいた (`docs/todo.md` §4.3)。最上段に蹴上げがなく、後ろに空が見える。rcssmonitor も同じ作り。
- ユーザが決めたこと: この計画の章 §H として、計画 RMW-07 の後、プレリリース 20.0.0-beta.8 の前に直す (U43)。最上段は床だけにする (U44)。rcssmonitor に追従 Issue で知らせる (U45)。
- §H の章 (H.1〜H.6) と、S25 を書いた。「Phase と Issue」の表、§3.3、§4 の表、§5.1、§5.4 に §H を足した。`docs/todo.md` §4.3 の項目から §H へつないだ。
- ブランチは、develop (`ef3c4ee`。RMW-07 を取り込んだもの) から切った `feature/stands-top-row`。この章の計画も、このブランチでコミットする。
- ユーザが章の案と Issue の案を確かめた。§H の Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/67 を、この計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue として作った。rcssmonitor への追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/89 を作り、§H の Issue に blocked by を付けた (§5.4)。どちらも Project に加えて Todo にした。「Phase と Issue」の表に書いた。Issue の本文の計画書への URL は、作業ブランチのパスで書いた。取り込みの後、develop のパスへ直す。
- この後: ユーザの確認を受けて §H に着手する。

### 2026-12-06: §H 観客席の最上段

- ユーザの確認を受けて、`feature/stands-top-row` で §H に着手した。
- 観客席の絵の最上段の帯を踏み面の色だけで塗り、通路にした。スタンドの形とほかの段は変えていない。詳しくは H.7。
- `docs/parity.md` の 3D 表示の行と、`docs/todo.md` §4.3 の項目 (片付けた) を直した。
- 確かめたこと: lint、format:check、型検査、単体テスト 52 ファイル 637 件、2 つのビルド、Chromium の E2E テスト 101 件が通った。足したテストは、直しを外すと落ちる。ユーザが、ブラウザで見た目を確かめた。
- この後: コミットして push し、CI を確かめる。その後、`feature/stands-top-row` を PR で develop に取り込む。

### 2026-12-07: 20.0.0-beta.8 の準備

- §H は、2026-12-06 に develop に取り込まれた (取り込みは、この計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 に記録した)。その前に、人型の動き (RMW-06) と Smooth Edges (RMW-07) も取り込まれた。
- ユーザが、プレリリース 20.0.0-beta.8 を出すこと、Release ワークフローは変えないこと、出した後に rcssmonitor の追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 に知らせることを決めた (U46)。
- プレリリースの Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/69 を、この計画の計画 Issue のサブ Issue として作った (beta.7 の https://github.com/hidehisaakiyama/rcssmonitor-web/issues/52 と同じ形)。「Phase と Issue」の表に書いた。
- 版を上げ、リリースノートを書き、README と `docs/parity.md` を直した。詳しくは 5.3.4。
- 確かめたこと: lint、format:check、型検査、単体テスト 52 ファイル 637 件、2 つのビルド、Chromium の E2E テスト 101 件が通った。単一 HTML は 2,153,510 バイトで、版 20.0.0-beta.8 が入り、20.0.0-beta.7 は残っていない。
- この後: 5.3.4 の「この後」のとおり。beta.8 を出した後に、rcssmonitor の追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 にコメントで知らせる。

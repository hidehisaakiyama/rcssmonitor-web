# Smooth Edges を次にページを開いたときから効かせる 計画

| 項目 | 内容 |
|---|---|
| 作成日 | 2026-12-06 |
| 最終更新日 | 2026-12-06 |
| 対象 | develop (`684f432`。計画 RMW-06 を取り込んだもの) |
| ブランチ | develop から切った `feature/smooth-edges-next-load` で、計画書と Phase 1 を作り、PR で develop に取り込む (D4) |
| 計画 ID | RMW-07 |
| 計画 Issue | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/64 |
| 関連 | [`docs/todo.md`](../todo.md) §2 の GPU の項目 (3D を GPU で長く描くと、GPU が止まり、デスクトップのセッションが落ちることがある)。総合の計画 [`2026-12-02-00_desktop-port.md`](2026-12-02-00_desktop-port.md) §B (B.3、B.7)、U13、U22 (W23 のなめらかな縁は、切り替えたときにレンダラを作り直す。この計画で変える)。総合の計画 RMW-01 の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 (そのサブ Issue にはしない。D5) |

## Phase と Issue

| Phase | 内容 | 実装の記録 | Issue |
|---|---|---|---|
| 1 | なめらかな縁を、文脈を作り直さずに、次にページを開いたときから効かせる。設定ダイアログで知らせ、README に回避策を書く (§4.1。D1〜D3、S1〜S7) | 4.1.2 (2026-12-06) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/65 |

## 1. 目的と方針

### 目的

ふだんの Chrome (ANGLE が OpenGL) と Ubuntu 24.04 の Mesa (radeonsi) の組み合わせで、Smooth Edges (`antialias_3d`) を切り替えるたびに WebGL の文脈を作り直すことが、GPU を止め、デスクトップのセッションを落とすきっかけになっていた (`docs/todo.md` §2)。切り替えても文脈を作り直さないようにし、そのきっかけをなくす。

### 方針

- **文脈は 1 ページに 1 つ:** 3D の WebGL の文脈は、そのページで初めて 3D にしたときに作り、ページを閉じるまで使い続ける。なめらかな縁は、その文脈を作るときにだけ読む (D1、S1)。
- **知らせる:** 切り替えがすぐには効かないことを、設定ダイアログと README で知らせる (D2、D3)。
- **ほかのきっかけは扱わない:** Smooth Edges のほかにも、落ちるきっかけは残っている (`docs/todo.md` §2)。この計画では扱わず、GPU の項目は開いたままにする (§8)。

## 2. 現状

### 2.1 Web 版 (develop `684f432`)

- **作り直し:** `Render3D.setAntialias()` (`src/view/render3d/render3d.ts`) は、新しい `WebGLRenderer` を新しい canvas で作って古い canvas と入れ替え、古い文脈を `dispose()` と `forceContextLoss()` で捨てる。影の地図と GPU のタイマーも作り直す。総合の計画 U22 で、この作り方にした。
- **呼ぶ所:** `App.configure3d()` (`src/ui/app.ts`) が、3D の設定のどれかが変わるたびに呼ぶ。新しい文脈を作れなかったときは、設定を前の値に戻し、ステータスバーに「The smooth edges could not be changed: ...」を出す。
- **初めの文脈:** 3D のレンダラは、そのページで初めて 3D にしたときに `new Render3D({ antialias: settings.antialias3d })` で作る。2D に戻しても捨てず、次に 3D にしたときに使い回す。
- **設定ダイアログ:** 3D のタブの Rendering の Smooth Edges。ツールチップの最後に「Changing it makes the 3D view again: a moment.」とある。ツールチップの文は、Descriptions をオンにすると項目の下にも出る。タブの Default は、なめらかな縁をオンに戻す。
- **URL:** `?antialias_3d=off` で、ページを開いたときから切れる (設定の読み込みと同じ)。
- **テスト:** `test/e2e/view3d.spec.ts` の 2 つ。
  - 「shows the frames per second and changes the smooth edges, as set in the 3D tab」: 切ると、レンダラが作り直されて 2 つ目になり、文脈の antialias が切れることを確かめる。CI でときどき新しい文脈を作れないので、補助の関数 `setSmoothEdges` が 1 度だけやり直す。
  - 「keeps the renderer when WebGL cannot be had for the smooth edges」: 新しい文脈を作れないとき、前のレンダラが残り、設定が戻ることを確かめる。

### 2.2 落ちる不具合 (`docs/todo.md` §2 の要約)

- AMD Raphael の内蔵 GPU、Ubuntu 24.04 (linux-firmware 20240318、Mesa 25.2.8)、Chrome 158 で起きた。
- Chrome の ANGLE を Vulkan にすると (`--use-angle=vulkan`。RADV を通る)、同じ切り替えをしても落ちなかった。Firefox でも落ちなかった (2026-12-05)。
- ふだんの Chrome で Smooth Edges の切り替えを何度も繰り返すと落ちた。Chromium の GPU プロセスと radeonsi の組み合わせで起きる不具合と見ている。同じ症状の報告がほかのアプリにもある (`docs/todo.md` §2)。
- Smooth Edges を切り替えなくても落ちたことがある (見ているうちに、ほかの 3D の設定を切り替えているうちに)。

## 3. 決定事項

### 3.1 ユーザの決定

| # | 決定 | 決めた日 |
|---|---|---|
| D1 | Smooth Edges は、切り替えても WebGL の文脈を作り直さず、次にページを開いたときから効かせる。総合の計画 U22 を変える | 2026-12-05 (`docs/todo.md` §2 の調べの後)。2026-12-06 (計画の作成時) にあらためて確かめた |
| D2 | 切り替えがすぐには効かないことを、設定ダイアログに出す。ツールチップ (と Descriptions) に書き、3D を表示した後に切り替えたときは、ステータスバーにも知らせる | 2026-12-05 (ツールチップなど)。知らせ方は 2026-12-06 (計画の作成時) |
| D3 | README に、Chrome の問題であることと回避策 (ANGLE を Vulkan にする、Firefox を使う) を書く | 2026-12-05 |
| D4 | ブランチは `feature/smooth-edges-next-load` の 1 本にし、計画書と Phase 1 を同じブランチで作り、PR を 1 つにする | 2026-12-06 (計画の作成時) |
| D5 | 計画 Issue は、総合の計画 RMW-01 の計画 Issue (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9) のサブ Issue にしない。デスクトップ版の移植に伴う作業ではないため | 2026-12-06 (計画の作成時) |

### 3.2 設計上の判断 (Claude)

| # | 判断 | 理由 |
|---|---|---|
| S1 | なめらかな縁は、3D のレンダラを作るとき (そのページで初めて 3D にしたとき) にだけ読む。そのページでまだ 3D を開いていなければ、2D のうちに切り替えた値は、初めて 3D にしたときから効く | 文脈を作り直さずに、ページを開き直すより早く効く。文脈を作るのは 1 ページに 1 度のまま |
| S2 | `Render3D.setAntialias()` と、新しい文脈を作れなかったときに設定を戻す処理を消す。その E2E テスト「keeps the renderer when WebGL cannot be had for the smooth edges」と、補助の関数 `setSmoothEdges` も消す | 使わなくなる。CI でときどき文脈を作れなかった揺らぎも、このテストから消える |
| S3 | ステータスバーの知らせは、3D のレンダラがあるときに Smooth Edges の設定が変わったら出す (Default による変化も含む)。今の文脈と違う値になったら「次にページを開いたときから効く」、同じ値に戻ったら「今の描き方のまま」を出す。ほかの 3D の設定が変わっただけのときは出さない | ほかの設定の変化のたびに出ると煩わしい。戻したときに前の知らせが残ると紛らわしい |
| S4 | `Render3D` の `inspect()` の `rendering` (`antialias`、`contextAntialias`、`renderers`、`gpuTimer`) は残す | 切り替えてもレンダラが 1 つのまま (`renderers: 1`) で、文脈が変わらないことを E2E テストで確かめられる |
| S5 | README には、Usage の後に節「Known issues」を新しく置き、Chrome と Linux と AMD の GPU の問題と回避策を書く。Getting it の「It runs in current Chrome and Firefox.」からその節を指す。Usage の 3D の文 (turn off the smooth edges) に、次にページを開いたときから効くことを書き足す | 使う人が読む所に置く。Smooth Edges のことだけでなく、落ちる不具合そのものと回避策を知らせる |
| S6 | 総合の計画 (`2026-12-02-00_desktop-port.md`) の U22 の行に、この計画で変えたことを書き足す。番号は振り直さない | 決定を変えるときは、元の行に経緯を書き足す (CLAUDE.md の「番号と参照」) |
| S7 | Phase は 1 つにする | 変える所が小さく、分けても確かめることが変わらない |

### 3.3 Phase の初めに決めること

- なし。

## 4. 設計

### 4.1 Phase 1: なめらかな縁を次にページを開いたときから効かせる

#### 4.1.1 設計

- **`Render3D` (`src/view/render3d/render3d.ts`):**
  - `setAntialias()` を消す (S2)。なめらかな縁は、コンストラクタの `antialias` で決まり、変わらない。外から読めるようにする (`readonly antialias`)。
  - ファイルの冒頭の説明と、`renderer` のコメント (Made again when the smooth edges change) を直す。
- **`App` (`src/ui/app.ts`):**
  - `configure3d()` から、`setAntialias()` の呼び出しと、作れなかったときに設定を戻す処理を消す (S2)。
  - 3D のレンダラがあるときに Smooth Edges の設定が変わったら、ステータスバーに 5 秒知らせる (S3)。文は、たとえば次のとおり (実装で決める)。
    - 今の文脈と違う値: `Smooth Edges Off: from the next time the page is opened`
    - 同じ値に戻った: `Smooth Edges On: as drawn now`
  - 前に見た値を覚えておき、それと比べて変わったときだけ出す。ほかの 3D の設定の変化では出さない。
  - レンダラを作る所 (`set3d()`) は変えない。そのときの設定で作る (S1)。
- **設定ダイアログ (`src/ui/dialogs/config-dialog.ts`):**
  - Smooth Edges のツールチップ (`ANTIALIAS_TOOLTIP`) の「Changing it makes the 3D view again: a moment.」を、次にページを開いたときから効くことに書き換える (D2)。たとえば「A change takes effect the next time the page is opened (or the 3D view is first shown), so that the 3D view is not made again.」。
  - 先頭の文 (Smooth the edges of the lines and the solids ...) は変えない。
- **README (S5):**
  - 節「Known issues」を Usage の後に置き、次を書く (D3)。
    - Linux で AMD の GPU を使うとき、Chrome の既定の描き方 (ANGLE が OpenGL で、Mesa の radeonsi を通る。Ubuntu 24.04 など) では、3D を描くうちに GPU が止まり、デスクトップのセッションが落ちることがある。
    - このアプリではなく、Chrome とドライバの問題で、Chromium を使うほかのアプリにも同じ報告がある。
    - 回避策: Chrome の ANGLE を Vulkan にする (`chrome://flags` の Choose ANGLE graphics backend を Vulkan にするか、`--use-angle=vulkan` で起動する)、または Firefox を使う。
    - WebGL の文脈の作り直しがきっかけになるので、Smooth Edges は次にページを開いたときから効く。
  - Getting it の「It runs in current Chrome and Firefox.」から、その節を指す。
  - Usage の 3D の「turn off the smooth edges」に、次にページを開いたときから効くことを書き足す。
- **文書:**
  - `docs/parity.md` の 3D 表示の行: 「なめらかな縁 (設定 `antialias_3d`、既定はオン) は WebGL の文脈の antialias で、切り替えるとレンダラを作り直す (... 作り直せないときは前のレンダラのまま設定を戻す)」を、「... 文脈を作るとき (ページを開いて初めて 3D にしたとき) にだけ読み、切り替えは次にページを開いたときから効く」と直す。rcssmonitor は 4 倍のマルチサンプリングの描き先に描いて写すことと、three.js でそうしない理由は残す。
  - 総合の計画の U22 の行に、この計画で変えたことを書き足す (S6)。
  - `docs/todo.md` §2 の GPU の項目に、Smooth Edges のきっかけをなくしたことを書き足す。項目は閉じない。

#### 4.1.2 実装 (2026-12-06)

- **`Render3D`:** `setAntialias()` を消した。`renderer` は `readonly` にし、なめらかな縁はコンストラクタで決まる公開の `readonly antialias` にした。ファイルの冒頭の説明と、`inspect()` の `rendering` の説明を直した (`renderers` は 1 のまま。S4)。
- **`App`:** `configure3d()` から `setAntialias()` の呼び出しと、設定を戻す処理を消した。前に見た設定の値 (`smoothEdgesSeen`。レンダラを作る前は null) と比べて変わったときだけ、ステータスバーに 5 秒知らせる (S3)。文は次のとおりにした。
  - レンダラと違う値: `Smooth Edges Off: from the next time the page is opened` (オンなら `On`)
  - レンダラと同じ値に戻った: `Smooth Edges On: as drawn now` (オフなら `Off`)
  - レンダラを作るときの `configure3d()` は値を覚えるだけなので、2D のうちに切り替えてから初めて 3D にしたときは出ない (S1)。
- **ツールチップ:** 最後の文を「A change takes effect the next time the page is opened (or the 3D view is first shown in it), so that the 3D view is not made again.」にした。先頭の文は変えていない。
- **README:** Usage の後に節「Known issues」を置き、Linux で AMD の GPU を使うときの Chrome の問題 (ANGLE が OpenGL で radeonsi を通る。GPU が止まり、デスクトップのセッションが落ちることがある)、Chromium を使うほかのアプリにも報告があること、回避策 (`chrome://flags` の Choose ANGLE graphics backend を Vulkan にするか `--use-angle=vulkan`、Firefox)、Smooth Edges が次にページを開いたときから効くことを書いた。Getting it の「It runs in current Chrome and Firefox」と、Usage の 3D の文から、その節を指した。
- **文書:** `docs/parity.md` の 3D 表示の行、総合の計画の U22 の行 (S6)、`docs/todo.md` §2 の GPU の項目を直した。
- **E2E テスト (`test/e2e/view3d.spec.ts`):**
  - 「shows the frames per second and changes the smooth edges, as set in the 3D tab」を「shows the frames per second, and the smooth edges from the next page, as set in the 3D tab」に書き換えた。確かめること:
    - 切っても `rendering` が切る前と同じ (`antialias: true`、`renderers: 1`) で、canvas も同じものが残る。
    - オフ、オン、オフの知らせの文。
    - 空の設定 (Sky) を切り替えても知らせが出ない。
    - 読み込み直すと `antialias: false`、`contextAntialias: false` で描く。
    - Default でオンに戻すと「from the next time the page is opened」が出て、そのページのレンダラは切れたまま。
  - 「makes the 3D view with the smooth edges set before it is first shown」を足した。2D のうちに切ってから初めて 3D にすると、`antialias: false`、`contextAntialias: false`、`renderers: 1` で作られ、知らせは出ない。
  - 「keeps the renderer when WebGL cannot be had for the smooth edges」と、補助の関数 `setSmoothEdges` を消した (S2)。
- **確かめたこと:**
  - `bash .tmp/check-all.sh` が通った: lint、format:check、typecheck、単体テスト (52 ファイル、637 件)、build、build:single、Chromium の E2E テスト (101 件。1 件を消し、1 件を足したので、数は前と同じ)。
  - 書き換えた 2 つのテストを、Chromium で 5 回ずつ (2 並列) 動かし、10 回とも通った。
  - Firefox はサンドボックスでは動かせないので、CI とユーザの `npm run test:e2e:firefox` で確かめる。
  - ユーザが、ふだんの Chrome (ANGLE が OpenGL) で確かめた。Smooth Edges を切り替えても、今のところデスクトップは落ちていない。Smooth Edges を切り、芝 (Grass) を Realistic 以外にすると、全画面でも 60 fps 出た。

## 5. Phase

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | `Render3D.setAntialias()` をやめ、なめらかな縁をレンダラを作るときにだけ読む。設定ダイアログのツールチップとステータスバーで知らせる。README に節「Known issues」を置く。`docs/parity.md`、総合の計画の U22、`docs/todo.md` §2 を直す | Smooth Edges を切り替えても、レンダラが 1 つのままで、文脈の antialias が変わらない。読み込み直すと新しい値で描く。手元の確認 (lint から Chromium の E2E テストまで) と、push と PR の CI が通る |

## 6. テスト

- **E2E テスト (`test/e2e/view3d.spec.ts`):**
  - 「shows the frames per second and changes the smooth edges, as set in the 3D tab」を書き換える。
    - 切ると、レンダラは 1 つのまま (`renderers: 1`) で、`antialias` と `contextAntialias` は変わらず、canvas も入れ替わらない。
    - ステータスバーに、次にページを開いたときから効くと出る。オンに戻すと、今の描き方のままと出る。
    - 切ったまま読み込み直すと、`antialias: false`、`contextAntialias: false` で描く。Default でオンに戻しても、そのページのレンダラは切れたまま。
  - 「keeps the renderer when WebGL cannot be had for the smooth edges」と `setSmoothEdges` を消す (S2)。
  - 2D のうちに Smooth Edges を切ってから初めて 3D にすると、切れた文脈で作られ (`renderers: 1`、`contextAntialias: false`)、知らせは出ない (S1、S3) テストを足す。
- **E2E テスト (`test/e2e/settings.spec.ts`):** ツールチップと Descriptions の文の確かめ (`/Smooth the edges/`、`Smooth Edges: Smooth the edges of the lines and the solids`) は、先頭の文を変えないので、そのまま通る見込み。
- **単体テスト:** 変えない (設定の読み書きは変わらない)。
- **手元:** lint、format:check、typecheck、単体テスト、build、build:single、Chromium の E2E テストを通す (`bash .tmp/check-all.sh`)。Firefox は、ユーザに `npm run test:e2e:firefox` を頼むか、CI で確かめる。
- **ユーザに頼む確認 (任意):** ふだんの Chrome (ANGLE が OpenGL) で Smooth Edges を何度切り替えても、3D の描画が途切れないこと。

## 7. 変更するファイル (見込み)

- `src/view/render3d/render3d.ts`
- `src/ui/app.ts`
- `src/ui/dialogs/config-dialog.ts`
- `test/e2e/view3d.spec.ts`
- `README.md`
- `docs/parity.md`
- `docs/plan/2026-12-02-00_desktop-port.md` (U22 の行)
- `docs/todo.md` (§2 の GPU の項目)
- この計画書

## 8. 対象外

- **ほかのきっかけ:** ウィンドウの大きさを変える、影、芝、人型のモデルの切り替えなど、文脈はそのままで GPU の資源を作り直す操作 (`docs/todo.md` §2)。Smooth Edges を切り替えなくても落ちたことがあるが、この計画では扱わない。`docs/todo.md` §2 の GPU の項目は開いたままにし、残ることとして書く。
- **文脈が失われたときの扱い:** `webglcontextlost` を受けて知らせ、作り直すこと (`docs/todo.md` §2 の「アプリでできること」)。この計画では扱わない。上と同じく、`docs/todo.md` §2 に残ることとして書く。
- **ほかの作り方:** 二つの文脈を使い回す案と、rcssmonitor のように一つの文脈のままマルチサンプリングの描き先に描く案 (`docs/todo.md` §2)。D1 で採らなかった。
- **リリースノート:** この変更は、次のプレリリース (20.0.0-beta.8) のリリースノートに書く。その準備は、この計画とは別に行う。

## 9. 記録

### 2026-12-06: 計画の作成

- `docs/todo.md` §2 の GPU の項目と、なめらかな縁の今の作り (§2.1) を確かめた。
- ユーザが、2026-12-05 の決定のまま進めること (D1〜D3)、ステータスバーでも知らせること (D2)、ブランチを 1 本にすること (D4)、計画 Issue を総合の計画のサブ Issue にしないこと (D5) を決めた。
- `docs/todo.md` §2 の GPU の項目に、この計画書と、対象外にしたこと (§8 のほかのきっかけと `webglcontextlost` の扱い) を書き足した。
- この後: 計画書の確認を受け、計画 ID を振り、計画 Issue と Phase 1 のサブ Issue の案を示す。

### 2026-12-06: 計画の確定

- ユーザが計画書を確認した。計画 ID を RMW-07 にした。
- 計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/64 (ラベル `plan`) と、Phase 1 のサブ Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/65 を作り、Project に加えた (Status は Todo)。総合の計画 RMW-01 のサブ Issue にはしない (D5)。
- Issue の本文の計画書の URL は、作業ブランチ (`feature/smooth-edges-next-load`) のパスで書いた。取り込んだ後に、develop のパスへ直す。
- この後: ユーザの確認を受けて、同じブランチで Phase 1 を始める。

### 2026-12-06: Phase 1 なめらかな縁を次にページを開いたときから効かせる

- `Render3D.setAntialias()` と、設定を戻す処理を消し、なめらかな縁をレンダラを作るときにだけ読むようにした。3D を表示した後に切り替えたときは、ステータスバーに知らせる (4.1.2)。
- ツールチップ、README の節「Known issues」、`docs/parity.md`、総合の計画の U22、`docs/todo.md` §2 を直した。
- E2E テストを 1 件書き換え、1 件足し、1 件消した。手元の確認 (単体テスト 637 件、Chromium の E2E テスト 101 件) が通り、書き換えた 2 つのテストは 5 回ずつ動かして揺らがなかった。
- ユーザがふだんの Chrome で確かめ、今のところ落ちていない。Smooth Edges を切り、芝を Realistic 以外にすると、全画面でも 60 fps 出た。
- ユーザが、rcssmonitor も全画面で 60 fps に戻ったこと (落ちる現象を繰り返していたころは 45〜50 fps) に気づいた。内蔵 GPU の VRAM の使用量を sysfs で読み (512 MiB のうち 474 MiB)、考えられる共通の原因 (VRAM の不足、ほかの負荷) と、次に fps が落ちたときに見ることを、`docs/todo.md` §2 の GPU の項目に書いた。
- `docs/todo.md` §2 に、芝の Realistic のツールチップ (A little more for the GPU near the camera) を、全画面で GPU の時間を測ってから見直す項目を足した (ユーザ)。
- この後: CI の結果を見て、ユーザに Phase 1 の確認を受ける。その後、PR で develop に取り込む。

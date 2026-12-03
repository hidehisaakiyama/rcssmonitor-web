# 宙を飛ぶボール (W7) と遅延ライブ (W8) 計画

| 項目 | 内容 |
|---|---|
| 作成日 | 2026-12-03 |
| 最終更新日 | 2026-12-04 |
| 対象 | develop (`94687a4`。20.0.0-beta.6 を出したもの)。移植の元は rcssmonitor の develop (`d68ce41`。W7 と W8 のファイルは、総合の計画の時点の `70e9b72` から変わっていない) |
| ブランチ | 計画書は develop から切った `docs/ball-flight-live-delay-plan` で作り、PR で develop に取り込む。実装は develop から切った `feature/ball-flight-live-delay` で、Phase ごとに行う |
| 計画 ID | RMW-03 |
| 計画 Issue | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36 (総合の計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue) |
| 関連 | 総合の計画 [`2026-12-02-00_desktop-port.md`](2026-12-02-00_desktop-port.md) §6.2 (範囲と課題)、U5 (W7 と W8 を入れる)、§F (ライブの時計。F.2、F.7)、E.7 (Live Delay のアイコン)。総合の計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 。[`docs/todo.md`](../todo.md) §4.2 の W7、W8、§4.3 の W24、W29、§3 の 2.5 次元の項目。rcssmonitor の 3D の計画 [`2026-11-11_3d-view.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-11_3d-view.md) §0.2 (W7、W8)、§5.10 (ライブの遅延再生)、D15、§14 の記録 (2026-11-22)。rcssmonitor の [`docs/dev/3d-view.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/dev/3d-view.md) §11.3。rcssmonitor への追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 (TODO の W の状態)、https://github.com/rcsoccersim/rcssmonitor/issues/86 (D4。遅延ライブの Change Playmode のボールの位置)、https://github.com/rcsoccersim/rcssmonitor/issues/87 (D8。遅延ライブでフレームが途切れて届き直したときの 3D)、https://github.com/rcsoccersim/rcssmonitor/issues/88 (D9。ライブでの飛ぶボールの作り直しで、増えたフレームの近くだけ見直す) |

## Phase と Issue

| Phase | 内容 | 実装の記録 | Issue |
|---|---|---|---|
| 1 | 宙を飛ぶボール (ログの再生) (§4.1。D1、D5、S1〜S6、S15、S16) | 4.1.2 (2026-12-03) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/37 |
| 2 | 遅延ライブ (§4.2。D3、D4、D6〜D8、S7〜S13、S17) | 4.2.2 (2026-12-03) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/38 |
| 3 | 遅延ライブで飛ぶボール (§4.3。D9、S3、S14) | 4.3.2 (2026-12-03) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/39 |

## 1. 目的と方針

### 目的

rcssmonitor 20 の 3D 表示にある 2 つの機能を Web 版に移す。どちらも既定はオフにする (総合の計画 U5)。

- **W7 宙を飛ぶボール:** シミュレータのボールは地面を転がるだけである。ログから、浮いたボールらしい区間を見つけ、3D でボールを宙に飛ばし、バウンドさせる。手がかりは、キックの初速、次に触るまでの距離、パスの線の上の相手など。
- **W8 遅延ライブ:** ライブの試合を数秒 (1〜7 秒) 遅らせて描く。2D、3D、スコア、時刻をそろえて遅らせる。遅らせれば、キックの区間の終わり (次に触る時刻) がわかってから描けるので、ライブでもボールを飛ばせる。

### 方針

- **移し方:**
  - コードは共有しない。rcssmonitor の振る舞いと数値を TypeScript で書き直す。
  - rcssmonitor の今の振る舞いを正とし、単体テストの場面と値を手本にする (総合の計画 §1、S3、S4)。
  - rcssmonitor と変えるところ (D3、D4、D6) は、`docs/parity.md` に書く。
- **層:**
  - 飛ぶボールの計算は three.js に依存させず、単体テストで確かめる (`interpolate.ts`、`scene-math.ts` と同じ)。
  - 遅延ライブの時刻の計算も、DOM に依存しない関数にする。
- **土台:** 遅延ライブは、§F のライブの時計 (`LiveClock`) の目標を、遅れの分だけずらして作る (総合の計画 F.2)。
- **判定を 1 つに:** ログの再生とライブで、同じ飛ぶボールの計算を使う。ライブで違うのは、終わりのわからない区間を飛ばさないことだけにする (S3)。

## 2. 現状

### 2.1 Web 版 (develop `94687a4`)

- **ライブのフレーム:**
  - WebSocket で届いた show は、追記だけの `GameStore` (`src/core/game-store.ts`) に入る。
  - 新しいフレームが届いた時刻は、画面のフレームごとに呼ばれる `App.tick()` が、その画面のフレームの時刻として覚える (総合の計画 S22)。
- **表示しているフレーム:** ライブでは、`Playback` (`src/playback/playback.ts`) の番号 (`index`) が最新のフレームを指す。
  - この番号を読むもの: 2D、ツールバーの時刻 (`#frame-label`) とスライダ、2D のスコアボード、審判の操作 (`Referee` の `currentFrame`)。
  - 3D: `App.scenePosition()` が時計で決めた時刻を描く。最新の 1 サイクル前を追う (`LIVE_DELAY` = 1)。3D のスコアボードは、3D の描くフレームを読む。
  - そのため、今のライブでは 2D と 3D が 1 サイクルずれている。
- **時計** (`src/view/render3d/interpolate.ts`): `liveTime(frameCount, sinceNewest, delay)` は、遅れの引数だけを持つ。rcssmonitor の `delay_frames` と `waitingLive()` は、W8 で移すことにしてある (総合の計画 F.7)。
- **切断:** 接続が切れると、`Playback.stop()` でライブを終える。3D は最新のフレームへ跳ぶ。
- **ボールの高さ:**
  - `BallState` の `z` と `vz` を受け取り、3D に描く。2.5 次元のための仮のキーで、JSON だけにある。
  - ボールの中心の高さ `ballCenterHeight()` と影の濃さ `shadowOpacity()` (`scene-math.ts`) は、rcssmonitor と同じ式。
  - 転がりの回転と軌跡は、補間と同じ規則 (`ballRolls()`。プレイモードの変化、1 サイクルに 4 m を超える移動) で切る (総合の計画 §A、W26)。
  - 回転の計算は、`GameStore` ごとの `WeakMap` に取っておき、フレームが増えた分だけ足す (`ball.ts`)。
  - 2D はボールの高さを使わない。
- **人型のキャッチ** (`figures/pose.ts`): 腕を上げる 1 つの姿勢で、ボールの高さを使わない。
- **設定:**
  - `SETTINGS` (`src/options/settings.ts`) の名前が、そのまま URL の引数になる。真偽値は `1`、`on`、`true`、`yes` をオンと読む。
  - 数の範囲 (`NumberRange`) は最小と最大だけで、刻みを持たない。
  - 設定ダイアログの Show タブには Ball Info のグループがある。Players & Ball タブには Ball のグループ (Pattern、Size、Ring、Trail) がある。
- **ツールバー:**
  - Live Delay のアイコン (`liveDelay`) は持っているが、ボタンはまだない (総合の計画 E.7)。
  - 再生の速さの欄 (`#speed-label`) は「100 ms」の形。
- **テスト:**
  - 時計は `test/unit/live-clock.test.ts`。
  - ライブは、`test/e2e/live.spec.ts` と、`test/e2e/view3d.spec.ts` の「shows a live game one cycle behind, to move smoothly」(擬似サーバ)。
  - テストのログ (`test/fixtures/`) には、キャッチもボールの高さもない。

### 2.2 rcssmonitor (develop `d68ce41`)

- **W7:**
  - **ファイル:**
    - `src/view3d/ball_flight_3d.{h,cpp}` (974 行。GL に依存しない)
    - `test/test_ball_flight_3d.cpp` (820 行)
  - **入ったコミット:**
    - `b4da4cf`: 宙を飛ぶボールの本体。
    - `de8145a`: ライブの扱い (終わりのわからない区間を地面に置く) と、止まる所で切ること。W8 と一緒に入った。
  - **使う所:**
    - 区間を作るのは `frame_builder_3d.cpp`。
    - ボールと影 (`scene_builder.cpp`)、軌跡 (`ball_aids_3d.cpp`)。
    - キャッチしたときの高さ (`figure_actions.cpp`)。この高さは、人型の高低のキャッチ (`figures_3d.cpp`) に渡す。
  - **設定:**
    - `ball_flight_3d` (既定はオフ。コマンドライン `--ball-flight-3d`)。
    - 設定ダイアログの Players & Ball タブの、Ball の Flight。
    - ツールバーとキーはない。
  - **方法の出典:** 畠山らの研究 (JSAI SAI-047、2024、https://doi.org/10.11517/jsaisigtwo.2023.SAI-047_05。rcssmonitor の `docs/dev/3d-view.md` §11.3)。
- **W8:**
  - **入ったコミット:** `de8145a` (コードとテスト) と `e1583f8` (README)。コードは約 450 行、テストは約 680 行。
  - **ソース:**
    - `src/log_player.cpp`: `liveIndex()`、`showDelayedLive()`、25 ms のタイマー。
    - `src/view3d/interpolate.cpp`: `liveTime()` の遅れ、`waitingLive()`。
    - `src/main_window.cpp`: ボタン、メニュー、時刻の欄。
    - `src/options.cpp`、`src/config_dialog.cpp`: 設定。
  - **テスト:**
    - `test_log_player.cpp`
    - `test_toolbar.cpp` の `liveDelay`
    - `test_interpolate.cpp` の `positionOfLive`
    - `test_config_dialog.cpp` の `liveDelay`
    - `test_frame_builder_3d.cpp` の `ballFlight`
- **rcssmonitor の測定** (3D の計画の記録):
  - 全長の試合ログ 4 本で、長いボールは 1 試合に 37〜61 本。そのうち途中でバウンドするのが 26〜37 本、ダイレクトが 7〜25 本。
  - 少し浮かせるパスは 1 試合に 182〜430 本 (最高点の平均 0.45 m)。
  - 1 試合の区間の表は 3〜6 ms で作れる。
  - 遅延ライブをまねた測定 (ログの再生で宙にあるフレームのうち、遅延ライブでも宙に描けた割合):

    | 遅れ | 割合 |
    |---|---|
    | 1 秒 | 62〜82 % |
    | 1.5 秒 | 81〜97 % |
    | 2 秒 | 90〜98 % |
    | 3 秒以上 | 99.3〜100 % |

    3 秒では、地面に置いたままにしたキックの区間は 1 試合に 1〜3 だった。
  - ライブで区間を作り直す時間: 1 回平均 0.14〜0.2 ms。変わらない区間の高さを使い回した。

## 3. 決定事項

### 3.1 ユーザの決定

| # | 決定 | 決めた日 |
|---|---|---|
| D1 | W7 (宙を飛ぶボール) と W8 (遅延ライブ) を入れる。どちらも既定はオフ。1 つの単独の計画書にする (総合の計画 U5、§6.2) | 2026-12-02 (総合の計画のレビュー) |
| D2 | Phase は 3 つにする。1: 宙を飛ぶボール (ログの再生)、2: 遅延ライブ、3: 遅延ライブで飛ぶボール | 2026-12-03 (計画の作成時) |
| D3 | 遅延ライブの間の審判の操作は、rcssmonitor と同じく、すぐサーバに送る。画面が遅れていることも、rcssmonitor と同じく、時刻の欄 (`LIVE -3.0 s`) とツールチップで示す。加えて、送ったときのステータスバーの知らせ (`Kick off` など) に、画面の遅れを添える (Web 版だけ) | 2026-12-03 (計画の作成時) |
| D4 | Referee メニューの Change Playmode は、点を指定しないとき (3D で地平線より上を右クリックしたときも)、ボールの位置から始める。遅延ライブの間は、最新のフレームのボールの位置を使う。rcssmonitor は、表示しているフレーム (数秒前) のボールを使う。`docs/parity.md` に書く。rcssmonitor への Issue の案は、計画の確定時に示す。→ 計画の確定時に、rcssmonitor に https://github.com/rcsoccersim/rcssmonitor/issues/86 を作った | 2026-12-03 (計画の作成時) |
| D5 | キーパーの高低のキャッチは、人型の動きの計画 (W29) で入れる。rcssmonitor の高低のキャッチは、キャッチしたボールの高さで、低い姿勢と高い姿勢を混ぜる。この計画では、キャッチしたときのボールの高さを返す関数 (rcssmonitor の `heightAtFrame()`) と、そのテストまでを作る。`docs/todo.md` の W29 に書いた | 2026-12-03 (計画の作成時) |
| D6 | URL の引数 `live_delay` は、rcssmonitor のコマンドライン `--live-delay` と同じく、秒数も受ける。0 はオフ。0 より大きければオンにし、その秒数を `live_delay_seconds` と同じ規則 (0.5 刻みに丸め、1〜7 に収める) で読む。`on`、`off` などの真偽の語も受ける (秒数は変えない)。`live_delay=1` は 1 秒で、ほかの真偽の設定と読み方が違う。`live_delay_seconds` も使える | 2026-12-03 (計画の作成時) |
| D7 | D3 の知らせは、今の文の後ろに括弧で添える (例: `Kick off (sent now; the view is 3.0 s behind)`。秒数は設定の秒数)。遅延ライブの間は、知らせを 3 秒以上出す (今は Drop Ball と Free Kick が 1 秒) | 2026-12-03 (Phase 2 の初め) |
| D8 | 遅延ライブの間に、フレームが途切れて届き直したとき、3D は後ろへ跳ばず、2D と同じく、目標が追いつく (遅れの分だけ後ろに戻る) まで止まる。遅れの設定を変えたときと Live Mode では、今までどおり跳ぶ。rcssmonitor は、3D が最大で遅れの分だけ戻り、同じ動きを描き直す (2D は止まり、その間 2D と 3D がずれる)。rcssmonitor にも Issue で知らせる。→ https://github.com/rcsoccersim/rcssmonitor/issues/87 を作った | 2026-12-03 (Phase 2 の初め。擬似サーバで確かめた後) |
| D9 | 遅延ライブでフレームが届くたびの、飛ぶボールの区間の作り直しを速くする。触れた所、置き直し、ぶつかりの結果を持ち続け、増えたフレームとその手前の数フレームだけを見直す。結果は全部を見直したときと同じにし、rcssmonitor とビットまで同じことを照らし合わせの道具で確かめる。全部を見直すと、試合の終盤で 1 回 4〜9 ms (最大 13 ms) かかった (rcssmonitor は 0.14〜0.2 ms) → 0.14〜0.2 ms は rcssmonitor の文書の値だった。手元で rcssmonitor のコードを同じ条件で測ると、試合の終盤で平均 0.27〜0.61 ms で、フレームの数に比例して延びた (4.3.2)。ユーザの確認を受けて、rcssmonitor にも https://github.com/rcsoccersim/rcssmonitor/issues/88 で知らせた | 2026-12-03 (Phase 3 の初め) |

### 3.2 設計上の判断 (Claude)

| # | 判断 | 理由 |
|---|---|---|
| S1 | 飛ぶボールの計算は `src/view/render3d/ball-flight.ts` に置き、three.js に依存させない。2D は飛ばさない | rcssmonitor の `BallFlight` も GL に依存しない。Vitest で、rcssmonitor のテストの場面を確かめられる。rcssmonitor の 2D も飛ばさない。2D での高さの表し方は、`docs/todo.md` §3 の 2.5 次元の項目で扱う |
| S2 | 飛ぶボールの区間は、`GameStore` ごとに `WeakMap` に取っておく。フレームの数とパラメータ (重力、減衰、ボールの半径、ゴールの幅、キックできる距離) が変わらなければ、何もしない。フレームが増えたら、rcssmonitor と同じく区切りを作り直し、変わらない区間の浮かせ方を使い回す | 描くたびには計算しない。`GameStore` は追記だけなので、rcssmonitor の「同じ試合のフレームが増えた」場合に当たる。転がりの回転 (`ball.ts`) と同じ取っておき方 |
| S3 | ログの再生とライブで、同じ計算 (区切り、浮かせ方、弾道) を使う。ライブで違うのは、終わりがわかっていない (`decided()` が偽の) キックの区間に描く時刻が入ったとき、その区間を地面に置いたままにすることだけ (rcssmonitor の `groundDrawn()`)。地面に置いた区間は、その最初のフレームの試合の時刻 (time、stime) で覚える。終わりが届いても、ライブを終えて見直しても、地面のままにする | 一度地面に描いたボールが、後から宙に描き直されると、見直したときに違う試合に見える。rcssmonitor と同じ |
| S4 | サーバのボールの高さ (`ball.z`) が 0 でないフレームが 1 つでもあれば、飛ぶボールを使わず、サーバの高さを描く | rcssmonitor と同じ。2.5 次元のシミュレータでは、サーバの高さが正しい |
| S5 | 飛ぶボールが変えるのは、ボールの高さだけにする。水平の位置はログのまま。高さは、ボール、影の濃さ、軌跡の点に使う。カメラの追う先、重ね描き (予測軌道、キックの範囲)、転がりの回転は、今のまま | rcssmonitor と同じ。軌跡の点は、補間した位置では、弧の上の高さにする (rcssmonitor の `ball_aids_3d.cpp`) |
| S6 | キックの見た目を決める値 (rcssmonitor の `variety()`) は、32 ビットの符号なしの整数で計算する。`Math.imul` と `>>> 0` を使う。いくつかの値を、rcssmonitor の式を写した小さな C++ のプログラムの値と照らし合わせ、単体テストに書く。プログラムは `.tmp/` に置き、コミットしない | rcssmonitor のテストは、値が決まっていること、時刻や選手で変わることだけを見る。値まで同じなら、同じログで、同じ区間が同じ高さに飛ぶ |
| S7 | 遅延ライブの 2D の時刻は、画面のフレームごと (`App.tick()`) に進める。rcssmonitor の 25 ms のタイマーの代わり。rcssmonitor の `liveIndex()` で決め、前へだけ進める (遅れたフレームの後に、まとめて届いても戻らない) | Web 版は、描くのも画面のフレームごとで、タイマーより細かい。届いた時刻も、同じ画面のフレームの時刻で測る (総合の計画 S22) |
| S8 | 遅延ライブの「表示しているフレーム」は、`Playback` の番号 1 つで、遅れた時刻を指す。2D、ツールバーの時刻とスライダ、2D のスコアボード、審判の操作は、この番号を読む。3D は、§F の時計の目標を遅れの分だけずらす (`liveTime()` の遅れを `max(LIVE_DELAY, 遅れのフレーム数)` にする)。3D のスコアボードは、今のまま 3D の描くフレームを読む | 1 か所を遅らせれば、それを読むものがすべてそろって遅れる (rcssmonitor も `DispHolder` の番号を遅らせる)。2D と 3D の差は 1 フレーム未満になる。rcssmonitor では、2D は 30 フレーム、3D は 29.46 ± 0.29 フレームの遅れだった |
| S9 | 遅れのフレーム数は、rcssmonitor と同じく `round(秒 × 1000 / simulator_step)` にする。届いたフレームがそれ以下の間 (待ち) は、最初のフレームを描く。3D は時計を止める (`waitingLive()`)。待っていることの知らせは出さない | rcssmonitor と同じ。待ちの間も時刻の欄に `LIVE -3.0 s` が出ていて、待ちは数秒で終わる |
| S10 | 遅延ライブの時刻の計算 (`liveDelayFrames()`、`liveIndex()`、`waitingLive()`) は、DOM に依存しない `src/playback/live-delay.ts` に置く。3D の `liveTime()` と合わせて、`liveIndex()` が `floor(liveTime())` と同じことを単体テストで確かめる。→ 2026-12-03 (Phase 2) に変えた: 初めは、rcssmonitor と同じく、`waitingLive()` を `interpolate.ts` の `liveTime()` の隣に置いた。ユーザが、`liveIndex()` と `liveTime()` がほぼ同じ計算だと指摘した。そこで、`LIVE_DELAY`、`liveTime()`、`waitingLive()` も `live-delay.ts` に移し、`liveIndex()` を `liveTime()` から作ることにした (遅らせているときはその整数部、遅らせないときは最新のフレーム)。`interpolate.ts` には、補間、`positionAt()`、時計 (`LiveClock`) が残る | 2D と 3D で共通の計算は、共有のモジュールに置く (CLAUDE.md)。式を 1 か所にすれば、2D と 3D がずれない (rcssmonitor は `LogPlayer::liveIndex()` と `Interpolate::liveTime()` に別々に書き、テストで同じことを確かめている)。`liveTime()` などを使うのは App と `Playback` で、3D の描画そのものは使わない |
| S11 | 遅延ライブの間に接続が切れたら、遅れの分を最後まで描いてから、ライブを終える | rcssmonitor と同じ。切れた所で最新へ跳ぶと、最後の数秒が見られない。今の Web 版は、切断ですぐライブを終える (2.1) |
| S12 | 遅れの秒数の 0.5 秒の刻みは、設定の表の数の範囲に、刻み (`step`) を足して扱う。保存した値、URL、設定ダイアログの値を、同じ規則で読む: 刻みに丸め、範囲に収め、数でなければ前の値のまま | rcssmonitor の `setLiveDelaySeconds()` と同じ規則を、1 か所に書く |
| S13 | 設定の名前、既定、範囲、置き場所、ボタン、メニュー、文言は、rcssmonitor と同じにする。キーは割り当てない | 総合の計画 S8。rcssmonitor の Live Delay にもキーはない (Live Mode は Ctrl+L) |
| S14 | 遅らせないライブ (今の 1 サイクル遅れ) では、ボールを飛ばさない | rcssmonitor と同じ。1〜2 サイクルの遅れでは、ほとんどのキックが、終わりのわかる前に描かれる |
| S15 | rcssmonitor が 32 ビットの float で持つ値 (ボールと選手の位置、区間の始まりの高さ、上向きの初速、届く高さ、最高点、好みとの差など) は、`Math.fround` で同じ丸めをする。float の定数 (例: 0.3 m、0.6) も `Math.fround` した値にする (2026-12-03、Phase 1) | 上向きの初速は、1,500 の候補を float の大小で比べて選ぶ。丸めが違うと、まれに別の初速が選ばれる。丸めをそろえて、手元の 8 本のログで、rcssmonitor のコードとビットまで同じ結果になった (4.1.2) |
| S16 | 「ライブ」は、接続しているかではなく、ライブのモード (`Playback.live`。最新を追っている) で見る。描くフレームの情報 (`SceneSnapshot`) に `live` を足して 3D に渡す。接続中でも、コマ送りなどで過去を見ているときは、ログの再生と同じく飛ばす (2026-12-03、Phase 1) | rcssmonitor も、ライブのモード (`LogPlayer` の live mode) で決める (`FrameBuilder3D::setLive()`) |
| S17 | 点を指定しない Change Playmode (Referee メニュー、3D で地平線より上の右クリック) は、メニューを開いたときではなく、選んだときのボールの位置から始める (2026-12-03、Phase 2) | rcssmonitor と同じ (`MainWindow::changePlayMode( int )` は選んだときに読む)。遅延ライブでは、メニューを開いている間にも最新のボールが動く (D4) |

### 3.3 Phase の初めに決めること

- **Phase 1:** (2026-12-03 に決めた。4.1.2)
  - **E2E テストのログ:** サンプルのログ (`json-sample.rcg.gz`) に、宙に飛ぶ区間があるかを確かめる。なければ、長いボールを含む短いログを作る (テストの中で作るか、`test/fixtures/` に置く)。このログは、Phase 3 の擬似サーバのテストでも使う。→ サンプルのログに、長いボールが 3 本 (どれもバウンドする)、少し浮かせるパスが 9 本あった。新しいログは作らず、サンプルのログを使う。
- **Phase 2:** (2026-12-03 に決めた。D7、D8、4.2.2)
  - **知らせの文:** D3 で、ステータスバーの知らせに添える文 (案: `Kick off (the view is 3.0 s behind)`)。→ 括弧で後ろに添え、遅延ライブの間は 3 秒以上出す (D7)。
  - **フレームが途切れたとき:** サーバが送るのを止めたときの扱い。rcssmonitor は扱っていない。2D は最新まで進み、3D は、フレームが届き直したときに時計が跳ぶ。擬似サーバの pause で確かめ、扱うかを決める。→ 擬似サーバを止めて確かめると、3D が最大で遅れの分だけ戻り、同じ動きを描き直した。3D も戻らずに止まるようにし、rcssmonitor にも知らせる (D8)。
- **Phase 3:** (2026-12-03、Phase 1 で足した。2026-12-03 に決めた。D9、4.3.2)
  - **作り直しの時間:** ライブでフレームが届くたびに区間を作り直す時間を、ブラウザで測る。Phase 1 で Node.js で測ると、1 回 1.3〜2.7 ms で、rcssmonitor (C++) の 0.14〜0.2 ms より 1 桁遅かった (4.1.2)。描画の妨げになるなら、触れた所を、増えたフレームの近くだけ見直すなど、速くする方法を決める。→ フレームを 1 本ずつ増やして測ると、試合の終盤で 1 回 4〜9 ms (最大 13 ms) かかった。ブラウザも同じ V8 なので、Node.js の値を目安にした。増えた所だけ見直すことにした (D9)。直した後は、平均 0.23〜0.30 ms、最大 0.8 ms。

## 4. 設計

### 4.1 Phase 1: 宙を飛ぶボール (ログの再生)

#### 4.1.1 設計

- **飛ぶボールの計算** (`src/view/render3d/ball-flight.ts`): rcssmonitor の `BallFlight` を移す (S1)。定数は rcssmonitor と同じにする。
  - **触れた所:**
    - フレームごとに、次のフレームの選手の状態のビットを見る。触れた所は、ビットの 1 つ前のフレームに置く。
    - 強い順に、キャッチ (失敗も含む)、キック (失敗も含む)。
    - タックルは、ビットの立ち上がりだけを見る (ビットが `tackle_cycles` の間続くため)。
  - **置き直し:** 次の 2 つで切る。
    - プレイモードが変わったとき。ただし、キックで変わったときを除く。
    - 1 サイクルに 4 m を超えて動いたとき。
  - **ぶつかり:**
    - 選手の `BALL_COLLIDE` のビットで見つける。
    - ビットのないぶつかり (ポスト、古いログ) は、速さの変化で見つける。減衰から外れた変化が、0.08 + 速さの 0.2 倍を超えたとき。
  - **止まる所:** キックの初速から、ボールがほぼ止まるまでのサイクル数で切る (`stopCycles()`)。「ほぼ止まる」は、速さがキックできる距離の (1 − 減衰) 倍まで落ちたとき。既定のパラメータでは、2.5 m/サイクルなら 59、3.0 なら 62。
  - **区間:**
    - 触れた所から、次の触れた所まで。
    - 終わりで届く高さは、終わりの触れ方で決まる: 足 0.5 m、タックル 0.3 m、キャッチ 2.3 m、体 1.8 m、止まる所 0 m。
    - ぶつかりの後 3 サイクル以内に触れたら (トラップ)、その触れ方の高さにする。
  - **浮かせるか:**
    - 浮かせるのは、キックで始まる区間で、初速が 1.2 m/サイクル以上、進む距離が 6 m 以上のとき。
    - 初速 1.5 以上、距離 10 m 以上なら、高く上げられる。
    - 種類は 6 つ: セットプレイ (コーナーキック、ゴールキック)、クロス、シュート、パスの線の上の相手を越える、長いボール、少し浮かせる。
    - 種類で、最高点の好みとバウンドを決める。

      | 種類 | 最高点の好み |
      |---|---|
      | 少し浮かせる | 0.2〜0.7 m |
      | 相手を越える | 2.3 m |
      | シュート | 距離の 0.06 倍を 0.8〜2.0 m に収める |
      | ほか | 距離の 0.1 倍を 1.5〜8 m に収める |
  - **上向きの初速:**
    - 0〜12 m の高さに届く速さを 1,500 段に分けて試す。
    - 守るもの: 終わりで届く高さ、クロスバーの下 (2.44 m − 直径 − 0.02 m)、越える相手の上 (2.0 m)。
    - 守るもののうち、好みに最も近いものを選ぶ。どれも守れなければ浮かせない。
  - **弾道:**
    - 重力 9.8 m/s² の放物線。`simulator_step` でサイクルの単位に直す。
    - 反発係数 0.6 でバウンドさせ、跳ね上がりが 0.02 m 未満になったら止める。
    - 前の区間の終わりの高さから始める (ボレー)。
  - **見た目を決める値:** キックの時刻 (time、stime) と、蹴った選手 (0〜21) から作る 0〜1 の値 (`variety()`。S6)。止めても戻しても、同じ高さになる。
  - **使わないとき:** サーバの高さのあるログ (S4)。
  - **関数:**
    - `heightAt(index, alpha)`: ボールの下端の高さ。
    - `heightAtFrame(index)`: キャッチしたときの高さ。W29 が使う (D5)。
  - **取っておき方:** S2。
- **3D に描く** (`render3d.ts`、`ball-aids.ts`):
  - **いつ:** 設定がオンで、ライブでないとき (ライブは Phase 3)。
  - **ボールの高さ:** 補間でボールが転がるとき (`ballRolls()`) は、割合つきの高さにする。そうでないときは、フレームの高さにする (S5)。
  - **影:** 今の式 (`shadowOpacity()`) で、高さに合わせて薄くする。
  - **軌跡の点:** 各フレームの高さと、頭と尾の補間の位置の、弧の上の高さ。
  - **クロスバーの下の余裕:** ボールの半径は、3D のボールの大きさ (`ball_size_3d`。0.01 未満は実寸) にする (rcssmonitor と同じ)。
- **設定:**
  - `ball_flight_3d` (既定はオフ)。URL の引数でも指定できる。
  - 設定ダイアログの Players & Ball タブの Ball に、Flight を置く。ツールチップは rcssmonitor と同じ文にする。
  - タブの Default で戻る。
- **文書:**
  - `docs/parity.md` に、宙を飛ぶボールの行を足す。
  - README の 3D の設定に書く。方法の出典 (畠山らの研究) を、rcssmonitor と同じく書く。

#### 4.1.2 実装 (2026-12-03)

- **Phase の初めに決めたこと (3.3):** サンプルのログ (`json-sample.rcg.gz`) に、長いボールが 3 本、少し浮かせるパスが 9 本あったので、E2E テストにはそれを使う。
- **入れたもの:**
  - `src/view/render3d/ball-flight.ts`: rcssmonitor の `BallFlight` を移した。three.js に依存しない (S1)。
    - 定数: rcssmonitor と同じ値。float の定数は `Math.fround` した値 (S15)。
    - 関数: `BallFlight.height()`、`variety()`、`stopCycles()`、`kickableDistance()`。
    - `BallFlight`: `update(frames, sp, ballRadius)`、`active`、`segments`、`heightAt()`、`heightAtFrame()`、`clear()`。区切り、浮かせ方、弾道は rcssmonitor の `build()`、`heights()`、`loft()` と同じ。
    - フレームの数と最初と最後のフレームとパラメータが同じなら、何もしない。フレームが増えたら作り直し、変わらない区間の浮かせ方を使い回す (S2)。
    - `ballFlightOf(store, radius)`: `GameStore` ごとに `WeakMap` に取っておく。
    - ライブの扱い (`decided()`、地面に置く区間) は Phase 3 で足す。
  - `src/view/render3d/render3d.ts`:
    - `setBallFlight(on)` (設定 `ball_flight_3d`)。
    - 描く前に、補間したフレームのボールの高さ (`ball.z`) を、飛ぶボールの高さに置き換える (`withFlight()`。rcssmonitor の `FrameBuilder3D::build()`)。ボールが補間で動くとき (`ballRolls()`) は割合つきの高さ、そうでないときはフレームの高さ。ボールと影は、今の式 (`ballCenterHeight()`、`shadowOpacity()`) でその高さに描く (S5)。
    - 飛ばすのは、設定がオンで、ライブのモードでないとき (S16)。ボールの半径は 3D のボールの大きさ (`ballRadius()`)。
    - テスト用の状態 (`inspect()`) に、影の濃さ、飛ぶボールの状態 (設定、飛んでいるか、浮かせたキックの数)、軌跡の最も高い点を足した。
  - `src/view/render3d/ball-aids.ts`: `ballTrailPoints()` が飛ぶボールを受け取り、各フレームの高さと、頭と尾の補間の位置の弧の上の高さを使う (rcssmonitor の `trailPoints()`)。
  - `src/view/renderer.ts`、`src/ui/field-view.ts`、`src/ui/app.ts`: 描くフレームの情報 (`SceneSnapshot`) に `live` を足した。`FieldView` が `App` から `Playback.live` を聞く (S16)。`App.configure3d()` が `setBallFlight()` を呼ぶ。
  - `src/options/settings.ts`: 設定 `ball_flight_3d` (既定はオフ)。Players & Ball タブの項目に入れ、タブの Default で戻る。
  - `src/ui/dialogs/config-dialog.ts`: Players & Ball タブの Ball の Pattern の次に、Flight (rcssmonitor と同じ並び)。Default のツールチップに `Flight Off` を足した (rcssmonitor と同じ位置)。
- **計画から決めたこと:**
  - S15 (float の丸め) と S16 (ライブのモードで決める) を足した。
  - Flight のツールチップは rcssmonitor の文にした。ただし、遅延ライブの文 (「ライブでは、遅延ライブのときだけ」) は、まだ遅延ライブがないので、「ライブでは使わない、次に触る時刻がまだわからない」にした。Phase 3 で rcssmonitor の文にする。
- **rcssmonitor とのビットまでの照らし合わせ (S6):**
  - 照らし合わせの道具を `.tmp/bf-ref/` に作った。コミットしない。
    - C++: rcssmonitor のクローン (develop `d68ce41`) の `ball_flight_3d.cpp` を変えずにコンパイルし、フレームを読んで結果を書き出す。`disp_holder.h` と `options.h` は、フレームの型とピッチの寸法だけの仮のヘッダに替え、Qt なしで組んだ。
    - TypeScript: 同じフレームを移したものに通し、同じ形で書き出す。
  - 比べたもの: 区間 (始まりと終わりのフレーム、触れ方、浮かせ方、始まりの高さ、上向きの初速、バウンド、届く高さ) と、各フレームの高さと、その半分の位置の高さ。浮動小数は float のビット列で比べた。
  - ログは 8 本: サンプル 3 本 (`json-sample`、`text-v5-sample`、`json-pk`)、全長の試合ログ 2 本 (`test/fixtures/full/`)、ユーザの手元の全長の試合ログ 3 本 (Oxsy の 2023 年の試合)。
  - 結果: 8 本とも、すべて同じだった。フレームを 37 ずつ増やしながら作り直したとき (ライブのまね。浮かせ方を使い回す) も同じだった。`variety()` の 240 の値も同じだった。
- **測ったこと** (Node.js、このマシン):
  - 浮かせたキック (サンプル): 12 本 (長いボール 3、少し浮かせる 9)。
  - 全長の試合ログ 5 本:
    - 長いボール (セットプレイ、クロスを含む) は 1 試合に 29〜51 本。rcssmonitor の測定 (37〜61 本) と同じくらい。
    - 少し浮かせるパスは 162〜430 本。
  - 1 試合の全体を作る時間: 9〜55 ms (rcssmonitor は 3〜6 ms)。ログを開いた後の最初の描画で 1 度だけ。
  - フレームを増やしながら作り直す時間: 1 回 1.3〜2.7 ms (rcssmonitor は 0.14〜0.2 ms)。ライブで使うのは Phase 3 なので、そこで測り直す (3.3)。
- **テスト:**
  - 単体テスト `test/unit/ball-flight.test.ts` (18 件):
    - rcssmonitor の `test_ball_flight_3d` の場面: `height`、`longBall`、`bounces`、`lift`、`ground`、`lane`、`setPieces`、`shots`、`placedAtEnd`、`cuts`、`stopCut`、`frames`、`readers`。フレームは rcssmonitor のテストと同じく float で組み立てる。`stopCut` の `decided()` と、`liveGrounded`、`decidedEnds` は Phase 3 で足す。`readers` のキャッチは、高さの値まで (キーパーの姿勢は W29。D5)。
    - `variety()` の値を rcssmonitor の値と比べる (S6)。
    - 設定 `ball_flight_3d` (既定、名前、URL、タブの Default)。
    - `GameStore` ごとに取っておくこと。
    - 全長の試合ログがあるときだけ: 長いボールと少し浮かせるパスの数、時間。
  - `test/unit/settings.test.ts`: 3D のタブの設定をすべて変える場面に、`ball_flight_3d` を足した。
  - E2E テスト:
    - `test/e2e/view3d.spec.ts` に「flies the ball in the air in log replay, as set in the Players & Ball tab」を足した。
      - サンプルのログのフレーム 116 で、ボールが 1.78 m の高さにある。影は真下の地面で、高さに合わせて薄い。軌跡も宙を通る。
      - 長いボールを蹴ったフレーム 98 では地面。次のキック (ボレー) のフレーム 111 では 0.38 m。
      - コマ送りで来ても、離れたフレームから来ても、同じ高さ。
      - 設定ダイアログの Flight を外すと地面に戻り、タブの Default でオフになる。
    - 同じファイルの「shows a live game one cycle behind, to move smoothly」で、`ball_flight_3d=on` でも、ライブでは飛ばないことを確かめる (S14)。
    - `test/e2e/settings.spec.ts`: Players & Ball タブの Default のツールチップに `Flight Off` を足した。
- **文書:**
  - `docs/parity.md` §3: 宙を飛ぶボールの行を足した (状態は、遅延ライブで飛ばす Phase 3 まで「作業中」)。
  - README: 3D の説明に飛ぶボールを、ライセンスの節に方法の出典 (畠山らの研究) を書いた。
  - `docs/todo.md`: W7 に Phase 1 を、§6 に CI のフレークの 7 回目 (この計画の計画書の PR) を書いた。
- **コミットの前に確かめたこと:**
  - lint、format:check、typecheck: 通った。
  - 単体テスト: 43 ファイル 532 件が通った (`ball-flight.test.ts` の 18 件を含む)。
  - build、build:single: 通った。
  - E2E テスト (Chromium): 94 件が通った。足した 1 件と、ライブの 3D のテストは、2 回ずつ動かして通った。
  - ユーザがブラウザで、全長の試合ログの 3D を確かめた。見た目に問題はなかった (§5 の完了条件)。
  - Firefox の E2E テスト (ユーザが手元で動かした): 足したテストが 1 件落ちた。
    - 原因: Flight を外すと、設定はすぐ変わるが、ボールは次に描くときに地面に戻る。テストは、設定が変わるのを待った直後に、描いた結果 (飛んでいるか、ボールの高さ) を読んでいた。Chromium は描くのが速く、読む前に描き終わっていた。アプリの不具合ではない。
    - 直し: 描いた結果が変わるまで待つ。直したテストは、Chromium で 5 回続けて通り、ユーザが Firefox で動かして通った。

### 4.2 Phase 2: 遅延ライブ

#### 4.2.1 設計

- **設定:**
  - `live_delay` (既定はオフ) と `live_delay_seconds` (既定 3 秒、1〜7 秒、0.5 秒刻み。S12)。
  - URL の `live_delay` は D6。
  - 設定ダイアログの Show タブで、Ball Info の後に Live のグループを置く。中身は Delay (チェック) と Seconds (数、単位 ` s`)。ツールチップは rcssmonitor と同じ文にする。
- **時刻の計算** (`src/playback/live-delay.ts`、S10):
  - `liveDelayFrames(seconds | off, step)`: 遅れのフレーム数 (S9)。
  - `liveIndex(count, delay, since)`: 最新の `delay` 前のフレームから、進めた番号。進める分は、最新のフレームが届いてからのサイクル数 (0〜`delay`) の整数部。フレームが `delay` 以下なら 0 (待ち)。
  - `waitingLive(count, delay)`: `delay > LIVE_DELAY && count <= delay`。
- **2D の時刻** (`Playback`、`App.tick()`):
  - 遅延ライブでは、新しいフレームが届いても最新へ跳ばない。画面のフレームごとに、`liveIndex()` へ前へだけ進める (S7)。
  - 跳ぶのは 2 つのとき。
    - Live Mode (Ctrl+L、ボタン、接続したとき): 遅れた時刻へ跳ぶ。
    - 遅れの設定を変えたとき: オンにすると遅れの分だけ戻り、オフにすると最新へ跳ぶ。
  - コマ送り、再生、スライダなどでライブを終えるのは、今と同じ。
- **3D の時刻** (`App.scenePosition()`):
  - 時計の目標を `liveTime(count, since, max(LIVE_DELAY, 遅れ))` にする。
  - 待ちの間は時計を止め (`reset()`)、最初のフレームを描く (S8、S9)。
- **切断:** S11。
- **ツールバーとメニュー:**
  - **ボタン:** Live Delay のボタンを、Live Mode の後に置く。
    - 押したままにでき、いつも使える (ライブでないときにも選んでおける)。
    - ツールチップは `Live delay (3.0 s)`。秒数が変わったら直す。
  - **メニュー:** Monitor メニューの Live Mode の後に、チェックつきの Live Delay を置く。
  - **知らせ:** 切り替えたら、ステータスバーに `Live delay: 3.0 s` か `Live delay: off` を 3 秒出す。
  - **速さの欄:** 遅延ライブの間は、再生の速さの欄 (`#speed-label`) を `LIVE -3.0 s` にする。ツールチップは rcssmonitor と同じ文にする。欄の幅は `LIVE -7.0 s` が収まるようにする。
- **審判の操作** (`referee.ts`): D3、D4。D4 の最新のフレームは、`App` から渡す。
- **文書:**
  - `docs/parity.md`:
    - §1 に遅延ライブの行を足す。
    - §2 に D4 の違いを書く。
    - ツールバーと URL の行に足す。
  - README。

#### 4.2.2 実装 (2026-12-03)

- **Phase の初めに決めたこと (3.3):**
  - 審判の操作の知らせ: 括弧で後ろに添え、遅延ライブの間は 3 秒以上出す (D7)。
  - フレームが途切れたとき: rcssmonitor と同じ作りを入れてから、擬似サーバを止めて確かめた。遅れ 1 秒 (10 フレーム) で 2 秒止めると、次のように動いた。
    - 止めている間: 2D と 3D は最新まで進み、そこで止まった。
    - 届き直したとき: 3D は 9 フレーム戻り、同じ 1 秒を描き直した。2D は約 1 秒止まった。その間、2D と 3D がずれた。
    - 0.5 秒止めたときも、3D は約 5 フレーム戻った。
  - D8 に決めた: 3D も戻らずに止まる。rcssmonitor にも知らせる。直した後は、3D も戻らず、2D と一緒に止まってから進んだ。
- **入れたもの:**
  - `src/playback/live-delay.ts` (S10): ライブで、最新のフレームからどれだけ後ろを描くか。2D と 3D の計算を 1 か所に置いた。
    - `LIVE_DELAY_SECONDS`: 既定 3、範囲 1〜7、刻み 0.5。
    - `liveDelaySeconds()`: 刻みに丸め、範囲に収める。数でなければ前の値 (rcssmonitor の `Options::setLiveDelaySeconds()`)。
    - `liveDelayFrames()`: rcssmonitor の `LogPlayer` と同じ。
    - `LIVE_DELAY`、`liveTime()`: `interpolate.ts` から移した。`liveTime()` は、待ちの間は 0 を返す (rcssmonitor と同じ)。
    - `waitingLive()`: rcssmonitor の `Interpolate::waitingLive()`。
    - `liveIndex()`: `liveTime()` から作る。遅らせているときは、遅れ (`LIVE_DELAY` 以上) の `liveTime()` の整数部。遅らせないときは最新のフレーム。rcssmonitor の `LogPlayer::liveIndex()` と同じ値になる。
  - `src/playback/playback.ts`:
    - `liveDelay`: 遅れのフレーム数。App が、設定とサーバの刻みから画面のフレームごとに入れる。
    - `delayedLive`: ライブで、遅らせているか。
    - `setLive(sinceNewest)`: 遅れた所へ跳ぶ。
    - `applyLiveDelay()`: 設定が変わったとき、ライブなら跳ぶ。
    - `followLive()`: 前へだけ進む (S7)。
    - `framesAdded()`: 遅延ライブでは最新へ跳ばない。
  - `src/view/render3d/interpolate.ts`:
    - `LIVE_DELAY` と `liveTime()` を `live-delay.ts` へ移した (S10)。
    - `LiveClock.advance()`: 後ろへ跳ぶかを選べる (`back`)。遅延ライブでは跳ばない (D8)。
  - `src/ui/app.ts`:
    - 画面のフレームごと (`tick()`): 遅れのフレーム数を入れ、`followLive()` で進める。
    - 3D の時刻 (`scenePosition()`):
      - 時計の目標を、遅れの分だけ後ろにする (`max(LIVE_DELAY, 遅れ)`)。
      - 待ちの間は、時計を止めて最初のフレームを描く。
      - 遅延ライブでは、時計を後ろへ跳ばさない (D8)。
    - Live Mode と遅れの設定の変更 (`applyLiveDelay()`): 時計を `reset()` して、3D も跳ぶ。
    - 切断: 遅延ライブなら、最後まで描いてからライブを終える (S11)。
    - Live Delay の切り替え: ステータスバーに知らせ、設定を保存する。
    - Monitor メニューの Live Delay (チェックつき)。ツールチップは rcssmonitor のステータスのヒント。
    - 審判の操作に、遅延ライブの情報 (秒数と最新のフレーム) を渡す。
  - `src/ui/toolbar.ts`、`index.html`:
    - Live Delay のボタン (Live Mode の後、いつも使える、ツールチップ `Live delay (3.0 s)`)。
    - 速さの欄の `LIVE -3.0 s` とツールチップ (rcssmonitor と同じ)。欄の幅は 6.5em にした。
  - `src/ui/referee.ts`:
    - 知らせに遅れを添え、3 秒以上出す (`operationMessage()`。D3、D7)。
    - 点のない Change Playmode は、遅延ライブなら最新のボールから始める (D4)。ボールの位置は、選んだときに読む (S17)。
  - `src/options/settings.ts`:
    - `live_delay`、`live_delay_seconds`。
    - 数の範囲に、刻み (`step`) と、範囲に収める指定 (`clamp`) を足した (S12)。使うのは `live_delay_seconds` だけ。
    - URL の `live_delay` は秒数も受ける (D6)。
  - `src/ui/dialogs/config-dialog.ts`: Show タブの Ball Info の後に Live のグループ (Delay、Seconds)。ツールチップは rcssmonitor の文。Seconds は 3.3 を 3.5 に直して見せる。
- **計画から決めたこと:**
  - D7、D8、S17 を足した。
  - S10 を変えた。ユーザの指摘で、2D の `liveIndex()` を 3D の `liveTime()` から作り、計算を `live-delay.ts` の 1 か所にまとめた。
- **テスト:**
  - 単体テスト `test/unit/live-delay.test.ts` (16 件):
    - rcssmonitor の `test_log_player` の場面: `options`、`liveIndex`、`delayFrames`、`following`、`switching`、`drawnToTheEnd`、`notLive`。`Playback` は時刻を持たないので、最新のフレームが届いてからのサイクル数を渡して確かめる。
    - rcssmonitor の `test_interpolate` の `positionOfLive` の、遅れの場面。Web 版の遅れは 1 サイクル。
    - `liveIndex()` が `floor(liveTime())` と同じこと (格子)。`liveIndex()` を `liveTime()` から作った後も、2 つの関係を示すものとして残した。遅らせないときの違い (2D は最新、3D は 1 サイクル前) と、数でない時刻も確かめる。
    - 設定の丸め (保存した値と URL も)、URL の `live_delay` (D6)。
    - 途切れて届き直したとき、3D の時計が戻らずに止まること (D8)。前へと、`reset()` の後は跳ぶこと。
  - E2E テスト:
    - `test/e2e/live.spec.ts` に 4 件:
      - URL (`live_delay=1`)、ボタン、Monitor メニュー、コマ送りと Ctrl+L、速さの欄、2D のスコアボードとツールバーの時刻、Ctrl+K の知らせ。
      - 待ち (擬似サーバを 70 フレームの前で止めても最初のフレーム)、設定ダイアログの Live (3.3 が 3.5)、オフ。
      - 接続が切れた後に、最後まで描くこと (S11)。
      - 点のない Change Playmode が、最新のボールから始まること (D4)。
    - `test/e2e/view3d.spec.ts` に 1 件: 3D の描く時刻が遅れの分だけ後ろにあり、2D とそろい、戻らないこと。待ちの間は最初のフレーム。途切れて届き直しても戻らないこと (D8)。
  - テストの直し: 初めは、テストが読むフレームの数に、画面のフレームの後に届いたフレームが入り、遅れが 1 多く見えることがあった (画面のフレームが遅いとき)。同じ画面のフレームで書いたツールバーの `(i / n)` で数えるように直した。
  - `test/e2e/view3d.spec.ts` のテストの直し (2026-12-04): PR のプッシュの CI (Chromium) で、3D の時刻が最新から 14.33 フレーム後ろに見え、許す幅 (14) を超えた。
    - 原因: テストは、3D の時計の時刻とフレームの数を、画面のフレームとフレームの間に読んでいた。描いた後にフレームが届くと、遅れが多く見える。逆に、フレームが遅れて届くと、時計は最新の方へ進む (仕様。途切れたら最新まで進む) ので、遅れが少なく見える。どちらもアプリの誤りではない。手元で 16 本を同時に動かすと、6 本が落ちた。
    - 測った遅れ (画面のフレームの直後に読んだもの): 静かなときは 8.4〜9.9 フレーム、16 本を同時に動かすと 7.5〜10.3 フレーム。目標は「遅れ 10 フレーム − 最新が届いてからの時間」で、時計は目標の 2 フレーム後ろ (`LiveClock.SNAP`) から少し前までにいる。
    - 直し: 画面のフレームの中で、アプリが描いた後に読む (requestAnimationFrame)。幅を、最新から 6〜12 フレーム後ろにした (後ろは遅れ 10 + SNAP 2。前は、遅れて届くフレームの分を見込んだ)。途切れて届き直した後の「遅れの分だけ後ろに戻る」も、9 から 6 フレーム以上にした。遅らせない誤り (0〜1 フレーム後ろ) や、遅れを倍にする誤りは捕まる。目標の計算そのものは、単体テスト (`live-delay.test.ts`、`live-clock.test.ts`) で確かめている。
    - 直したテストは、16 本を同時に動かしても通った。遅延ライブで飛ぶボールのテストと合わせて 24 回ずつ 16 本を同時に動かしても、2 回とも 48 件が通った。
- **文書:**
  - `docs/parity.md`:
    - §1 に遅延ライブの行を足した (rcssmonitor と違う 3 つの点も書いた)。
    - §2 の Change Playmode の行に、D4 と S17 を書いた。
    - ツールバーのアイコンとコマンドラインオプションの行を直した。
  - README の Live。
  - `docs/todo.md` の W8。
- **コミットの前に確かめたこと:**
  - lint、format:check、typecheck: 通った。
  - 単体テスト: 44 ファイル 548 件が通った (`live-delay.test.ts` の 16 件を含む)。
  - build、build:single: 通った。
  - E2E テスト (Chromium): 99 件が通った。ライブのテストは、並べて 4 回ずつ動かして通った。
  - まだ確かめていないこと: ユーザが、擬似サーバのライブで、2D、3D、スコア、時刻がそろって遅れることと、ボタン、メニュー、設定、審判の操作の知らせを確かめる (§5 の完了条件)。Firefox の E2E テスト。

### 4.3 Phase 3: 遅延ライブで飛ぶボール

#### 4.3.1 設計

- **終わりがわかったか** (`decided(i)`):
  - 最後の区間は、終わりがわからない。
  - ぶつかりで終わる区間は、その後のトラップ (3 サイクル以内に触れるか) が決まるまで、わからない。
  - ほかの区間は、わかる。
- **地面に置く** (S3):
  - ライブでは、3D の描くフレームの番号を計算に渡す。
  - 描くフレームの区間がキックで始まり、まだ終わりがわかっていなければ、その区間を地面に置いたままにする。
  - 後の区間は、地面の高さから始まる。
- **いつ飛ばすか:** ログの再生と、遅延ライブ (`live_delay` がオン) のとき。遅らせないライブでは飛ばさない (S14)。
- **測る:**
  - 全長の試合ログ (`test/fixtures/full/`) で、遅れが 1、2、3 秒のときの割合を測る。割合は、ログの再生で宙にあるフレームのうち、遅延ライブでも宙に描けたもの。
  - rcssmonitor の測定 (2.2) と比べる。
- **文書:**
  - `docs/parity.md`: 宙を飛ぶボールの行に、ライブの扱いを足す。
  - README。
  - `docs/todo.md`: W7 と W8 を片付ける。

#### 4.3.2 実装 (2026-12-03)

- **Phase の初めに決めたこと (3.3):**
  - 作り直しの時間を、全長の試合ログのフレームを 1 本ずつ増やし、描くフレームを遅れの分だけ後ろにして測った (Node.js。ブラウザも同じ V8)。試合の終盤で 1 回 4〜9 ms (最大 13 ms) かかった。1 秒に 10 回、描画がその分延び、コマが落ちるおそれがある。
  - 時間の内訳: ほぼすべてが、フレームの全体をなめる所 (触れた所、置き直し、ぶつかり) だった。浮かせ方 (`loft()`) は 0.01 ms。
  - ユーザが、増えた所だけ見直すことにした (D9)。
- **入れたもの:**
  - `src/view/render3d/ball-flight.ts`:
    - `decided(i)`: rcssmonitor と同じ。最後の区間と、トラップが決まっていないぶつかりの区間は、終わりがわからない。
    - `update(frames, sp, radius, liveDrawn)`: 遅延ライブでは、描くフレームを渡す。
    - `groundDrawn()`: 描くフレームの区間がキックで始まり、終わりがわからなければ、地面に置いたままにする (S3)。区間の最初のフレームの試合の時刻 (time、stime) で覚える。別の試合 (最初のフレームが違う) と `clear()` で忘れる。
    - 区間に `grounded` を足した。
    - 作り直しで前の区間を使い回すとき、地面に置いたかも比べる。地面に置いた区間は浮かせない。
    - `scan()` (D9): 触れた所、置き直し、ぶつかり (ビットのあるもの、速さの変化によるもの)、高さのあるフレームを持ち続ける。フレームが増えたら、増えたフレームと、その手前の 3 フレームだけを見直す。フレーム k の結果は、k の前後 1 フレームにしかよらないので、全部を見直したときと同じになる。ほぼ止まる所で切ることと区間は、今までどおり毎回作る (フレームの数によるため)。
  - `src/view/render3d/render3d.ts`:
    - 飛ばすのは、ログの再生と遅延ライブ。遅延ライブでは、3D の描くフレームを渡す。
    - テスト用の状態に、地面に置いた区間の数を足した。
  - `src/view/renderer.ts`、`src/ui/field-view.ts`、`src/ui/app.ts`: 描くフレームの情報に `delayedLive` を足した。
  - `src/ui/dialogs/config-dialog.ts`: Flight のツールチップを、rcssmonitor の文 (ライブでは遅延ライブのときだけ) にした。
- **rcssmonitor とのビットまでの照らし合わせ:**
  - Phase 1 の道具を、この環境の `.tmp/bf-ref/` に作り直した。遅延ライブのまね (フレームを 1 本ずつ増やし、描くフレームを遅れの分だけ後ろにして作り直し、最後にライブでなく見直す) を足した。コミットしない。
  - ログは 10 本: サンプル 3 本と、ユーザがこの環境に置いた全長の試合ログ 7 本。
  - 結果: ログの再生、37 ずつ増やしたとき、遅延ライブ (遅れ 1、1.5、2、3 秒) のどれも、区間、上向きの初速、地面に置いた区間、各フレームの高さがビットまで同じだった。増えた所だけ見直す形 (D9) でも同じ。
- **測ったこと:**
  - 作り直しの時間 (D9 の後): 試合の終盤で 1 回平均 0.23〜0.30 ms、最大 0.8 ms。
  - rcssmonitor のコードの作り直しの時間 (2026-12-04): 照らし合わせの道具で `ball_flight_3d.cpp` (rcssmonitor の develop `d68ce41`) を Qt の外でコンパイルし、フレームを 1 本ずつ増やし、描くフレームを 30 フレーム (3 秒) 後ろにして、試合の最後の 1000 回を測った。

    | 試合 | フレーム | 平均 | 95 % 点 | 最大 |
    |---|---|---|---|---|
    | 1-json | 6,209 | 0.27 ms | 0.30 ms | 0.36 ms |
    | HELIOS2022 と CYRUS | 8,406 | 0.37 ms | 0.42 ms | 0.52 ms |
    | CYRUS と HELIOS2024 | 10,557 | 0.61 ms | 0.76 ms | 1.66 ms |

    rcssmonitor の文書の 0.14〜0.2 ms (§2) より長く、フレームの数に比例して延びる。ライブで持つフレームの上限 (`DispHolder` の 65,535) の近くでは、1 回 4 ms ほどになる見込み。今の 1 秒に 10 回なら差し支えないので、急ぎではない改善として rcssmonitor に知らせた (D9)。
  - ログの再生で宙にあるフレームのうち、遅延ライブでも宙に描けた割合 (全長の試合 7 本):

    | 遅れ | 割合 | rcssmonitor の 4 本 |
    |---|---|---|
    | 1 秒 | 55〜82 % | 62〜82 % |
    | 1.5 秒 | 68〜97 % | 81〜97 % |
    | 2 秒 | 76〜99 % | 90〜98 % |
    | 3 秒 | 88〜100 % | 99.3〜100 % |

    3 秒では、7 本のうち 6 本が 98.6 % 以上で、地面に置いた区間は 0〜2。HELIOS2024 と RoboCIn の試合 (2025-02-20) だけ 87.7 % (地面に置いた区間 5)。計算は rcssmonitor と同じなので、ログによる違い。
- **テスト:**
  - 単体テスト `test/unit/ball-flight.test.ts` に 5 件を足した (23 件):
    - rcssmonitor の `liveGrounded` と `decidedEnds`。`stopCut` に `decided(0)` を足した。
    - フレームを 1 本ずつ増やしても、全部を一度に読んだときと同じになること (サンプルのログ。D9)。
    - 全長の試合ログがあるときだけ: 遅延ライブで宙に描けた割合 (1 秒で 55 % 超、2 秒で 90 % 超、3 秒で 99 % 超、遅れが長いほど多い) と、作り直しの時間 (どの回も 10 ms 未満)。
  - E2E テスト `test/e2e/view3d.spec.ts` に 1 件:
    - 擬似サーバのライブを 3 秒遅らせると、長いボール (サンプルのフレーム 112〜120) が 1 m より高く飛ぶ。
    - 1 秒では、終わりがわかる前に描くので地面に置き、ライブを終えて見直しても地面のまま (S3)。
    - Phase 1 の E2E テストの、飛ぶボールの状態の比べ方に、地面に置いた区間の数 (0) を足した。
  - テストの直し (2026-12-04): 足した E2E テストが、CI (Chromium) で落ちた。
    - 落ちた所: 1 秒の遅れで、フレーム 99〜129 のどこかでボールが 0.05 m 浮いていた。
    - 原因: 擬似サーバはサーバの 5 倍の速さでフレームを送るので、画面のフレームが遅いと、3D は 1 回に何フレームも進む。終わりがわかる前の窓が短い区間 (98 からの長いボールは 4 フレーム) を描かずに通り過ぎると、その区間は地面に置かれず飛ぶ。描いたフレームしか地面に置けないので、rcssmonitor と同じ振る舞いで、アプリの誤りではない。実際の速さでは、1 フレームを何度も描くので、まず起きない。
    - 直し: 窓が 10 フレームある、111 からの長いボールだけを見る。画面のフレームが 0.1 秒に 1 回でも、必ず窓の中を描く。確かめは「地面にある」ではなく「ログの再生の 1.78 m より低い (0.5 m 未満)」とした。手前の区間が飛ぶと、ボレーで 0.38 m から落ちて跳ねる分が残るため。
    - 直したテストは、並べて 4 回と、8 本を同時に動かして負荷をかけても通った。
  - テストの 2 回目の直し (2026-12-04): PR の CI (Chromium) で、同じテストの遅れ 3 秒の確かめが落ちた。
    - 落ちた所: フレーム 112〜120 を描いた標本が 1 つもなかった (高さの最大が `-Infinity`)。
    - 原因: テストは、3D が開いてから画面のフレームごとに標本を取っていた。3D が開くのが遅いと、標本を取り始めたときには、描くフレームが 120 を過ぎている。画面のフレームの間隔が 180 ms を超えても、9 フレームを丸ごと飛ばす。遅れ 3 秒では、描く時期によらず長いボールは飛ぶので、アプリの誤りではない。1 秒の確かめも、標本がなければ「0.5 m 未満」が空のまま通っていた。
    - 直し:
      - 3D を先に開き、それから接続ダイアログでつなぐ。初めのフレームから描く。
      - 3 秒: 標本ではなく、ライブを抜けてフレーム 116 を表示し、ボールが 1 m より高いことを確かめる。描くフレームによらず成り立つ。
      - 1 秒: 擬似サーバの間隔を 20 ms から 50 ms にし、終わりがわかる前の窓 (111〜120) を 200 ms から 500 ms に広げた。窓の中を描いた標本があることも確かめる。
      - テストに `test.slow()` を付けた (1 秒の確かめが 7 秒ほどかかるため)。
    - 直したテストは、並べて 4 回、8 本を同時に、16 本を同時に動かしても通った。
- **文書:**
  - `docs/parity.md` の宙を飛ぶボールの行: 状態を「済」にし、ライブの扱い、測った割合、作り直しの時間を書いた。
  - README の 3D。
  - `docs/todo.md`: W7 と W8 を片付けた。
- **コミットの前に確かめたこと:**
  - lint、format:check、typecheck: 通った。
  - 単体テスト: 44 ファイル 553 件が通った。
  - build、build:single: 通った。
  - E2E テスト (Chromium): 100 件が通った。足したテストは、2 回動かして通った。
  - ユーザが確かめたこと (2026-12-04): 擬似サーバのライブで、ボールが宙を飛ぶこと (§5 の完了条件)。Firefox の E2E テストがすべて通ること。

## 5. Phase

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | 宙を飛ぶボール (ログの再生) (4.1)。3.3 の Phase 1 の項目を決める | 単体テスト、E2E テスト (Chromium と Firefox)、CI が通る。ユーザが、全長の試合ログの 3D で、長いボールやクロスが宙を飛ぶことと、止めても戻しても同じ高さになることを確かめる |
| 2 | 遅延ライブ (4.2)。3.3 の Phase 2 の項目を決める | 単体テスト、E2E テスト、CI が通る。ユーザが、擬似サーバのライブで、2D、3D、スコア、時刻がそろって遅れることを確かめる。ボタン、メニュー、設定、審判の操作の知らせも確かめる |
| 3 | 遅延ライブで飛ぶボール (4.3) | 単体テスト、E2E テスト、CI が通る。ユーザが、擬似サーバのライブを 3 秒遅らせ、ボールがログの再生と同じく飛ぶことを確かめる |

## 6. テスト

- **方針:**
  - rcssmonitor の単体テストの場面と値を手本にする (総合の計画 S4)。
  - E2E テストは、単一 HTML を file:// で開いて行う。3D は、テスト用のフック (`window.rcssmonitorWeb`) で、描いた物の位置を確かめる。
  - ライブは、擬似サーバ (`tools/replay-server/`) で確かめる。
- **単体テスト (Vitest):**
  - **Phase 1:**
    - `ball-flight.test.ts` (新規)。rcssmonitor の `test_ball_flight_3d` の場面:

      | 場面 | 確かめること |
      |---|---|
      | `height` | 弾道とバウンド |
      | `longBall` | 長いボールと、次の区間の始まりの高さ |
      | `bounces` | 見た目を決める値と、バウンド |
      | `lift` | 少し浮かせる |
      | `ground` | 浮かせないもの |
      | `lane` | パスの線の上の相手 |
      | `setPieces` | セットプレイとクロス |
      | `shots` | シュートとクロスバー |
      | `placedAtEnd` | 終わりの置き直し |
      | `cuts` | 区間の切れ目 |
      | `stopCut` | 止まる所 |
      | `frames` | フレームが増えたときの使い回しと、サーバの高さ |
      | `readers` | キャッチしたときの高さと、軌跡の点 |

    - `variety()` の値 (S6)。
    - `ball-aids.test.ts` に、軌跡の高さを足す。
    - `settings.test.ts` に、`ball_flight_3d` を足す。
    - 全長の試合ログがあるときだけ、区間の数と計算の時間を確かめる。
  - **Phase 2:**
    - `live-delay.test.ts` (新規)。rcssmonitor の `test_log_player` の場面:

      | 場面 | 確かめること |
      |---|---|
      | `options` | 秒数の丸め |
      | `liveIndex` | 遅れ 30、100 フレームで、届いてからのサイクル数が 0 なら 69、1.0 なら 70、40 なら 99。待ち |
      | `delayFrames` | 遅れのフレーム数。3 秒で 30、1.5 秒で 15、`simulator_step` が 50 ms なら 1.5 秒で 30 |
      | `following` | 追い方。待ち、まとめて届いたとき、手で動かした後 |
      | `switching` | 切り替え。99 → 69 → 49 → 79 → 99 |
      | `drawnToTheEnd` | 最後まで描く |
      | `notLive` | ライブでないとき |

    - rcssmonitor の `test_interpolate` の `positionOfLive` の、遅れの場面。
    - `liveIndex()` が `floor(liveTime())` と同じことを、格子で確かめる (S10)。
    - `settings.test.ts` に D6 と S12 を足す。`playback.test.ts` も直す。
  - **Phase 3:**
    - `ball-flight.test.ts` に、rcssmonitor の 2 つの場面を足す。
      - `liveGrounded`: 描くフレームが区間の中なら地面のまま。見直しても地面。別の試合では忘れる。
      - `decidedEnds`: トラップ。
    - 遅らせないライブでは飛ばず、遅延ライブで飛ぶこと (rcssmonitor の `test_frame_builder_3d` の `ballFlight`)。
    - 全長の試合ログがあるときだけ、4.3.1 の割合を測る。
- **E2E テスト:**
  - **Phase 1** (`view3d.spec.ts`):
    - 長いボールのログで、Flight がオンなら区間の中でボールが浮き、オフなら地面にある。
    - 止めて戻しても、同じ高さになる。
    - 軌跡の点と影。
    - 設定ダイアログ、Default、URL の引数。
  - **Phase 2** (`live.spec.ts`):
    - 擬似サーバのライブを、URL (`live_delay=1`) とボタンで遅らせる。
    - 描くフレームが、最新から遅れの分だけ前にある (2D、ツールバーの時刻、スコアボード、3D)。
    - 時刻の欄が `LIVE -1.0 s` になる。待ちの間は最初のフレームを描く。切り替えで跳ぶ。
    - コマ送りでライブを終え、Ctrl+L で遅れた所に戻る。
    - 審判の操作の知らせ (D3)。
    - Change Playmode のボールの位置 (D4。擬似サーバの coach のモード)。
    - 切断の後に、最後まで描く (S11)。
  - **Phase 3** (`view3d.spec.ts`): 擬似サーバで長いボールのライブを流し、遅らせると飛び、遅らせないと地面にあることを確かめる。
- **各 Phase のコミットの前:**
  - CI と同じ確認: lint、format:check、typecheck、test、build、build:single、Chromium の E2E。
  - Firefox の E2E は、ユーザに `npm run test:e2e:firefox` を頼むか、CI で見る。

## 7. 変更するファイル (見込み)

| ファイル | 内容 |
|---|---|
| `src/view/render3d/ball-flight.ts` (新規) | 飛ぶボールの計算 (Phase 1)、ライブの扱い (Phase 3) |
| `src/view/render3d/render3d.ts`、`ball-aids.ts` | ボール、影、軌跡の高さ (Phase 1、3) |
| `src/view/renderer.ts`、`src/ui/field-view.ts` | 描くフレームの情報の `live` (Phase 1。2026-12-03 に足した。4.1.2) と `delayedLive` (Phase 3。4.3.2) |
| `src/playback/live-delay.ts` (新規)、`src/playback/playback.ts` | 遅延ライブの時刻 (Phase 2) |
| `src/view/render3d/interpolate.ts` | 3D の時計の目標の遅れ (Phase 2)。→ 時計を後ろへ跳ばさない指定を足し (D8)、`liveTime()` を `live-delay.ts` へ移した (S10。2026-12-03) |
| `src/options/settings.ts` | `ball_flight_3d` (Phase 1)。`live_delay`、`live_delay_seconds`、刻み、URL (Phase 2) |
| `src/ui/dialogs/config-dialog.ts` | Flight (Phase 1)、Live のグループ (Phase 2) |
| `src/ui/app.ts` | 設定の当てはめ (Phase 1)。時刻、メニュー、切断、審判の操作のつなぎ (Phase 2)。ライブで飛ばす (Phase 3) |
| `src/ui/toolbar.ts`、`src/ui/referee.ts`、`index.html` | ボタン、時刻の欄、審判の操作の知らせ (Phase 2) |
| `test/unit/`、`test/e2e/view3d.spec.ts`、`test/e2e/live.spec.ts`、`test/fixtures/` | §6 |
| `test/e2e/settings.spec.ts` | Players & Ball タブの Default のツールチップ (Phase 1。2026-12-03 に足した。4.1.2) |
| `docs/parity.md`、README、`docs/todo.md` | 文書 |

## 8. 対象外

- **2D でのボールの高さ:** 2D は飛ばさない (S1)。2D での高さの表し方は、`docs/todo.md` §3 の 2.5 次元の項目のまま (rcssmonitor とそろえて決める)。
- **キーパーの高低のキャッチ:** W29 で入れる (D5)。`docs/todo.md` の W29 に書いた。
- **審判の操作を遅れに合わせること:** 操作はすぐ送る (D3)。遅れた画面に合わせて送るのを遅らせたり、遅延ライブの間は使えなくしたりはしない。

## 9. 記録

### 2026-12-03: 計画の作成

- 総合の計画 §6.2 の単独の計画書として作った。
- 調べたこと:
  - Web 版 (develop `94687a4`) (2.1):
    - ライブのフレームの流れ。
    - 表示しているフレームを読む所 (2D、ツールバー、スコアボード、審判の操作、3D の時計)。
    - ボールの高さ、軌跡、人型のキャッチ、設定、ツールバー、テスト。
  - rcssmonitor (develop `d68ce41`) の W7 と W8 のソース、テスト、文書 (2.2)。W7 と W8 のファイルは、総合の計画の時点 (`70e9b72`) から変わっていない。
- ユーザが決めたこと: D2〜D6。
- 気づいたこと (rcssmonitor):
  - 遅延ライブの間、Referee メニューの Change Playmode は、表示している数秒前のボールの位置から始まる (D4)。
  - 人型の高低のキャッチは、人型の動作の改善 (`d0b9580`) で入ったもので、Web 版の人型にはない (D5)。
- `docs/todo.md` の W7 と W8 に、この計画書を書き添えた。W29 に D5 を書いた。
- この後: 計画を確定する。計画 ID を振り、次の案を示す。
  - 計画 Issue (総合の計画の計画 Issue のサブ Issue) と、Phase のサブ Issue。
  - rcssmonitor への Issue (D4)。

### 2026-12-03: 計画の確定

- ユーザが計画を確かめ、Issue の案を了承した。
- 計画 ID を RMW-03 にした。このリポジトリで 3 つ目の計画 Issue。
- 計画 Issue (ラベル `plan`): https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36 。総合の計画の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 のサブ Issue にした。
- Phase のサブ Issue: https://github.com/hidehisaakiyama/rcssmonitor-web/issues/37 〜 https://github.com/hidehisaakiyama/rcssmonitor-web/issues/39 。「Phase と Issue」の表に書いた。
- rcssmonitor への Issue: https://github.com/rcsoccersim/rcssmonitor/issues/86 (D4)。
  - 英語だけで書いた。前の追従 Issue https://github.com/rcsoccersim/rcssmonitor/issues/81 と同じ。
  - 追従は独立しているので、計画 Issue のサブ Issue にはしなかった。Phase 2 の Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/38 を blocked by にした。Web 版の実装を手本にできるように。
- これらを Project (owner `hidehisaakiyama`、number 4) に加え、Status を Todo にした。
- Issue の本文にある計画書への URL は、作業ブランチ `docs/ball-flight-live-delay-plan` のパスで書いた (rcssmonitor の Issue も)。develop に取り込んだ後、develop のパスへ直す。
- 総合の計画書の §6.2 と「Phase と Issue」の §6.2 の行に、この計画書と計画 Issue を書いた。
- この後:
  - このブランチを PR で develop に取り込む。
  - その後、ユーザの確認を受けて Phase 1 に着手する。ユーザが GitHub で develop から `feature/ball-flight-live-delay` を作る。

### 2026-12-03: Phase 1 宙を飛ぶボール (ログの再生)

- ユーザの確認を受けて、`feature/ball-flight-live-delay` で Phase 1 に着手した。
- 3.3 の Phase 1 の項目を決めた。サンプルのログに長いボールがあったので、E2E テストにはそれを使う。
- rcssmonitor の `BallFlight` を移し、ログの再生の 3D のボール、影、軌跡につないだ。設定 `ball_flight_3d` と、設定ダイアログの Flight を足した (4.1.2)。
- S15 (float の丸めをそろえる) と S16 (ライブのモードで決める) を足した。3.3 に、Phase 3 の初めに作り直しの時間を測ることを足した。
- rcssmonitor のコードを `.tmp/` でコンパイルし、8 本のログで、区間、上向きの初速、各フレームの高さがビットまで同じことを確かめた。
- `docs/parity.md`、README、`docs/todo.md` を直した。`docs/todo.md` §6 に、この計画の計画書の PR の CI のフレーク (7 回目) を書いた。
- 確かめたこと: lint、format:check、typecheck、単体テスト (43 ファイル 532 件)、build、build:single、E2E テスト (Chromium、94 件) が通った。
- ユーザが、ブラウザで全長の試合ログの 3D を確かめた。見た目に問題はなかった。
- ユーザが Firefox の E2E テストを動かすと、足したテストが 1 件落ちた。テストが、Flight を外した後の描き直しを待たずに、描いた結果を読んでいた。描いた結果を待つように直した (4.1.2)。直したテストは、ユーザが Firefox で動かして通った。
- この後:
  - コミットしてプッシュし、CI を見る。
  - Phase 2 は、ユーザの確認を受けてから始める。

### 2026-12-03: Phase 2 遅延ライブ

- 作業の環境を別のマシンに移した。CI と同じ確認が通ることを確かめてから始めた。全長の試合ログは、ユーザが置いた 7 本 (前のマシンと同じではない) と `test/fixtures/full/` の 2 本。
- ユーザの確認を受けて、`feature/ball-flight-live-delay` で Phase 2 に着手した。
- 3.3 の Phase 2 の項目を決めた。ユーザが、知らせの文と時間 (D7) を決めた。フレームが途切れたときは、擬似サーバで確かめた結果を見て、ユーザが、3D も戻らずに止まり、rcssmonitor にも知らせると決めた (D8)。
- 遅延ライブの時刻の計算、`Playback`、3D の時計、ツールバーのボタンと速さの欄、Monitor メニュー、設定と設定ダイアログ、URL、審判の操作を入れた (4.2.2)。S17 を足した。
- ユーザが、2D の `liveIndex()` と 3D の `liveTime()` がほぼ同じ計算だと指摘した。`liveTime()`、`waitingLive()`、`LIVE_DELAY` を `src/playback/live-delay.ts` に移し、`liveIndex()` を `liveTime()` から作るようにまとめた (S10 を変えた)。振る舞いは変わらない。テストは、読み込む場所を直し、格子のテストに遅らせないときの違いを足した。単体テストは同じ 548 件がすべて通った。
- `docs/parity.md`、README、`docs/todo.md` を直した。
- 確かめたこと: lint、format:check、typecheck、単体テスト (44 ファイル 548 件)、build、build:single、E2E テスト (Chromium、99 件) が通った。
- rcssmonitor への Issue (D8): ユーザの確認を受けて https://github.com/rcsoccersim/rcssmonitor/issues/87 を作った。英語だけで書いた (前の追従 Issue と同じ)。追従は独立しているので、Phase 2 の Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/38 を blocked by にし、Project に加えて Todo にした。計画書への URL は作業ブランチのパスで書いた。取り込みの後、develop のパスへ直す。
- この後:
  - コミットしてプッシュし、CI を見る。
  - ユーザが、擬似サーバのライブで確かめ、Firefox の E2E テストを動かす。
  - Phase 3 は、ユーザの確認を受けてから始める。

### 2026-12-03: Phase 3 遅延ライブで飛ぶボール

- ユーザが、擬似サーバのライブと Firefox の E2E テストで Phase 2 を確かめた。#38 を閉じた。
- ユーザの確認を受けて、`feature/ball-flight-live-delay` で Phase 3 に着手した。
- 3.3 の Phase 3 の項目を調べた。フレームが届くたびの作り直しが、試合の終盤で 1 回 4〜9 ms (最大 13 ms) かかった。ユーザが、増えた所だけ見直すことにした (D9)。直した後は平均 0.23〜0.30 ms。
- rcssmonitor の `decided()` と `groundDrawn()` を移し、遅延ライブでボールを飛ばすようにした。Flight のツールチップを rcssmonitor の文にした (4.3.2)。
- 照らし合わせの道具を作り直し、10 本のログで、ログの再生、増やしながら、遅延ライブ (1〜3 秒) のどれも rcssmonitor とビットまで同じことを確かめた。遅延ライブで宙に描けた割合は、3 秒で 88〜100 % (7 本のうち 6 本は 98.6 % 以上)。
- `docs/parity.md`、README、`docs/todo.md` (W7 と W8 を片付けた) を直した。
- 確かめたこと: lint、format:check、typecheck、単体テスト (44 ファイル 553 件)、build、build:single、E2E テスト (Chromium、100 件) が通った。
- これで、計画の 3 つの Phase をすべて実装した。
- この後:
  - コミットしてプッシュし、CI を見る。
  - ユーザが、擬似サーバのライブを 3 秒遅らせ、ボールが飛ぶことを確かめ、Firefox の E2E テストを動かす。
  - その後、`feature/ball-flight-live-delay` を PR で develop に取り込む。取り込みの後、rcssmonitor への Issue (https://github.com/rcsoccersim/rcssmonitor/issues/87) の本文の計画書への URL を、develop のパスへ直す。

### 2026-12-04: Phase 3 の確かめ

- ユーザが、擬似サーバのライブで、ボールが宙を飛ぶことを確かめた。
- ユーザが、Firefox の E2E テストを動かした (すべて通った)。
- コミットしてプッシュすると、足した E2E テストが CI (Chromium) で落ちた。画面のフレームが遅いと、終わりがわかる前の窓が短い区間を描かずに通り過ぎ、その区間が飛ぶ (rcssmonitor と同じ振る舞い)。テストを、描くタイミングによらずに成り立つ形に直した (4.3.2)。
- この後:
  - 直しをコミットしてプッシュし、CI を見る。
  - その後、`feature/ball-flight-live-delay` を PR で develop に取り込む。取り込みの後、rcssmonitor への Issue (https://github.com/rcsoccersim/rcssmonitor/issues/87) の本文の計画書への URL を、develop のパスへ直す。

### 2026-12-04: rcssmonitor への Issue (D9)

- rcssmonitor のコードの作り直しの時間を、照らし合わせの道具で測り直した。試合の終盤で平均 0.27〜0.61 ms で、フレームの数に比例して延びた (4.3.2)。D9 の行と `docs/parity.md` の 0.14〜0.2 ms は rcssmonitor の文書の値だったので、測った値を書き足した。
- ユーザの確認を受けて、D9 を rcssmonitor に https://github.com/rcsoccersim/rcssmonitor/issues/88 で知らせた。英語だけで書いた (前の追従 Issue と同じ)。追従は独立しているので、Phase 3 の Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/39 を blocked by にし、Project に加えて Todo にした。
- 計画書への URL は、作業ブランチを消した後も切れないよう、develop のパスで書いた。develop には計画の確定時の計画書がすでにあるので、取り込みの前もリンクは切れない。https://github.com/rcsoccersim/rcssmonitor/issues/87 の本文の URL も、取り込みを待たずに develop のパスへ直した。
- 計画書、`docs/parity.md` (宙を飛ぶボールの行)、`docs/todo.md` (W7) に #88 を書いた。
- この後:
  - コミットしてプッシュし、CI を見る。
  - ユーザが Phase 3 の完了を確かめたら、`feature/ball-flight-live-delay` を PR で develop に取り込む。

### 2026-12-04: 遅延ライブで飛ぶボールの E2E テストの 2 回目の直し

- ユーザが Phase 3 の完了を確かめた。#39 を閉じ、ユーザが develop への PR を作った。
- PR の CI (Chromium) で、Phase 3 で足した E2E テストの遅れ 3 秒の確かめが落ちた。3D が開くのが遅いか、画面のフレームの間が空くと、見るフレームを描いた標本が取れない。テストの作りの問題で、アプリの誤りではない。3D を先に開いてからつなぎ、3 秒は標本に頼らずに確かめ、1 秒は擬似サーバを遅くして窓を広げた (4.3.2)。
- 確かめたこと: lint、format:check、typecheck、単体テスト (44 ファイル 553 件)、build、build:single、E2E テスト (Chromium、100 件) が通った。直したテストは、並べて 4 回、8 本を同時に、16 本を同時に動かしても通った。
- この後:
  - コミットしてプッシュし、PR の CI を見る。
  - CI が通ったら、計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/36 を In review にし、ユーザが PR を Squash Merge で develop に取り込む。

### 2026-12-04: 遅延ライブの 3D の E2E テストの直し

- ユーザが、直した E2E テストを Firefox で動かした (すべて通った)。
- プッシュの CI (Chromium) で、Phase 2 で足した、遅延ライブの 3D が遅れの分だけ後ろにあることを確かめる E2E テストが落ちた。テストが、画面のフレームとフレームの間に時刻と数を読んでいたことと、フレームが遅れて届いたときの時計の進み方を幅に見込んでいなかったことによる。アプリの誤りではない。画面のフレームの中でアプリが描いた後に読み、幅を最新から 6〜12 フレーム後ろにした (4.2.2)。
- 確かめたこと: lint、format:check、typecheck、単体テスト (44 ファイル 553 件)、build、build:single、E2E テスト (Chromium、100 件) が通った。直したテストは、16 本を同時に動かしても通った。
- この後:
  - コミットしてプッシュし、PR の CI を見る。
  - CI が通ったら、ユーザが PR を Squash Merge で develop に取り込む。

# rcssmonitor との機能対応表

rcssmonitor (Qt 版) の機能と、rcssmonitor-web での扱いをまとめた表。各フェーズの終わりに「状態」を更新する。

- 参照箇所は rcssmonitor リポジトリの `src/` からの相対パス。
- 状態の値は 未着手 / 作業中 / 済 / 対象外 のいずれか。

## 1. 接続とライブ表示

| 機能 | rcssmonitor | Phase | 状態 | 備考 |
|---|---|---|---|---|
| 既定の接続先に接続 (Ctrl+C) | main_window.cpp:295 | 4 | 済 | 前回の接続先に、ダイアログなしで接続する。文字を選択している間はブラウザのコピーに譲る。接続中は何もしない (rcssmonitor と同じ)。キーは Phase 5 で見直す |
| 接続先を指定して接続 (Connect to ...) | connect_dialog.cpp | 4 | 済 | ツールバーのボタン。host、port、path に加えて自動再接続と待ち時間も指定する。トランスポートの選択はない (WebSocket のみ)。接続先は localStorage に保存する。既定は localhost:6080/monitor |
| 切断 (`(dispbye)`) | main_window.cpp:314 | 4 | 済 | ツールバーのボタン。ページを閉じたときも `(dispbye)` を送る |
| ライブモード (Ctrl+L) | main_window.cpp:330 | 4 | 済 | 接続中だけ使える (rcssmonitor と同じ)。ライブ中もコマ送りなどで過去に戻れ、Ctrl+L で最新に戻る |
| ライブの 3D の描く時刻 | view3d/interpolate.cpp (`LiveClock`) | 20.0.0 | 済 | 最新の 2 つ前のフレームから、最新のフレームが届いてからの時間で進む時刻に、時計で寄せていく (rcssmonitor 20 の `LiveClock` と同じ。追いつく時定数 3 サイクル、2 サイクルより離れたら跳ぶ、戻らない、最新のフレームの先へ進まない)。フレームが早く、または遅く見えても、描く時刻が跳ばない。時計は画面のフレームの時刻 (`requestAnimationFrame`) で進める。遅れは rcssmonitor 20 と同じ 2 サイクル (人型の動作が、ログの再生と同じく、振りかぶりから見える。前の版は 1 サイクルで、次のフレームが遅れて届くたびに時計が最新のフレームに追いついて止まった。`docs/plan/2026-12-05-00_figure-motion.md` D5)。遅らせないライブでは、3D が 2D (最新のフレーム) より 2 サイクル遅れる。`docs/plan/2026-12-02-00_desktop-port.md` §F、W24 |
| 遅延ライブ (Live Delay) | log_player.cpp (`liveIndex`、`showDelayedLive`)、main_window.cpp (`toggleLiveDelay`)、view3d/interpolate.cpp (`waitingLive`) | 20.0.0 | 済 | ライブを、最新のフレームから設定の秒数だけ遅らせて描く。設定 `live_delay` (既定はオフ) と `live_delay_seconds` (既定 3 秒、1〜7 秒、0.5 秒刻み。外れた値は刻みに丸めて範囲に収める)。設定ダイアログの Show タブの Live (Delay、Seconds)、ツールバーのボタン (Live Mode の後。いつも使える)、Monitor メニュー (Live Mode の後、チェックつき) で切り替える。キーはない。どれも rcssmonitor と同じ。遅れのフレーム数は、秒数をサーバの `simulator_step` で割ったもの。2D、ツールバーの時刻とスライダ、スコアボード、審判の操作が読むフレームの番号を遅らせ、3D はライブの時計の目標を遅れの分だけ後ろにする。新しいフレームが届いた時刻から、サーバの速さで前へだけ進む (rcssmonitor の 25 ms のタイマーの代わりに、画面のフレームごとに進める)。フレームが遅れの分たまるまでは、最初のフレームで待つ。Live Mode (Ctrl+L) と、遅れの設定を変えたときは、遅れた所へ跳ぶ。遅延ライブの間は、速さの欄が `LIVE -3.0 s` になる。切り替えると、ステータスバーに `Live delay: 3.0 s` か `Live delay: off`。接続が切れたら、残りを最後まで描いてからライブを終える。rcssmonitor と違うところ: (1) 審判の操作の知らせに、画面の遅れを添え (`Kick off (sent now; the view is 3.0 s behind)`)、3 秒以上出す。(2) フレームが途切れて届き直したとき、3D は後ろへ跳ばず (rcssmonitor は最大で遅れの分だけ戻り、同じ動きを描き直す。rcssmonitor への Issue https://github.com/rcsoccersim/rcssmonitor/issues/87)、2D と同じく遅れの分だけ後ろに戻るまで止まる。(3) URL の `live_delay` は、rcssmonitor のコマンドライン `--live-delay` と同じく秒数を受ける (0 はオフ。`1` は 1 秒で、ほかの真偽の設定と読み方が違う)。`on`、`off` も受ける。`docs/plan/2026-12-03-01_ball-flight-live-delay.md` 4.2、W8、D3、D6〜D8 |
| 起動時に自動接続 | options.cpp:218 | 4 | 済 | URL パラメータ `connect=1` (`host`、`port`、`path` も指定できる)。既定は接続しない |
| 無通信 5 秒で切断 | monitor_client.cpp:319-338 | 4 | 済 | 自動再接続のときは待ち時間の秒数 (rcssmonitor と同じ) |
| 自動再接続と待ち時間 | monitor_client.cpp:345-360 | 4 | 済 | 接続ダイアログ、または URL パラメータ `auto_reconnect_mode`、`auto_reconnect_wait`。切断の 1 秒後に接続し直す。rcssmonitor と違い、新しい接続が受け入れられるまで前の試合を表示したままにする |
| 接続時のエラー応答 (`(error …)`) | monitor_client.cpp:241-253 | 4 | 済 | ステータスバーに表示してから切断する。最初のメッセージが JSON でなければ拒否とみなす |
| 接続できないときの表示 | monitor_client.cpp:302-314 | 4 | 済 | ブラウザは理由を教えないので、`server::ws_port` と `server::ws_allowed_origins` を確かめるよう表示する |
| `msg` で届く `(error …)` / `(warning …)` の表示 | — | 4 | 済 | rcssmonitor にない。ステータスバーに 5 秒表示する |
| プロトコル v1〜v5 (UDP / TCP) | monitor_client.cpp:81-93 | — | 対象外 | JSON (`-1`) のみ |

## 2. 審判操作

| 機能 | rcssmonitor | Phase | 状態 | 備考 |
|---|---|---|---|---|
| Kick Off (`(dispstart)`, Ctrl+K) | main_window.cpp:483 | 4 | 済 | メニューバーができるまではツールバーのボタン |
| Drop Ball (右クリック) | field_canvas.cpp:273 | 4 | 済 | `(dispfoul X Y 0)`。右クリックした位置 |
| Free Kick Left / Right (右クリック) | field_canvas.cpp:273 | 4 | 済 | `(dispfoul X Y ±1)` |
| Yellow / Red Card | main_window.cpp:2166-2267 | 4 | 済 | 右クリックメニューから。ダイアログで選手を選ぶ。右クリックした位置から 3 m 以内の選手をあらかじめ選んでおく (rcssmonitor は空欄)。送信前に unum が 1〜11 かを検証する |
| Change Playmode (ボール位置の補正つき) | main_window.cpp:2294-2454 | 4 | 済 | 右クリックメニューのサブメニュー (16 モード)。server_param の `coach` / `coach_w_referee` が偽なら無効にして理由を示す。back_pass で何も送られない不具合を直した。点を指定しないとき (Referee メニュー、3D で地平線より上を右クリックしたとき) は、選んだときのボールの位置から始める (rcssmonitor と同じ。前は、メニューを開いたときのボールだった)。遅延ライブ (Live Delay) の間は、画面の数秒前のボールではなく、最新のフレームのボール (サーバの今のボール) から始める (rcssmonitor は画面のボール。`docs/plan/2026-12-03-01_ball-flight-live-delay.md` D4、rcssmonitor への Issue https://github.com/rcsoccersim/rcssmonitor/issues/86) |
| 接続していないときの右クリックメニュー | field_canvas.cpp:273 | 4 | 済 | rcssmonitor は項目を有効のまま表示して何もしない。Web 版は項目を無効にして理由を示す |
| 3D 表示での右クリック | (rcssmonitor にない) | 6 | 済 | カメラからの光線が選手の体か頭に当たれば、その選手 (カードの対象) と足元の位置。当たらなければ地面との交点で、ピッチとマージンの外や地平線より上は位置なしとし、Drop Ball と Free Kick を無効にして理由を示す。そのとき Change Playmode はボールの位置から決める |
| 選手のドラッグ移動 (`dispplayer`) | (未使用) | 将来 | 対象外 | 初回の正式リリース (20.0.0) の対象外 (将来の拡張)。rcssmonitor でも UI がない |
| 選手の退場 (`dispdiscard`) | (未使用) | — | 対象外 | |

## 3. 描画

| 機能 | rcssmonitor | Phase | 状態 | 備考 |
|---|---|---|---|---|
| フィールド (ライン、ペナルティエリア、ゴール) | field_painter.cpp:108-334 | 2 | 済 | 単色の芝 (31,160,31)。円と円弧はアンチエイリアスなしで 1 画素ずつ描く |
| フラグ (Ctrl+F) | field_painter.cpp:341-575 | 2 | 済 | |
| グリッドと座標ラベル | field_painter.cpp:582-674 | 2 | 済 | 刻みの設定 UI は Phase 5 |
| keepaway 領域 | field_painter.cpp:141-151 | 2 | 済 | |
| スコアボード (Ctrl+S) | score_board_painter.cpp:78-224 | 2 | 済 | PK の o/x 表示を含む。HUD として選手の上に描く (rcssmonitor は下) |
| チームロゴ | team_graphic_painter.cpp:69-145 | 2 | 済 | 倍率の設定 UI は Phase 5 |
| 選手の外円と体の円、チーム色、キーパーの色 | player_painter.cpp:71-251 | 2 | 済 | 22 人すべてを描く (未接続は黒) |
| 状態の色 (kick、tackle、catch、collision、foul、illegal defense) | player_painter.cpp:256-298 | 2 | 済 | |
| スタミナの濃淡、effort / recovery の輪 (S で切替) | player_painter.cpp:306-355 | 2 | 済 | S は rcssmonitor と同じく、表示なし、スタミナ、スタミナ容量、両方の順に回す (config_dialog.cpp toggleShowStamina。初めはスタミナだけを切り替えていた) |
| 体の向きと首の向き | player_painter.cpp:373-406 | 2 | 済 | |
| 視野 (V) | player_painter.cpp:413-494 | 2 | 済 | 選択選手は 20 / 40 / 60 m の弧 |
| 注視点 | player_painter.cpp:501-521 | 2 | 済 | ログには注視点がない (ライブとテキスト v6 のみ)。rcssmonitor 20 と同じく、選んだ選手の注視点を、照準 (円と 4 本の目盛り)、淡いスポット (円盤 3 枚)、選手からの線、誤差が同じになる線 (選手タイプの `dist_noise_rate` と `focus_dist_noise_rate` から。10、20、40 m の 3 本を視野で切り、外ほど淡く) で描く。設定 `show_all_focus_points` (Show タブの All Focus Points。Focus Point がオンのときだけ効く、既定はオフ) で、ほかの選手の注視点も小さな照準をチームの色で描く。2D と 3D で同じ (計算は `overlay-math.ts`。3D の選手からの線は、描いた頭の中心から引く。人型では、頭の骨とともに動く、描いた頭そのものの中心)。`docs/plan/2026-12-02-00_desktop-port.md` §D、W15、U30、U31 |
| キャッチ範囲 (C) | player_painter.cpp:528-583 | 2 | 済 | 左のキーパーに右のキーパーの色を使う不具合を直した。rcssmonitor 20 と同じく、キャッチの向きの制限 (`min_catch_angle`〜`max_catch_angle`、rcssserver 17 から。既定 -90〜+90) に合わせた形で描く (2D と 3D。2 つのパラメータがない古いログは ±180 として読み、円になる。`docs/plan/2026-12-02-00_desktop-port.md` §A、W13) |
| タックル範囲と確率 (T) | player_painter.cpp:624-704 | 2 | 済 | |
| キック加速範囲 (K) | player_painter.cpp:711-877 | 2 | 済 | |
| pointto (Ctrl+A) | player_painter.cpp:884-897 | 2 | 済 | |
| 背番号、選手タイプ、スタミナのラベル、カード (N、H) | player_painter.cpp:904-1014 | 2 | 済 | |
| オフサイドライン (O) | player_painter.cpp:1021-1097 | 2 | 済 | 線が x = 0 とボールの間にしか引かれない不具合を直した |
| ボールと予測軌道 (Ctrl+B) | ball_painter.cpp:79-196 | 2 | 済 | 予測するサイクル数の設定 UI は Phase 5 |
| 選手の表示切替 (Ctrl+P) | config_dialog.cpp | 2 | 済 | |
| 計測ツール (中ボタンでドラッグ) | field_canvas.cpp:240-263, 414-499 | 2 | 済 | Shift+ドラッグも加えた |
| draw info (v1 の DRAW レコード) | draw_info_painter.cpp | — | 対象外 | バイナリ v1 にしかない |
| ボール・選手の軌跡 | (`#if 0` で無効) | 将来 | 対象外 | 初回の正式リリース (20.0.0) の対象外 (将来の拡張)。rcssmonitor でも無効 |
| アンチエイリアス | options | — | 対象外 | Canvas では常に有効 |
| 3D 表示 | (rcssmonitor にない) | 6 | 済 | View > 3D View、ツールバー、キー D。フィールド、ゴール、選手 (2D と同じ状態の色、カード、視野)、ボール (高さと影。大きさは既定で実寸 (サーバの `ball_size`、0.085 m) で、2D の `ball_size` とは別の設定 `ball_size_3d` (0〜1 m、0.01 未満は実寸) で大きくできる。rcssmonitor 20 と同じ。`docs/plan/2026-12-02-00_desktop-port.md` §B、W20)、8 つのカメラ (View > 3D Camera、キー E。寄りのカメラ 2 つは、中継風と同じ側から、ボールか選択した選手を近くで追う。距離 (既定 12 m、Z と X でも変わる) と見下ろす角度は設定 `closeup_distance_3d`、`closeup_elevation_3d`)、ピッチ全体の 9 つの視点 (自由カメラをその位置に置く。I でピッチ脇から、Ctrl+I で次の視点。View > 3D Camera とツールバーのボタンからも選べる)、フレームの間の補間。選手のカメラのスタイル (目の高さか肩越し、向きの基準、向きの動き、画角) と、選手の知覚に合わせた描き方 (すべて、視野の中だけ、サーバの視覚の規則) を、設定ダイアログの Camera タブで選ぶ (設定 `player_camera_*`)。既定は、肩越し、顔の向き (体 + 首) に滑らかに回る、横の画角 120° で一定、サーバの視覚の規則。最初の素朴なカメラも選べる。目の高さは、既定のタイプを実寸で描いた選手で 1.65 m で、選手のタイプの身長の比と人型の拡大倍率 (設定 `figure_scale_3d`。既定は 1.0) だけ高くなる。サーバの視覚の規則では、背番号の見えないキーパーをフィールドプレイヤーの色に寄せ、キャッチ範囲も同じだけ薄く描く (サーバはキーパーであることを背番号と一緒にだけ伝える)。どちらも rcssmonitor 20 と同じ (`docs/plan/2026-12-02-00_desktop-port.md` §A、W25、W19)。左右のゴールまわり (ネット、広告板、ゴール裏の空中の看板) はチームの色 (広告板と看板は設定 `boards_3d`、`banners_3d` で切り替え)。オプションで方位の帯とミニマップを重ねる (設定 `compass_3d`、`minimap_3d`)。これらは設定ダイアログの 3D タブで選ぶ。2D と同じく、地面の円の中に体と顔の向きの線を引く (顔の線は視野を描かないときだけ)。2D の重ね描き (注視点、キャッチ・タックル・キックの加速範囲、指差し、オフサイドライン、ボールの予測軌道、選手の種類、不正な守備の背番号の色) も、Show タブの切り替えに従って 3D に描く。背番号は頭の上に置くが、真上のカメラでは 2D と同じくキック可能範囲の右に置き、文字を Player のフォントと同じ画面上の大きさにする。ほかのカメラでは実寸で描き、カメラに近い選手の背番号とバーは、文字が画面上で Player のフォントの 2 倍を超えないよう、頭の上に向かって縮める。範囲の数値 (タックルの確率、最大加速) は HUD に書く。スタミナとスタミナ容量は、頭の上のバーで示す (スタミナは残りに応じて赤から緑。容量は下の、スタミナより細い 0.15 m のバー。rcssmonitor 20 と同じ)。選手を人型 (Quaternius の CC0 のマネキン、または人の体) で描くこともできる (設定 `player_model_3d` = `simple` / `mannequin` / `human`。前の版の `figure` は `mannequin` として読む。歩く、走る、キック、タックル、キャッチ、指差し、ファウルを受けて倒れるのをログから。止めても、コマ送りで戻しても同じ姿勢。真上のカメラと、向きのわからない選手は円柱。動きと大きさは「人型の動き (3D)」の行)。太陽からの影は、rcssmonitor 20 と同じ 3 択 (設定 `shadows_3d` = `off` / `simple` / `detailed`、既定は `simple`。真上のカメラでは描かない。ボールは真下の影)。`simple` は、選手ごとに太陽と反対へ伸びるぼけた楕円 (ぼかしの絵を貼った板を並べて描く)。`detailed` は、選手とゴールの形を影の地図で描く。前の版のオンとオフは、`simple` と `off` として読む (`docs/plan/2026-12-02-00_desktop-port.md` §C、W16、U25、U26)。芝は rcssmonitor 20 と同じ 3 択 (設定 `grass_3d` = `plain` / `stripes` / `realistic`、既定は `stripes`)。`realistic` は、見る向きで明暗が変わる縞、カメラの近くの葉の模様、色むら、ゴール前と PK マークとセンターのすり減り。前の版の `grass_stripes_3d` のオンとオフは、`stripes` と `plain` として読む (W21、U25、U27)。観客席は rcssmonitor 20 と同じく、両タッチライン沿いと両ゴール裏の 4 か所で、角は空ける。閉じた立体で、通路の階段と出入口があり、観客は柄を繰り返さずに描く (ファンは自分のチームのゴール側に固まり、ゴール裏はそのゴールを守るチームが多い)。最上段は座席と観客を描かず、スタンドの後ろの端の通路にする (rcssmonitor は最上段にも観客を描くが、最上段の後ろに蹴上げがないので、脚だけが描かれる。`docs/plan/2026-12-02-00_desktop-port.md` §H。rcssmonitor には https://github.com/rcsoccersim/rcssmonitor/issues/89 で知らせた)。カメラが中に入ったスタンドは描かない (W28)。rcssmonitor と違い、段、座席、観客を 2 倍の大きさにし、列を 16 から 8 に減らした (段の高さ 0.84 m、奥行き 1.7 m、座席の幅 1 m。スタンドの高さ 7.08 m)。rcssmonitor の観客は実際の人の半分ほどで、選手に比べて小さすぎるため (U28。決めたときの選手は実寸の 1.2 倍で、今は既定で実物大)。空、観客席、五角形の模様で転がるボール (設定 `sky_3d`、`stands_3d`、`ball_pattern_3d`、どれも既定はオン)。小さなボールを見失わないよう、地面の円 (既定の半径 0.7 m) と、最近のサイクルの軌跡を飛行機雲のように描く (設定 `ball_ring_3d`、`ball_ring_radius_3d`、`ball_trail_3d`、`ball_trail_cycles_3d`、既定はオン)。ボールの転がりと軌跡は、フレームの間の補間と同じ規則 (プレイモードの変化、1 サイクルに 4 m を超える移動) で切る (rcssmonitor 20 と同じ。`docs/plan/2026-12-02-00_desktop-port.md` §A、W26)。右下 (ミニマップを出すときはその上) に、直近 1 秒のフレーム数と、ブラウザが GPU のタイマー (`EXT_disjoint_timer_query_webgl2`) を出すときだけ 1 フレームの GPU の時間を書ける (設定 `fps_3d`、既定はオフ。描き続けていないときは「- fps」)。なめらかな縁 (設定 `antialias_3d`、既定はオン) は WebGL の文脈の antialias で、文脈を作るとき (そのページで初めて 3D にしたとき) にだけ読む。切り替えは次にページを開いたときから効き、3D を表示した後に切り替えたときはステータスバーで知らせる (rcssmonitor はすぐに切り替わる。4 倍のマルチサンプリングの描き先に描いて写すが、three.js でそうすると半透明の重なり方が変わるので、Web 版は文脈の antialias を使う。切り替えのたびに文脈を作り直すと、Linux で AMD の GPU を使う Chrome で GPU が止まるきっかけになったため、作り直さない。`docs/plan/2026-12-06-00_smooth-edges.md`)。どちらも rcssmonitor 20 と同じ設定 (`docs/plan/2026-12-02-00_desktop-port.md` §B、W22、W23、U22) |
| 人型の動き (3D) | view3d/figures_3d.cpp (`Figures3D`)、humanoid.cpp、gait_table.cpp、figure_looks.cpp、figure_uniform.cpp | 20.0.0 | 済 | 人型 (設定 `player_model_3d` の Mannequin と Human) の動きと人の体を、rcssmonitor 20 の作りに移した (`docs/plan/2026-12-05-00_figure-motion.md`、W29)。Phase 1 (済): 姿勢は、描くたびにログのフレームと補間の割合だけから作る (three.js の AnimationMixer は使わない)。クリップは、骨を役割 (VRM の名前) で扱う層を通して読む。歩き、ジョグ、全力疾走は、クリップから求めた左足の接地をそろえた同じ位相で、クリップから求めた速さ (足が滑らない速さ。歩き 0.96、ジョグ 5.67、全力疾走 8.61 m/s) の間で混ぜ、選手ごとの歩いた周期の表 (速さに合う歩幅で数え、体の向きから 90° を超える向きへの移動は戻す) で進める。横へ進むときは腰を進む向きへひねり (40° × sin 2δ)、胸は体の向きのまま (この 2 つは、Phase 3 で向きごとのクリップに替えた。前向きのクリップだけのモーションでは今もこう動く)。加速度の向きへ足元を中心に傾ける (10° × tanh(加速度 / 15 m/s²))。人型の身長は、人の身長 1.85 m × 選手タイプの身長の比 × 拡大倍率 (設定 `figure_scale_3d`、Players & Ball タブの Players の Figure Scale、0.8〜1.5、既定 1.0 = 実物大。前の版は 1.2 倍で固定)。円柱も、胴の高さに身長の比を掛ける。選手視点で背番号が確かでない選手は、背番号の不透明度だけ既定の身長に近づける。当たり判定の円柱は選手の大きさの 1.2 倍 × 身長 / 1.85 m の太さ、背番号は頭の上端から 0.53 m 上。どれも rcssmonitor 20 と同じ。rcssmonitor のコードを組んだ道具で照らし合わせ、クリップの解析、役割の姿勢、姿勢の組み立て (1,536 通り) が 10⁻⁵ の桁まで同じこと、全長の試合ログ 2 本の歩いた周期の表の差が 1 試合で 0.002 周期未満 (単精度と倍精度の差) であることを確かめた。素材の出典を、Model の下の行 (全文はツールチップ) と Help > About (Web 版だけ) に出す。Phase 2 (済): 動作は、rcssmonitor 20 と同じく、描くフレームのまわり (2 フレーム先から 16 フレーム前) の状態のビットから読む。動作の瞬間は、ビットの最初のフレームの 1 つ前 (rcssserver は、コマンドを実行してからボールを動かすため。前の版はビットのフレームで、1 サイクル遅れていた)。続けたキックはボールが最も速くなった 1 つにまとめ、キックの後のボールの速さと向きで、触る (1 m/サイクル未満)、パス、シュート (2 m/サイクル以上で、45 m 以内の相手のゴールのポストの 2 m 外まで) に分け、振りの大きさを変える (パスは足の内側を向ける)。キックの瞬間の前後 (0.4 サイクル前から 0.3 サイクル後) は、蹴る足のつま先を 2 つの骨の IK でボールの後ろに寄せる。タックルは腰を落として右脚を前に滑り、ファウルを受けた選手は、タックルが滑り込んだ後 (瞬間の 1 サイクル後) から座り込んで手を後ろにつく。首の角度は、胸 20%、首 40%、頭 40% に分けて回す。キーパーのキャッチは、ボールの高さ (0.3〜1.5 m) で、低い姿勢 (深くかがんで手を地面の近くへ) と高い姿勢 (両手を上げる) を混ぜ、体をボールへ 50° まで回し、横に 0.5 m より離れたボールへは足元を中心に傾く (2 m で 35°)。今のログにはボールの高さがないので、宙を飛ぶボール (`ball_flight_3d`) を使わなければ、いつも低い姿勢になる (前の版は、いつも両手を上げていた)。指差しは、指す側の腕で、60° より横や後ろは胸も回し (首で戻して頭の向きは保つ)、近くは下へ向ける (前の版はいつも右腕)。照らし合わせの道具で、全長の試合ログ 2 本の動作の読み取り (動作のある 3,238 件と 4,808 件) と、579 通りの動作の姿勢が rcssmonitor のコードと同じこと (回転の差は 6×10⁻⁵ rad 未満) を確かめた。Phase 3 (済): 後ろと横へ歩き、ジョグする。同梱の BVH (100STYLE の Neutral から 1 周期ずつ切り出した後ろ歩き、後ろジョグ、右歩き、左ジョグ。rcssmonitor と同じファイル) を、人型を読み込むときに読み、撮った部屋から落ち着け (原点の上の地面に立たせ、+z を向かせる)、人型の役割の層を通してマネキンの骨格へ 30 fps で焼き直す。左歩きと右ジョグは反対側を鏡に映す。後ろは、後ろのジョグより速いところで、前向きのジョグと全力疾走を逆に流したものを使う。進む向きの両側の 2 つの向きのクリップを、地面の足が進む向きへ動く重み (w_b = s_a sin θ / (s_a sin θ + s_b cos θ)) で混ぜ、そのときの歩幅で歩いた周期を進める (どの向きでも周期は進み、戻さない)。前と後ろから 30° までは、腰をそちらへひねって前 (後ろ) のクリップのまま走り、その先は真横までにひねりを 0 へ、クリップの向きを横へ移す。止まって向きを変えるときは、脚の向きを体の向きの直前 3 サイクルの平均とし、止まっている分だけ腰を脚の向きへ 45° まで戻し (背骨と胸で半分ずつ戻し、胸は体の向き)、脚の回る速さ (180°/s で全部) で、歩きのクリップを半分の重みで足踏みとして混ぜる (脚が 90° 回るごとに 1 歩、1 サイクルに 0.75 歩まで。同梱に向き変えのクリップはない)。照らし合わせの道具で、向きごとのクリップの解析、焼き直したクリップの姿勢、向きの混ぜ方、姿勢の組み立て (向きと向き変えの 1,440 通り) が rcssmonitor のコードと同じこと (回転の差は 5×10⁻⁵ rad 未満) と、全長の試合ログ 2 本の歩いた周期の表 (脚の遅れ、回る速さ、足踏みの歩数を含む) の差が 1 試合で 0.01 周期未満 (単精度と倍精度の差。横の歩幅が小さいぶん、前向きだけのときより大きい) であることを確かめた。出典に 100STYLE (Ian Mason、CC BY 4.0) を足した。Phase 4 (済): スライディングと起き上がりを、同梱の UAL2 Standard のクリップ (rcssmonitor の `Actions.glb` を glTF-Transform の `meshopt` で圧縮したもの) で動かす。タックルは、スライディングのクリップ (`Slide_Start`) を自分の速さで、腰が腰の高さの 40% まで下りた時刻 (0.2 秒) をログの瞬間に合わせて流す。タックルの後はスライディングからの起き上がり (`Slide_Exit`)、ファウルを受けた後は、手続きの姿勢で座り込んでから地面からの起き上がり (`LayToIdle`) へ、1 サイクルかけて移る。起き上がりは、動作の終わり (タックルはビットの最後 + 2.5、ファウルはビットの最後 + 2.8 サイクル) に終わるよう、地面に下りた後で、自分の速さでできるだけ遅く始め、時間が足りなければ 2 倍まで速め、それでも足りなければクリップの初めを除く。同梱のクリップは腰の移動が小さく (腰の高さの 0.11〜0.17)、どれもその場に留めずに載せる (0.3 を超えるクリップは始めに留める)。どれも rcssmonitor 20 と同じ。照らし合わせの道具で、動作のクリップの読み取りと起き上がりの時間割が rcssmonitor のコードと同じこと、タックルとファウルの姿勢 (372 通り) の差が 7.2×10⁻⁵ rad 未満 (圧縮による) であることを確かめた。出典に UAL2 Standard (Quaternius、CC0 1.0) を足した。落ちる、キック、キャッチ、横っ飛び、向き変えのクリップの道筋は、同梱にないので移していない (人型パック W9 で使うもの)。Phase 5 (済): 人の体 (Human。Quaternius の Universal Base Characters の男女の体と髪型。rcssmonitor のファイルを glTF-Transform の `meshopt` で圧縮したもの)。動きはマネキンのクリップを、役割の層を通して体に載せる (役割のない指は、マネキンの骨が静止から回った分だけ、体の静止から回す)。首、動作の姿勢、キックの足の IK は、描く体の上で作る。体の歩幅は、マネキンのクリップを体に載せて測った速さの、マネキンでの速さとの比の平均 (男性 1.039、女性 1.041) で、足が滑らない。選手ごとの見た目は、チーム名、サイド、背番号の FNV-1a (64 ビット) を種にした splitmix64 で決め、どの試合でも同じ: 体 (設定 `figure_bodies_3d` = `mixed` / `male` / `female`、Players & Ball タブの Players の Bodies、Human のときだけ選べる。既定の `mixed` は半々)、髪型 (男性は 2 つから 1 つで 3 割にひげ、女性は 3 つから 1 つ)、肌の色 (6 色の隣り合う 2 色の間)、髪の色 (6 色)。選手視点で背番号が確かでない選手は、背番号の不透明度で肌と髪の色を標準へ寄せ、1 未満なら体と髪型を標準にする。ユニフォームは材質のシェーダで塗る (three.js の標準の材質に式を差し込む)。骨の重みで腕、脚、胴に分け (画素ごとに補間して 0.5 が境)、静止の骨格から決めた面で、袖 (上腕の 0.4)、短パンの裾 (ももの 0.5)、靴下 (膝から 0.12)、靴 (足首から膝へ 0.08)、腰 (腰と背骨の中間) を切る。襟は、首の肌の断面から決めた円錐の中の、首の付け根より上を肌にし、あごより上はすべて肌。シャツと靴下はチームの色 (状態とスタミナの色を含む)、短パンはその 0.4 倍、靴は黒に近い灰色、肌は選手の色。髪型の下の頭皮 (読み込むときに、髪から 1.2 cm 以内で、髪が外側にある肌の頂点に印を付ける) を髪の色で塗る。どれも rcssmonitor 20 と同じ。照らし合わせの道具で、選手の見た目 (660 通り) が rcssmonitor のコードと同じこと、ユニフォームの面、頂点の部位、塗り分け、頭皮の印が rcssmonitor のファイルでは同じこと (圧縮した体では、男性の 7,281 頂点のうち塗り分けが 2 頂点、頭皮の印が 3 頂点だけ違い、女性は同じ) を確かめた。rcssmonitor と違い、髪型とひげの出し分けは、メッシュの表示の切り替えで行う (rcssmonitor は頂点シェーダで消す。見た目は同じ)。出典に Universal Base Characters (Quaternius、CC0 1.0) を足した (Human を選んだときは、Model の下の行にマネキンのモーションの出典も出す) |
| 宙を飛ぶボール (3D) | view3d/ball_flight_3d.cpp (`BallFlight`) | 20.0.0 | 済 | ログの再生と遅延ライブの 3D で、ボールを仮想的に宙に飛ばし、バウンドさせる (今のサーバには高さがない)。設定 `ball_flight_3d` (Players & Ball タブの Ball の Flight、既定はオフ)。ログを、キック、タックル、キャッチ、ぶつかり、置き直し、ほぼ止まる所で区間に切る。キックの区間は、ログが理由を示すとき (長いボール、コーナーキックとゴールキック、クロス、シュート、パスの線の上の相手を越える) に浮かせ、理由のない速いキックは少し浮かせる。次に触る選手の届く高さ、クロスバーの下、越える相手の上を守る上向きの初速のうち、最高点が好みに最も近いものを選ぶ。キックの時刻と選手で見た目を変えるが、乱数は使わないので、止めても戻しても同じ高さになる。ボール、影 (高いほど薄い)、軌跡 (補間の位置では弧の上) に高さを使い、カメラ、重ね描き、転がりの回転は地面の位置のまま。サーバの高さ (`ball.z`) のあるログでは使わない。rcssmonitor 20 と同じ計算で、位置と高さを 32 ビットの float で持つ。手元の 8 本のログ (サンプルと全長の試合) で、rcssmonitor のコードと区間、上向きの初速、各フレームの高さがビットまで同じことを確かめた。キャッチしたときのボールの高さは返すが、キーパーの高低のキャッチの姿勢は人型の動きの改善 (W29) で入れる。ライブでは、遅らせないと飛ばさない (次に触る時刻がまだわからない)。遅延ライブ (Live Delay) では、描く時刻が区間に入ったとき、終わり (次に触った、またはほぼ止まった) がわかっている区間だけを飛ばす。わからないまま入った区間は、終わりが届いても、ライブを終えて見直しても地面のまま (同じ試合の間)。どれも rcssmonitor 20 と同じで、手元の 10 本のログで、遅延ライブ (遅れ 1〜3 秒) でも rcssmonitor のコードとビットまで同じことを確かめた。ログの再生で宙にあるフレームのうち、遅延ライブでも宙に描けた割合は、1 秒で 55〜82 %、2 秒で 76〜99 %、3 秒で 88〜100 % (7 本の全長の試合のうち 6 本は 98.6 % 以上)。ライブでフレームが届くたびの作り直しは、触れた所、置き直し、ぶつかりを、増えたフレームの近くだけ見直す (結果は全部を見直したときと同じ)。8,400 フレームの試合の終盤でも 1 回平均 0.3 ms (rcssmonitor は全部を見直し、C++ で試合の終盤に平均 0.27〜0.61 ms で、フレームの数に比例して延びる。rcssmonitor への Issue https://github.com/rcsoccersim/rcssmonitor/issues/88 。Web 版で全部を見直すと 4〜9 ms かかった)。`docs/plan/2026-12-03-01_ball-flight-live-delay.md` 4.1、4.3、W7、D5、D9 |

## 4. 表示の操作

| 機能 | rcssmonitor | Phase | 状態 | 備考 |
|---|---|---|---|---|
| 拡大と縮小 (Z、X / Ctrl+Z、×1.5 刻み、1〜400 px/m) | options.cpp:1557-1594 | 2 | 済 | 3D では、rcssmonitor 20 と同じく 3D のカメラを寄せる・離す。自由カメラは見ている点に向かって、寄りのカメラは自分の距離 (設定 `closeup_distance_3d`) を、中継、ゴール裏、真上のカメラは 0.04〜4 倍の倍率を変える (真上は寄るとボールのまわりを映す)。倍率はカメラを変えると 1 に戻る。マウスの中ボタンのドラッグでも寄せる・離す (自由カメラになる)。`docs/plan/2026-12-02-00_desktop-port.md` §D、W14、U29 |
| 全体表示 (I) | options.cpp:1601-1698 | 2 | 済 | |
| ダブルクリックで中心を移動 | field_canvas.cpp:134 | 2 | 済 | |
| 左ドラッグで移動 | field_canvas.cpp:214-233 | 2 | 済 | |
| フォーカス (B: ボール、P: 選択選手、固定) | field_canvas.cpp:357-381 | 2 | 済 | |
| 選手選択 (1〜0、-、Ctrl+数字) | config_dialog.cpp:2540 | 2 | 済 | Ctrl+数字はブラウザのタブ切替より優先する (§8) |
| 自動選択 (A、L、R) と解除 (U) | field_canvas.cpp:317-354 | 2 | 済 | |
| マウス位置の座標表示 (ステータスバー) | main_window.cpp:2533 | 2 | 済 | |
| キャンバスの大きさの指定 | config_dialog.cpp:1570 | 5 | 済 | 設定ダイアログの Canvas Size。ウインドウではなくフィールドの大きさを固定する。Fit window で元に戻す |

## 5. ログプレイヤー

| 機能 | rcssmonitor | Phase | 状態 | 備考 |
|---|---|---|---|---|
| ログを開く (Ctrl+O) | main_window.cpp:1743-1785 | 3 | 済 | ボタンと Ctrl+O のほか、ドラッグ＆ドロップでも開ける。開くと全体表示に戻り、先頭で止まる。読めないときは、rcssmonitor と同じく題名「Error」のダイアログ (OK だけ) で知らせる (総合の計画 `2026-12-02-00_desktop-port.md` §G)。rcssmonitor の文 (`Failed to read [ファイル]`、`Empty log file [ファイル]`) と違い、ログの名前と理由を書く。ステータスバーにも同じ文を残す (rcssmonitor は「Ready」に戻す) |
| URL を指定してログを開く | main_window.cpp:340-347 (rcssmonitor 20) | 20.0.0 | 済 | File > Open Game Log from URL、または URL パラメータ `log`。サーバが他のサイトからの読み込みを許していること (CORS) が要る。https のページからは、localhost 以外の http:// の URL を読めない。読めなければ、ステータスバーに URL を新しいタブで開くリンクを出す (保存したファイルを開いてもらう)。URL が正しくないときと、URL から読めないときは、rcssmonitor と同じく題名「Open Game Log from URL」のダイアログでも知らせる。ダイアログには URL と、読めないときは同じリンクも置く (§G)。ダウンロードの進捗を出し、別のログを開くか接続すると、ダウンロードをやめる。GitHub のファイルのページ (`github.com/…/blob/…`) と raw のリンクは `raw.githubusercontent.com` から読み、Git LFS のファイルは `media.githubusercontent.com` から読む (公開リポジトリのみ)。rcssmonitor 20 にある Ctrl+Shift+O、最近の URL の一覧、URL のドロップ、コピーの保存 (Save a Copy of Game Log)、ダウンロードしたログのキャッシュは入れていない (計画書 `2026-12-03-00_log-browser.md` D5、`docs/todo.md` §4.2) |
| ログの一覧 (File > Browse Game Logs、Ctrl+Shift+B) | log_browser_dialog.cpp、github_log_source.cpp、archive_log_source.cpp、log_file_name.cpp、log_filter.cpp、options.cpp (log_sources)、main_window.cpp:349-355 (rcssmonitor 20) | 20.0.0 | 済 | 計画書 `2026-12-03-00_log-browser.md` の Phase 1 で GitHub の公開リポジトリを、Phase 2 で Web サーバのディレクトリと出どころの足し引きを、Phase 3 で絞り込みを入れた。絞り込みは rcssmonitor と同じく、チーム (Team。どちらの側か、左、右)、相手 (vs)、結果 (Win、Draw、Loss。PK 戦の勝者は勝ち)、日付の範囲 (チェックで有効にする From、To。チェックしていない欄には一覧のログの最初と最後の日を出す) で、Clear で解く。名前は大文字と小文字を区別せずに部分一致で比べる。合うログのあるディレクトリは開き、まだ読んでいないディレクトリは隠さない。絞り込みは保存しない。既定の出どころは `rcsoccersim/RoboCup2026` と archive.robocup.info の 2D のログ (rcssmonitor と同じ)。Add... で、GitHub のリポジトリか、Web サーバのディレクトリの URL を足す (消した既定の出どころを候補に出す)。Remove でどれでも消せる。出どころの一覧は localStorage (`rcssmonitor-web.logSources`) に置く (rcssmonitor は設定の `[GameLog] log_sources`)。Web サーバは、h5ai の JSON の API (POST) か、リンクのページ (Apache、nginx など。GET) で読み、ディレクトリを開いたときに読む。一覧はディレクトリごとに 1 日はそれを使う。Web サーバは、他のサイトからの読み込みを許していること (CORS) が要る。https のページ (GitHub Pages 版) からは http:// のディレクトリを読めない (足すときに知らせる)。モードレスのダイアログで、ログを開いても閉じない。ディレクトリの木に、日時、チーム、得点 (PK 戦の得点も)、大きさ (1024 を単位に) を出し、列の見出しで並べ替える (ディレクトリが先)。ダブルクリック、Enter、Open で、URL から開くのと同じ経路で開く。一覧は Git Trees API で読み、1 時間はそれを使う (Reload で読み直す)。GitHub の上限 (アカウントなしで 1 時間に 60 回) に達したら解除の時刻を出し、前に読んだ一覧があれば古くても出す。rcssmonitor と違うところ: 一覧はファイルでなく localStorage に置く (全体で 1 MB まで。超えたら古いものから消す)。`User-Agent` はブラウザのものになり、`X-GitHub-Api-Version` は送らない (他のサイトへの要求で前もって問い合わせが要るヘッダのため)。CORS の拒否とつながらないことは、ブラウザが見分けさせないので同じ知らせになる。そのため、h5ai の POST が読めなかったときも、リンクのページを GET で読んでみる (rcssmonitor は、つながらないサーバには GET しない)。木はキー (↑ ↓ ← → Home End Enter) で操作する (rcssmonitor の Qt の木と同じ範囲。ディレクトリは Enter でも開閉する)。ファイル名の日時は各部分の範囲を確かめる (JavaScript の `Date` は 13 月などを繰り上げて受け入れるため)。出どころを足すダイアログは、足せない理由 (出どころでない、一覧にある) を入力欄の下に出し、その間は閉じない (rcssmonitor はメッセージボックス)。メニューの説明に Web サーバも書いた (rcssmonitor は GitHub だけ) |
| JSON rcg、テキスト rcg v4〜v6、gzip | rcss/rcg/parser.cpp:56-131 | 1 | 済 | Worker で解析する。不正な行は飛ばして警告にする。テキスト rcg の `stime` は推定する |
| バイナリ rcg v1〜v3 | rcss/rcg/parser_v1〜v3 | 将来 | 対象外 | 開くと、読める形式 (JSON とテキストの v4〜v6) と、rcssmonitor なら開けることを、エラーのダイアログとステータスバーで知らせる (§G、U38)。形式の見分け方は rcssmonitor と同じで、ログでないファイルも「binary v1」になる |
| 読み込みの進捗表示 | rcg_handler.cpp:59-123 | 1 | 済 | ステータスバーに展開と解析の進捗を出す |
| 再生と停止 (Space) | main_window.cpp:327-473 | 3 | 済 | 再生を始め直すと既定の速さ (100 ms) に戻る (rcssmonitor と同じ) |
| 1 フレーム送りと戻し (←、→、ホイール) | main_window.cpp:1315 | 3 | 済 | タッチパッドのホイールは 50 ピクセルごとに 1 フレーム進める。3D の上でも、rcssmonitor 20 と同じくホイールでフレームを進め戻す (前は 3D のカメラを寄せていた。§D、W14) |
| 速度の変更 (Ctrl+↑ / ↓、5〜5000 ms) | log_player.cpp:229-353 | 3 | 済 | 再生中だけ効く。今の間隔をツールバーに出す。表示より短い間隔は 1 回の描画で複数フレーム進める |
| 前後の得点へ移動 (G、Ctrl+G) | log_player.cpp:245-291 | 3 | 済 | 50 フレーム手前に移動する。rcssmonitor と同じフレームに着くよう、`scoreChanges` の 1 つ前から数える |
| 先頭と末尾 (Home、End) | main_window.cpp | 3 | 済 | |
| フレーム位置のスライダー | log_player_slider.cpp:76-145 | 3 | 済 | |
| ループ再生 | disp_holder.cpp:490-551 | 3 | 済 | ツールバーのボタンで切り替える (rcssmonitor はコマンドラインのオプションだけ) |
| サイクルを指定して移動 | (`goToCycle` は UI なし) | 3 | 済 | ツールバーの入力欄。そのサイクルがなければ次のサイクルへ移る |
| 自動終了 (auto quit) | log_player.cpp:134-146 | — | 対象外 | ブラウザでは終了できない |

## 6. 設定とダイアログ

| 機能 | rcssmonitor | Phase | 状態 | 備考 |
|---|---|---|---|---|
| 設定ダイアログ (Show、Canvas、Color、Font の 4 タブ) | config_dialog.cpp:246-342 | 5 | 済 | View > Preference (Ctrl+V)。開いたまま操作でき、変更はすぐに反映する。キーで表示を切り替えると、ダイアログの表示も追従する。Anti Aliasing と Draw Info は対象外 (§3)。3D 表示のタブ (Phase 6 で加えた) は、rcssmonitor 20 と同じ 3 つ (3D: Guides、Rendering、Stadium。Players & Ball: Players、Ball。Camera: Close-up Camera、Player Camera、Player Sight) にし、Default はタブごとにそのタブの項目だけを戻す。Web 版にまだない項目 (Flight、Bodies、Figure Scale) は置かない。影と芝は、rcssmonitor と同じ 3 択の選択肢にした (§C)。3D のタブの項目、選択肢、グループは説明をツールチップに持ち (選択肢の下の要約の行と説明の段落はやめた)、ツールチップのある文字 (ラベル、チェックボックス、ラジオボタン、グループの見出し) に点線を引く (rcssmonitor の tooltip_marker.cpp と同じ)。グループのツールチップは見出しに付ける (rcssmonitor はグループの枠全体)。Players & Ball の Size の 0 (実寸) は、数のまま 0 と見せる (rcssmonitor は Real と書く)。Canvas タブの Ball のツールチップに、3D には別の設定があることを書いた。rcssmonitor にない Descriptions を加えた: オンで、ツールチップの説明を各項目の下に出す。マウスのない端末 (CSS の `hover: none`) では最初からオンで、保存しない。いずれも `docs/plan/2026-12-02-00_desktop-port.md` §B (W17、W18、U23、U24) |
| 色 35 項目 | options.cpp:98-132 | 5 | 済 | 設定ファイルの 35 色すべてを Color タブに並べる (rcssmonitor のダイアログは 30 色)。ブラウザの色選択を使う。Default で既定の色、Cancel でダイアログを開いた時点の色に戻す |
| フォント (スコアボード、選手、計測) | options.cpp:326-328 | 5 | 済 | Font タブで、ファミリ、大きさ (ポイント)、太字を指定する。ブラウザにフォント選択のダイアログはないので、ファミリは名前で入力する (候補の一覧つき) |
| 選手選択の "Fix" | config_dialog.cpp:2441 | 5 | 済 | 今選ばれている選手 (自動で選ばれた選手を含む) を固定する。rcssmonitor では Auto right になる不具合があった |
| 選手タイプ一覧 (Ctrl+H、16 列、並べ替え) | player_type_dialog.cpp:160-375 | 5 | 済 | 列の見出しのクリックで昇順・降順に並べ替える。数値が 2 つある列 (Speed Real/Max など) は最初の数値で並べ替える (rcssmonitor ではこれらの列は並べ替わらない)。ホイールで透明度を変える機能は対象外 |
| ショートカット一覧 | main_window.cpp:1655 | 5 | 済 | Help > Shortcut Keys。キーの一覧と、マウスの操作 |
| About | main_window.cpp:1621 | 5 | 済 | Help > About。版とビルドのコミット、公式ページとソースコードへのリンク |
| メニューバー (File、Monitor、Referee、View、Help) | main_window.cpp:632-787 | 5 | 済 | 項目は rcssmonitor と同じ (Quit、Window Style、About Qt を除く)。マウスと矢印キーで操作できる。Referee の Change Playmode は、右クリックメニューと違い、今のボールの位置から補正する (rcssmonitor と同じ) |
| メニューバー、ツールバー、ステータスバーの表示切替 | main_window.cpp:529-552 | 5 | 済 | View メニュー、Ctrl+M (メニューバー)。設定として保存する。ツールバーには、ログプレイヤーのボタンに加えて接続、切断、キックオフのボタンもある |
| ツールバーのアイコン | icons/svg/、icons/palette.txt | 20.0.0 | 済 | rcssmonitor の SVG (うち 10 個は soccerwindow2 のもの。どちらも GPL-3.0-or-later) を使う。暗い配色では、`palette.txt` の対応で色を置き換える。rcssmonitor にない 3D と Viewpoints のボタンのアイコンは、同じ描き方 (16×16 の格子、`palette.txt` の色) で描いた。Live Delay のアイコンは、遅延ライブ (W8) のボタンで使う。`docs/plan/2026-12-02-00_desktop-port.md` §E、W1、U32 |
| UI の配色 (View > UI Color Scheme) | main_window.cpp:849-870, 1045-1048 | 20.0.0 | 済 | System (既定)、Light、Dark。メニュー、ツールバー、ダイアログ、ステータスバーの色と、入力欄やスクロールバーなどのブラウザの部品の配色を変える。フィールド (2D と 3D) の色は変えない。メニューで選んだらすぐ保存する。設定 `ui_color_scheme` は URL パラメータでも指定できる (保存しない)。§E、W3 |
| アプリのアイコン (ページのアイコン、favicon) | icons/app/ | 20.0.0 | 済 | rcssmonitor のアプリのアイコンと同じモニタの枠に、ピッチを描いた絵 (RoboCup のロゴは使わない)。SVG を data URI でページに埋め込むので、単一 HTML も 1 つのファイルのまま。§E、W1、U33 |
| 全画面 (F11、Alt+Enter) | main_window.cpp:561-574 | 5 | 済 | Fullscreen API を使う。ブラウザの決まりで、Escape でも戻る |
| 設定の保存 (`~/.rcssmonitor.conf`) | options.cpp:333-855 | 5 | 済 | localStorage に保存する。項目名は rcssmonitor と同じ。保存できない環境では既定値で動く。ウインドウの位置と大きさは対象外 |
| コマンドラインオプション | options.cpp:862-1158 | 4〜5 | 済 | URL パラメータで代替する。名前は rcssmonitor と同じで、`-` 区切りでも書ける (`?show-view-area=on`)。表示の項目、色、フォント、`timer_interval`、`auto_loop_mode`、バーの表示、UI の配色 (`ui_color_scheme`)、遅延ライブ (`live_delay` は rcssmonitor の `--live-delay` と同じく秒数を受け、0 はオフ。`live_delay_seconds` も使える)、接続 (`connect`、`server_host`、`server_port`、`server_ws_path`、`auto_reconnect_mode`、`auto_reconnect_wait`。`host`、`port`、`path` とも書ける)。URL で指定した値は保存しない (その後に変えた項目は保存する)。対象外: `--server-transport` と `--client-version` (WebSocket と JSON のみ)、`--geometry`、`--maximize`、`--full-screen` (ブラウザのウインドウは操作できない。全画面はユーザの操作が必要)、`--auto-quit-*`、`--anti-aliasing`、`--show-draw-info`。ログファイルの指定は、ファイルの代わりに URL を `log` で渡す (`connect` より優先する。rcssmonitor と同じ) |
| Window Style、About Qt | main_window.cpp:577-590, 767-783 | — | 対象外 | Qt 固有 |
| 終了 (Ctrl+Q) | main_window.cpp:275 | — | 対象外 | |

## 7. rcssmonitor の不具合 (移植で直すもの)

| 不具合 | 場所 | 状態 |
|---|---|---|
| 65,535 フレームを超えるとライブ表示が止まる | disp_holder.cpp:65, 249 | 済 |
| JSON の `vq` が bool として扱われる | rcss/rcg/parser_simdjson.cpp:478 | 済 |
| JSON の未知のキーで解析全体が中断する | rcss/rcg/parser_simdjson.cpp:85-164 | 済 |
| JSON の選手を配列の順に格納している | rcss/rcg/parser_simdjson.cpp:447-525 | 済 |
| `foul_push_r` が PM_Null になる | rcss/rcg/util.cpp:854-855 | 済 |
| テキスト rcg のチームグラフィックで 16 文字以上の文字列が壊れる | rcss/rcg/parser_v4.cpp:625-709 | 済 |
| パラメータの既定値が古い (`player_speed_max` 1.2、`stamina_max` 4000 など約 40 項目)。`effort_inc` が対応表にない | rcss/rcg/types.cpp:547-760 | 済 |
| テキスト rcg に `(名前` で始まらない行が 1 行でもあると、ログ全体の読み込みが止まる | rcss/rcg/parser_v4.cpp:95-102, 123-128 | 済 |
| オフサイドラインが x = 0 とボールの間にしか引かれない (選手の side を列挙値と比べている) | player_painter.cpp:1034, 1061 | 済 |
| 左のキーパーのキャッチ範囲に右のキーパーの色を使う (同じ比較の誤り) | player_painter.cpp:545, 563 | 済 |
| Change Playmode の back_pass で何も送られない | main_window.cpp:2394-2429 | 済 |
| 設定ダイアログの "Fix" が Auto-right になる | config_dialog.cpp:2441 | 済 |
| Illegal Defense の色の初期値が Pointto の色 | config_dialog.cpp:1258-1260 | 済 |
| 選手タイプ一覧で、数値が 2 つある列が並べ替わらない (セルの文字列を 1 つの数値として読む) | player_type_dialog.cpp:69-75 | 済 |

## 8. キー割り当ての互換表

rcssmonitor のショートカットは、Web 版でも同じキーで使える。ブラウザが予約していてページから横取りできないキー (Chrome と Firefox の Ctrl+N、Ctrl+T、Ctrl+W、Ctrl+Tab、Ctrl+Shift+N / T / W など) は rcssmonitor では使われていないので、代わりのキーは要らない。

- ブラウザの機能と重なるキーは、Web 版がページの中で横取りする (`preventDefault`)。下の表の「ブラウザの機能」は、そのためにページの上では使えなくなる。
- 文字の入力欄にフォーカスがあるときは、どのキーも横取りしない。ダイアログやメニューの中では、キーはそれらの操作に使われる。
- macOS では、rcssmonitor と同じく Control キー (⌃) を使う。Command キーでも動くが、⌘H、⌘M、⌘Q、⌘W などは OS やブラウザが先に使う。

| キー | rcssmonitor の機能 | Web 版 | ブラウザの機能 (重なるもの) |
|---|---|---|---|
| Ctrl+O | ログを開く | 同じ | ファイルを開く |
| Ctrl+Shift+O | URL からログを開く (rcssmonitor 20) | 対象外 (メニューから開く。計画書 `2026-12-03-00_log-browser.md` D5) | Chrome のブックマーク マネージャ、Firefox のブックマークの管理 |
| Ctrl+Shift+B | ログの一覧 (rcssmonitor 20) | 同じ | ブックマークバーの表示切替 |
| Ctrl+Q | 終了 | 対象外 (何もしない) | Firefox の終了 (Linux / Windows) |
| Ctrl+C | 接続 | 同じ。文字を選択している間はコピーに譲る | コピー |
| Ctrl+L | ライブモード | 同じ | アドレスバー |
| Ctrl+K | キックオフ | 同じ | 検索 |
| Ctrl+M | メニューバーの表示切替 | 同じ | Firefox のタブのミュート |
| Ctrl+H | 選手タイプ一覧 | 同じ | 履歴 |
| Ctrl+V | 設定ダイアログ | 同じ | 貼り付け |
| F11、Alt+Enter | 全画面 | 同じ (Fullscreen API)。Escape でも戻る | ブラウザの全画面 |
| Ctrl+G | 前の得点へ | 同じ | 次を検索 |
| Ctrl+↑ / ↓ | 速く / 遅く | 同じ | — |
| Ctrl+Z | 縮小 | 同じ (3D ではカメラを離す。rcssmonitor 20 と同じ) | 元に戻す |
| Ctrl+A | pointto の表示 | 同じ | すべて選択 |
| Ctrl+S | スコアボードの表示 | 同じ | ページの保存 |
| Ctrl+B | ボールの表示 | 同じ | ブックマーク |
| Ctrl+P | 選手の表示 | 同じ | 印刷 |
| Ctrl+F | フラグの表示 | 同じ | ページ内検索 |
| Ctrl+I | (rcssmonitor にない) | 3D でピッチ全体の次の視点。2D では 3D 用だと知らせる | Firefox のページ情報 |
| Ctrl+1〜9、Ctrl+0、Ctrl+- | 右チームの選手の選択 | 同じ | タブの切替、ズームのリセット、縮小 |
| Space、←、→、Home、End、G、文字、数字、- | 再生の操作、表示の切替、左チームの選手の選択 | 同じ | ページのスクロール (フィールドはスクロールしないので影響しない) |

確かめた範囲: 単体テストで、ショートカット一覧 (Help > Shortcut Keys) と実際のキー処理が一致することを確かめた。E2E テストで、主なキーがページに届いて働くことを Chromium と Firefox で確かめた。ただし、自動テストのキー入力はブラウザ自身のショートカット処理を通らないので、上の表の横取りが実際のブラウザで効くかは、手で確かめる必要がある。


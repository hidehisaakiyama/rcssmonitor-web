# TODO

計画書で見送った作業、後回しにした確認、将来の拡張、対象外としたものをまとめる。計画書で何かを見送ったり対象外にしたりしたときは、ここに書く。

- 各項目には、元になった計画書の節を括弧で添える。「開発計画」は [`docs/plan/2026-11-07-00_development.md`](plan/2026-11-07-00_development.md) を指す。
- 片付けた項目は消さずに `[x]` にし、片付けた日付と、計画書の節かコミットを書き添える。

## 1. 次のリリースで行うこと

- [x] 再生中に再生ボタンが効かない不具合の直し (`a5d1605`、develop にある) を出し、リリースノートに書く。20.0.0-beta.4 はタグを付けた後だったので、次の版に回した (開発計画 §9「再生中に再生ボタンが効かない」)。→ 2026-12-02 に、20.0.0-beta.5 のリリースノート (`docs/release-notes/v20.0.0-beta.5.md`) に書いた (計画書 `docs/plan/2026-12-02-00_desktop-port.md` 5.3.1)。
- [x] Release ワークフロー (`.github/workflows/release.yml`) の E2E テストも、CI と同じく Playwright のコンテナで動かすかを、次のリリースの準備のときに決める。今は runner にブラウザとパッケージを入れるので、Ubuntu のミラーが遅いと 20〜30 分かかり得る。Release ワークフローは、公開せずには確かめられないので、計画 RMW-04 では変えなかった (計画書 [`2026-12-04-00_ci-speedup.md`](plan/2026-12-04-00_ci-speedup.md) S11、D6)。→ 2026-12-05 に、20.0.0-beta.7 では変えないと決めた (計画書 [`2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) U42、5.3.3)。これまでの 5 回 (beta.2〜beta.6) は 2.7〜5.3 分で終わり、ミラーが遅くても待ち時間が延びるだけで失敗はしない。正式リリース 20.0.0 の前に、もう一度決める (§2)。

## 2. 正式リリース 20.0.0 の前に行うこと

ベータの段階では環境の準備が要るので、後回しにした確認 (開発計画 §5「正式リリース 20.0.0」、§9 Phase 4、Phase 5)。

- [ ] ふだん使うブラウザ (Chrome、Firefox。可能なら Safari も) で、ブラウザの機能と重なるキーを横取りできるか確かめる。対象は Ctrl+1〜0、Ctrl+-、Ctrl+L / K / H / M / S / P / F、F11、Ctrl+Shift+B (`docs/parity.md` §8)。Ctrl+Shift+B (ログの一覧。ブラウザではブックマークバーの表示切替) は、2026-12-03 に足した (計画書 [`2026-12-03-00_log-browser.md`](plan/2026-12-03-00_log-browser.md) D7)。
- [ ] LAN 内の別のマシンから、単一 HTML で接続できるか確かめる。
- [ ] Pages 版から localhost のサーバに接続できるか確かめる (Chrome のローカルネットワークの許可を含む)。
- [ ] Release ワークフローの E2E テストを、CI と同じく Playwright のコンテナで動かすか、もう一度決める。20.0.0-beta.7 では変えないと決めた (§1、計画書 [`2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) U42)。案は、コンテナにする、Release ワークフローでは E2E テストを動かさない (タグは main にあり、main の CI が同じコミットで通している) のどちらか。ベータの間にリリースで遅くなったら、そのときに決めてもよい。
- [ ] 3D を GPU で長く描くと、GPU が止まり、デスクトップのセッションが落ちることがある。原因を突き止める (計画書 `docs/plan/2026-12-02-00_desktop-port.md` の記録「2026-12-02: §F ライブの時計」)。通常の使い方でも起きうるので、正式リリースの前に調べる。
  - 起きたこと (2026-12-02): AMD Raphael の内蔵 GPU (カーネル 7.0.0-44-generic、GNOME の Wayland) のマシンの Chrome で、擬似サーバ (`npm run replay-server`、全長の試合ログ) につないだライブの 3D を、しばらく見ていると起きた。設定は、Smooth Edges オン、影 Simple、芝 Stripes、人型 Figure。同じマシンで、ほかの負荷の高い処理も動いていた。
  - カーネルのログ: amdgpu が、Chrome (`thread chrome:cs0`) のジョブで GPU が止まったと報告した。キュー `gfx_0.1.0` のリセットに失敗し、GPU 全体をリセットした (`MODE2 reset`、`device wedged, but recovered through reset`)。そのとき GPU を使っていた gnome-shell が異常終了し (`core-dump`、ABRT)、ログイン画面に戻った。PC は落ちなかった。メモリが尽きた様子 (OOM) はなかった。
  - アプリの資源: サンドボックスの中の Chromium (ソフトウェア描画) で、同じ設定のライブの 3D を、速めた擬似サーバで約 4,500 サイクル分動かした。three.js のジオメトリ (50)、テクスチャ (78)、シェーダ (19)、DOM の要素は増えなかった。JS のヒープは、受け取ったフレームをためる分だけ増えた。
  - ウェブページの WebGL がどんな描画をしても、本来はブラウザとドライバが GPU を止めないように守る。ドライバかファームウェアの問題が、人型 22 体を Smooth Edges つきで 1 秒に 60 回描き続ける負荷で表に出た、と見ている (確かめていない)。`CLAUDE.md` にも、GPU で多くのブラウザを同時に動かして GPU がリセットされ、デスクトップのセッションが落ちたことがある、と書かれている。
  - 調べること (デスクトップが落ちるおそれがあるので、作業を保存してから、負荷の軽いものから試す):
    - ほかの負荷の高い処理を止めても起きるか。
    - develop (§F の前) でも起きるか。ライブでなく、ログの再生 (3D) でも起きるか。
    - どの設定で起きるか (人型、Smooth Edges、影、観客席)。
    - Chrome の ANGLE の描き方 (`chrome://flags` の Choose ANGLE graphics backend: OpenGL か Vulkan) を変えると起きなくなるか。Firefox でも起きるか。
    - 起きたときの Mesa、linux-firmware、カーネルの版。新しい版で直っていないか。
  - その後 (2026-12-03): ほかの負荷の高い処理を止めて (VS Code のコンパイルなどは動いていた)、同じマシンの Chrome (GPU) でライブの 3D を見直したときは、落ちなかった。
  - アプリでできること: WebGL の文脈が失われたとき (`webglcontextlost`) に知らせ、作り直す (今は扱っていないので、GPU のリセットの後は 3D が止まったままになるはず)。必要なら、ライブで描く回数を抑える設定も考える。
  - 再び起きたこと (2026-12-05): 同じマシンの Chrome で、`npm run dev` の 3D を、表示の設定を切り替えながら動かしていると、デスクトップが落ちた。人型の計画 (RMW-06) の Phase 5 の作業中で、人の体 (Human) を描けるようにした直後の、コミットしていない版。描く速さは rcssmonitor と同じくらいだが、4K の画面の全画面では 60 fps に届かなかった。
  - そのとき見つけて直したこと (2026-12-05、計画書 [`2026-12-05-00_figure-motion.md`](plan/2026-12-05-00_figure-motion.md) Phase 5):
    - 人型のモデル (Simple、Mannequin、Human) を切り替えるたびに、読み込んだモデルの形 (頂点のバッファ) と、選手ごとの骨格の骨のテクスチャを捨てていなかった。切り替えを繰り返すと、GPU のメモリが増え続けていた (前の版のマネキンでも同じ)。捨てるようにし、Chromium で 4 往復しても形とテクスチャの数が増えないことを確かめた。
    - 選手ごとのモデルの写しで、メッシュごとに骨格 (骨のテクスチャ) が別々にでき、毎フレーム GPU に送っていた (人の体で 1 体あたり 4〜5 枚、22 体で 90 枚)。1 体あたり 1 つにまとめた (22 体で 22 枚)。頂点の位置は 1.8×10⁻⁷ m 以内で変わらない。
    - これらで GPU が止まらなくなるかはわからない。直した版で起きるかを見る。
  - そのときのカーネルのログ (2026-12-05 17:02:36): 2026-12-02 と同じ流れだった。キュー `gfx_0.1.0` のリセットに失敗し (`Ring gfx_0.1.0 reset failed`)、GPU 全体をリセットし (`MODE2 reset`)、`device wedged, but recovered through reset` の後に `Failed to initialize parser -125` が出た。そのときの版: カーネル 7.0.0-44-generic、linux-firmware 20240318.git3b128b60.0ubuntu3.1、Mesa 25.2.8-0ubuntu0.24.04.5、Chrome 158.0.8127.107。linux-firmware がカーネルより 2 年ほど古い (Ubuntu 24.04 のもの)。GPU のファームウェアの直しが新しい版に入っていないかは、まだ調べていない。
  - その 2 秒前 (17:02:34) に、Chrome の GPU のジョブ (`chrome:cs0`) が GPU のページフォールトを起こしていた: `[gfxhub] page fault`、アドレス 0x3f800000 のページ、`GCVM_L2_PROTECTION_FAULT_STATUS:0x00501430`、`Faulty UTCL2 client ID: SQC (data)` (シェーダのデータの読み込み)、`PERMISSION_FAULTS: 0x3`。その後、そのとき動いていた gnome-shell のジョブで `ring gfx_0.1.0 timeout` になり、上のリセットに続いた。WebGL のページが GPU にページフォールトを起こさせることは本来できないので、ドライバ (Mesa の radeonsi)、Chrome の ANGLE、カーネルかファームウェアのどこかの不具合と見ている。0x3f800000 は単精度の 1.0 のビット列と同じで、シェーダが記述子かアドレスとして読んだ所に浮動小数のデータがあった (解放した後のバッファを使った、など) 可能性があるが、推測にすぎない。表示の設定の切り替えで資源を作っては捨てることが、きっかけになったのかもしれない。devcoredump (`/sys/class/drm/card1/device/devcoredump/data`) は、起きた後しばらくで消えるので、残していない。
  - 直した版でも起きた (2026-12-05): 全画面に近い大きさの Chrome で、3D に関するすべての設定を切り替えていると、またデスクトップが落ちた。人型の切り替えで資源を捨てていなかったことは、原因ではなかった (少なくとも、それだけではない)。このときは devcoredump を残した (`.tmp/gpu/`。コミットしない)。止まったのは gnome-shell のキュー `gfx_0.1.0` で、GPU は GC 10.3.6 (Raphael の内蔵 GPU)。保護違反の状態 `0x601430` は、PERMISSION_FAULTS 3、クライアント 0xa (SQC data)、読み込み、VMID 6 で、今度のアドレスは 0 だった。ダンプには、シェーダやドローの中身は入っていない。
  - 同じ形の報告がほかにもある (2026-12-05 に調べた):
    - Chromium の [519633677](https://issues.chromium.org/issues/519633677) 「Chrome GPU process triggers AMDGPU SQC page faults escalating to full GPU reset on AMD Raphael iGPU」。読むには Google のサインインが要り、中身はまだ読めていない。
    - Chromium を使う Electron のアプリ (t3code) の [#21035](https://github.com/pingdotgg/t3code/issues/21035)。Ubuntu 24.04、Mesa 25.2.8 (Ubuntu の版)、linux-firmware 20240318 で、ここと同じ。GPU は Radeon 740M (Phoenix)。フォールトのアドレスに 0x3f800000 などの浮動小数のビット列が出る。根本の原因はわかっていない。
    - Chromium を使うブラウザ (Helium) の [#457](https://github.com/imputnet/helium-linux/issues/457)。状態は `0x00601430` でここと同じ。コンポジタ (kwin) のキュー `gfx_0.1.0` のリセットに失敗し、MODE2 のリセットになった。
  - これらから、このアプリだけの問題ではなく、Chromium の GPU プロセスと、Ubuntu 24.04 の Mesa (radeonsi) の組み合わせで起きる不具合と見ている。設定の切り替えで WebGL の資源を作っては捨てることが、きっかけになっていそう。試すこと: Chrome の ANGLE を Vulkan にする (radeonsi を通らない)、Firefox で試す、Mesa や linux-firmware を新しくする。
  - Chromium の 519633677 には、再現するという報告が 10 件ほどあるが、回避策は出ていない (2026-12-05、ユーザが読んだ)。Mesa や linux-firmware を新しくすることは、使う人に求められないので試さない (2026-12-05、ユーザ)。
  - 試した結果 (2026-12-05、ユーザ):
    - Chrome の ANGLE を Vulkan にすると (`--use-angle=vulkan`。RADV を通る)、同じ切り替えをしても落ちなかった。Firefox でも落ちなかった。
    - ふだんの Chrome (ANGLE は OpenGL、radeonsi) で、Smooth Edges (`antialias_3d`) の切り替えを何度も繰り返すと落ちた (18:13:37)。カーネルのログは前と同じ流れ。devcoredump (`.tmp/gpu/amdgpu-devcoredump-2.txt`) のフォールトのアドレスは 0x0000e92d3f800000 で、下位の 32 ビットがまた単精度の 1.0 (0x3f800000) だった。
    - Smooth Edges をオフにすると、全画面に近い 4K の画面でも 60 fps 出た。
  - わかったこと: Web 版は Smooth Edges を切り替えるたびに WebGL の文脈を作り直し、古い文脈を捨てる (`Render3D.setAntialias()`)。文脈の作り直しを繰り返すことが、Chrome と radeonsi の不具合のきっかけになっている。2D と 3D の切り替えでは、3D の文脈を使い回すので作り直さない。ただし、きっかけはほかにもある。2026-12-02 は切り替えなしで見ているうちに起き、2026-12-05 の 2 回目 (17:30 ごろ) は、Smooth Edges を切り替えずに、ほかの 3D の設定を切り替えているうちに起きた (ユーザ)。
  - 文脈はそのままで GPU の資源を作り直す操作 (コードで確かめた): ウィンドウの大きさを変える・全画面にする (描画の先のバッファを取り直す。Smooth Edges がオンならマルチサンプリングのバッファも)、Shadows の切り替え (光を受ける材質のシェーダを作り直す。Detailed は 4096×4096 の影の地図を作る)、Grass の切り替え (シェーダ)、人型のモデルの切り替え (読み込みと写し、捨てる)、フィールドの見た目や背番号の文字 (テクスチャを送り直す)。
  - アプリでできること: Smooth Edges の切り替えで文脈を作り直さない (次に開いたときから効かせる、二つの文脈を使い回す、rcssmonitor のように一つの文脈のままマルチサンプリングの描き先に描く、のどれか)。Linux で AMD の GPU と Chrome を使う人向けに、README に回避策 (ANGLE を Vulkan にする、Firefox を使う) を書く。
  - → 2026-12-05 にユーザが決めた: Smooth Edges は、切り替えても文脈を作り直さず、次にページを開いたときから効かせる。そのことを設定ダイアログに出す (ツールチップなどでよい)。README に、Chrome の問題であることと回避策を書く。人型の計画 (RMW-06) の Phase 5 を終えてから、新しい計画書で行う。作業に取りかかるときに、ユーザにあらためて確かめる。
  - → 2026-12-06 にユーザがあらためて確かめ、計画書 [`2026-12-06-00_smooth-edges.md`](plan/2026-12-06-00_smooth-edges.md) を作った。3D を表示した後に切り替えたときは、ステータスバーにも知らせる。
  - 残ること (2026-12-06。計画書 [`2026-12-06-00_smooth-edges.md`](plan/2026-12-06-00_smooth-edges.md) §8 で対象外にした): Smooth Edges のほかのきっかけ (上の「文脈はそのままで GPU の資源を作り直す操作」と、切り替えずに見ているうちに起きたこと) と、`webglcontextlost` の扱い。Smooth Edges を直した版のふだんの Chrome で、また起きるかを見る。起きたら、どの操作がきっかけかを調べ、扱いを決める。
  - → 2026-12-06 に、計画 RMW-07 の Phase 1 で、Smooth Edges を切り替えても文脈を作り直さないようにした (計画書 4.1.2)。README に節「Known issues」を置き、回避策を書いた。上の残ることは、まだ残っている。ユーザがふだんの Chrome で確かめ、今のところ落ちていない。Smooth Edges を切り、芝を Realistic 以外にすると、全画面でも 60 fps 出た (2026-12-06)。
  - 描く速さの観察 (2026-12-06、ユーザ): rcssmonitor も、重くなる設定をすべて選んで全画面で 60 fps 出た。デスクトップが落ちる現象を繰り返していたころは、全画面で 45〜50 fps ほどだった。Web 版だけでなく GPU 全体が遅かったので、遅さと落ちることは、同じ原因から出た 2 つの症状かもしれない (確かめていない)。
    - そのときの GPU のメモリ (2026-12-06 に sysfs で読んだ): 内蔵 GPU の VRAM (BIOS が割り当てた分) は 512 MiB で、使用中が 474 MiB (93%)、GTT の使用は 719 MiB。ふだんの使い方でも VRAM がほぼ埋まっている。
    - 考えられる共通の原因 1、VRAM の不足: Chrome の GPU プロセスが資源をため込み (人型の切り替えで捨てていなかった形とテクスチャ (2026-12-05 に直した)、Smooth Edges の切り替えで作り直していた文脈)、512 MiB の VRAM があふれると、ドライバがバッファを GTT との間で移し、rcssmonitor を含むすべてのアプリが遅くなる。バッファを移す処理はドライバの不具合が出やすい所で、フォールトのアドレスが単精度の 1.0 (古いデータをアドレスとして読んだように見える) だったことと合う。推測にすぎない。
    - 考えられる共通の原因 2、ほかの負荷: 内蔵 GPU は CPU と電力とメモリの帯域を分け合う。VS Code のコンパイル、ブラウザを多く立てる E2E テスト、3D を開いた Chrome を同時に動かすと遅くなる。2026-12-02 はほかの重い処理が動いていて、2026-12-03 にそれを止めると落ちなかった (上の記録)。
    - 次に fps が落ちたときに見ること (サンドボックスの外の端末で): `cat /sys/class/drm/card1/device/mem_info_vram_used /sys/class/drm/card1/device/mem_info_gtt_used` で VRAM と GTT の使用量を、`grep -H drm-memory-vram /proc/*/fdinfo/* 2>/dev/null | sort -t: -k3 -n | tail` で VRAM を多く持つプロセスを見る。遅いときに VRAM が埋まり、Chrome の GPU プロセスが大きければ、原因 1 の見方が強まる。
    - 原因 1 なら試す価値がある案: BIOS で内蔵 GPU の VRAM (UMA Frame Buffer Size などの名前) を 2 GB ほどに増やす。AMD の内蔵 GPU でよく挙がる対策だが、この不具合に効くかはわからない。
- [ ] 設定ダイアログの芝 (Grass) の Realistic のツールチップ「A little more for the GPU near the camera.」を見直す (計画書 [`2026-12-06-00_smooth-edges.md`](plan/2026-12-06-00_smooth-edges.md) 4.1.2)。規模は小。
  - 2026-12-06 に、ふだんの Chrome の全画面で、Smooth Edges を切り、芝を Realistic 以外にすると 60 fps 出た (ユーザ。上の GPU の項目)。
  - Realistic は、地面を描く画素ごとに縞の明暗、葉の模様、色むらを計算するので、画素の多い画面 (4K の全画面) では「少し」より重いと見ている (測っていない)。
  - `fps_3d` で、Plain、Stripes、Realistic の GPU の時間を全画面で測ってから、文を決める。Smooth Edges のツールチップ (4K の画面で、CPU の中の GPU なら、切ると速い) と書き方をそろえる。

## 3. 将来の拡張

rcssmonitor にない機能。初回の正式リリース 20.0.0 の対象外とした (開発計画 §5「将来の拡張」)。

- [ ] ドラッグで選手を移動する (`(dispplayer SIDE UNUM X Y ANG)`。ANG は 16 倍せず整数の度で送る)。`docs/parity.md` で「将来」とした項目。rcssmonitor の TODO の W10。
- [ ] ボールや選手の軌跡表示 (`docs/parity.md` で「将来」とした項目。3D のボールの軌跡は Phase 6 で加えた)、msg の一覧パネル (rcssmonitor の TODO の W11)、`stime` の表示。
- [ ] 審判の笛 (rcssmonitor の TODO の W5、rcssmonitor の総合の計画 F4)。rcssmonitor の 20.0.0 の機能で、プレイモードの変化で笛を鳴らす (既定はオフ)。2026-11-25 に Web 版には入れないと決め (総合の計画 U21)、2026-12-02 にもこの決定を保った (計画書 [`2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) U3、U19)。将来また検討する (2026-12-02、ユーザ)。検討するときのメモ:
  - 技術的には作れる。Web Audio API は Chrome、Firefox、Safari で使え、file:// で開いた単一 HTML でも鳴る。
  - 音は、rcssmonitor の `tools/make_whistle.py` が合成した WAV 2 つ (短い笛 9 kB、長い笛 84 kB。自前の音でライセンスの心配はない)。data URI で埋め込むか (単一 HTML が約 120 kB 増える)、合成 (約 90 行) を TypeScript に移して起動時に作る。
  - 鳴らす規則は rcssmonitor の `src/whistle_rules.cpp` (133 行) を移せる。
  - ブラウザは、ページでクリックやキー操作があるまで音を出させない (自動再生の制限)。URL パラメータ (`?log=`、`connect=1`) で開いて見ているだけのときは、「クリックで音を有効にする」などの案内が要る。
  - タブを裏に回して描画が止まったときの扱いと、出力機器の休止 (rcssmonitor では HDMI の出口の休止で最初の笛が欠けた) も考える。
- [ ] バイナリ rcg (v1〜v3) を読む (開発計画 §2 で対象外とした)。
- [ ] rcssserver 自身による静的ファイル配信 (同じオリジンになり、Origin や mixed content の問題がなくなる)。
- [ ] 2.5 次元シミュレータ (ボールが空中を飛ぶ) への対応のうち、サーバの形式が決まるまで決められないもの。Phase 6 では、ボールの高さを受け取って 3D に描くところまでを用意した。ログからボールの高さを推し量って描く「宙を飛ぶボール」(W7) は、§4 に書いた。
  - [ ] プロトコルとログの形式: JSON のキー名と単位 (今は仮に `ball.z` / `ball.vz`)、テキスト rcg の新しい版、選手にも高さ (ジャンプ、ヘディング、キーパーの飛びつき) があるか。
  - [ ] 2D 表示での高さの表し方 (影をずらす、大きさを変える、数値で出すなど)。rcssmonitor (Qt 版) と揃えて決める。
  - [ ] ボールの予測軌道。今は地面の上の減衰だけを計算している。重力や跳ね返りが入るなら、サーバの物理を移植する。
  - [ ] 審判操作 (ボールを置く高さ) と、空中のボールに対するキック範囲などの描き方。サーバの規則に合わせる。

## 4. デスクトップ版 rcssmonitor からの移植

rcssmonitor (Qt 版) が 20.0.0 に向けて足した機能と、3D 表示を Web 版から移した後に改善したことのうち、Web 版にまだないもの。rcssmonitor の TODO ([`docs/dev/todo.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/dev/todo.md) §2) から、2026-12-02 に写した (rcssmonitor の develop、`70e9b72`)。

- 番号 W は rcssmonitor の TODO と同じにし、振り直さない。
- 採否と順序は、計画書 [`docs/plan/2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) で決める。
- 規模は rcssmonitor の TODO の目安 (小は 1 日ほど、中は数日、大は 1 週以上)。「rcssmonitor では」の後に、rcssmonitor の TODO での状態を書いた。
- W4〜W6 は rcssmonitor で入れないと決めた。W4 と W6 は §7 に書いた。W5 (審判の笛) は将来また検討するので、§3 に書いた。W10 と W11 は Web 版そのものの拡張で、§3 にある。
- 由来の「総合の計画」は rcssmonitor の [`docs/plan/2026-11-22-00_v20-features.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-22-00_v20-features.md)、「3D の計画」は [`docs/plan/2026-11-11_3d-view.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-11_3d-view.md) を指す。

### 4.1 rcssmonitor 20.0.0 の機能

rcssmonitor の総合の計画の F1〜F6 のうち、Web 版に入れるかどうか。2026-11-25 にユーザが決めた (総合の計画 U21)。

- [x] W1 アイコン: rcssmonitor の新しいアイコン (SVG の統一したデザイン、明るい配色用と暗い配色用) に合わせる。アプリのアイコン (RoboCup のロゴ) をページのアイコン (favicon) にも使う。規模は中。rcssmonitor では未着手 (入れる)。Web 版は自前の 16×16 の SVG (`currentColor`) を持つ (`src/ui/icons.ts`)。favicon はない (総合の計画 F2、[アイコンの計画](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-22-01_icon-redesign.md))。→ 計画書 U3、§E で行う。2026-12-02 に片付けた (計画書 E.7)。favicon は、RoboCup のロゴを使わず、モニタの枠にピッチを描いた絵にした (計画書 U33)。
- [x] W2 ログの一覧 (File > Browse Game Logs): GitHub のリポジトリ (Git Trees API)、archive.robocup.info (h5ai)、ページのリンク (Apache、nginx)。ソースの追加と削除、絞り込み (チーム、相手、結果、日付)、一覧のキャッシュ。規模は大。rcssmonitor では未着手 (入れる)。Web 版は URL からの読み込み (GitHub のページ、Git LFS) をすでに持つ。ブラウザでは CORS が要る: GitHub の API と raw は読める。archive.robocup.info は、h5ai の応答もログのファイルも `Access-Control-Allow-Origin: *` を返すことを 2026-12-02 に確かめた。Apache や nginx は、サーバが CORS を許さなければ読めない (だめなら中継か、案内だけ)。キャッシュは localStorage か IndexedDB (総合の計画 F5、[リモートのログの計画](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/plan/2026-11-22-02_remote-logs.md))。→ 計画書 U3、§6.1 (単独の計画書) で行う。2026-12-03 に、単独の計画書 [`2026-12-03-00_log-browser.md`](plan/2026-12-03-00_log-browser.md) を作った。出どころは 3 種類すべて、キャッシュは localStorage にした (D2、D3)。2026-12-03 に Phase 1 (ダイアログと GitHub の一覧) を実装した (計画書 4.1.2)。2026-12-03 に Phase 2 (Web サーバの一覧と出どころの足し引き) を実装した (計画書 4.2.2)。2026-12-03 に Phase 3 (絞り込み) を実装し、片付けた (計画書 4.3.2)。
- [x] W3 配色を選ぶ (システム、ライト、ダーク)。規模は小。rcssmonitor では未決: Web 版は OS の配色に従う (`prefers-color-scheme`)。手で選べるようにするか (総合の計画 F1)。→ 2026-12-02 に入れると決めた (計画書 U4、§E)。2026-12-02 に片付けた (計画書 E.7)。

### 4.2 rcssmonitor だけにある機能

Web 版に入れるかは未決。

- [x] W7 宙を飛ぶボール (`--ball-flight-3d`): ログのキックの初速、次に触るまでの時間と距離、パスの線の上の相手などから、ボールを仮想的に宙に飛ばし、バウンドさせる (既定はオフ)。規模は中。rcssmonitor では未決 (検討中) (3D の計画 §0.2、rcssmonitor の [`docs/3d-view.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/3d-view.md))。→ 2026-12-02 に入れると決めた (計画書 U5、§6.2)。2026-12-03 に、W8 と一緒に単独の計画書 [`2026-12-03-01_ball-flight-live-delay.md`](plan/2026-12-03-01_ball-flight-live-delay.md) を作った。ログの再生 (Phase 1) と遅延ライブ (Phase 3) で飛ばす。キーパーの高低のキャッチは W29 に回した (D5)。2026-12-03 に Phase 1 (ログの再生) を実装した (計画書 4.1.2)。2026-12-03 に Phase 3 (遅延ライブで飛ぶボール) を実装し、片付けた (計画書 4.3.2)。ライブでの作り直しで増えたフレームの近くだけ見直すこと (D9) は、rcssmonitor にも https://github.com/rcsoccersim/rcssmonitor/issues/88 で知らせた。
- [x] W8 遅れたライブ表示 (Live Delay): ライブを数秒遅らせて描く。遅らせれば、ライブでもボールを宙に飛ばせる。規模は中。rcssmonitor では未決 (W7 とあわせて検討中) (3D の計画 §0.2、§5.10、rcssmonitor の README)。→ 2026-12-02 に入れると決めた (計画書 U5、§6.2)。2026-12-03 に、W7 と一緒に単独の計画書 [`2026-12-03-01_ball-flight-live-delay.md`](plan/2026-12-03-01_ball-flight-live-delay.md) を作った (Phase 2)。審判の操作はすぐ送り、知らせに画面の遅れを添える (D3)。Change Playmode は最新のフレームのボールから始める (D4)。URL の `live_delay` は秒数も受ける (D6)。2026-12-03 に Phase 2 (遅延ライブ) を実装した (計画書 4.2.2)。フレームが途切れて届き直したとき、3D は後ろへ跳ばずに 2D と一緒に止まる (D8。rcssmonitor にも https://github.com/rcsoccersim/rcssmonitor/issues/87 で知らせた)。2026-12-03 に Phase 3 で、遅延ライブでもボールを飛ばすようにし、片付けた (計画書 4.3.2)。
- [ ] W9 人型パック (glTF、VRM、FBX、BVH。human のパック)。規模は大。rcssmonitor では未決: ブラウザでのファイルの読み込みと置き場所を決める (3D の計画 §0.2、§5.9、rcssmonitor の [`docs/FIGURE_PACKS.md`](https://github.com/rcsoccersim/rcssmonitor/blob/develop/docs/FIGURE_PACKS.md))。→ 2026-12-02 に、W29 の後で決めることにした (計画書 U6)。決めること: パックの置き場所 (開くたびに渡す、File System Access API、OPFS や IndexedDB に写す、URL から読む) と、ローダ (FBX、BVH、VRM)。
  - → 2026-12-05 に、W29 の計画書 [`2026-12-05-00_figure-motion.md`](plan/2026-12-05-00_figure-motion.md) で、rcssmonitor に同梱の人の体 (human のパック) と、同梱の BVH の読み込みは W29 で入れると決めた (D3、D4)。W9 に残るのは、ユーザのパックだけで使うもの: `figure.json` とフォルダの探索、FBX、VRM、VRMA、テクスチャ、quaternius と xsens のほかの骨格の既成、A ポーズの補正、同梱にない動作のクリップ (キック、キャッチ、横っ飛び、向き変え) とその瞬間を求めること (計画書 S1、§8)。
  - → 2026-12-05 に、W29 の Phase 3 で BVH の読み込み (`bvh.ts`) と xsens の既成、撮った部屋からの落ち着けを入れた。W9 で、ほかの骨格の既成と、骨格を立てる・向ける補正を入れるときは、rcssmonitor の `test_bvh_model` の `mannequin` (mixamo などの名前、cm、回転の順、上の軸を変えて書いた BVH) と `blender` (Blender が書き出した BVH) のテストと、BVH を書くテストの道具 (`test_bvh.h`) も移す (計画書 S15)。
  - → 2026-12-05 に、W29 の Phase 4 で、別のモデルのファイルのクリップの読み込み (`ModelClip`)、動作のクリップの瞬間 (`downTime()`)、起き上がり (`upSchedule()`、`rise()`)、動作のクリップを留めること (`clipTravel()`、`ClipPlace.Pinned`) を入れた。W9 で残るのは、パックだけが持つ動作のクリップの道筋: 落ちる (`fall`)、キック (`kickMoment()`、もう片方の足は鏡)、キャッチの低いものと高いもの (`reachMoment()`)、横っ飛び (`diveOf()`)、向き変え (`turnAngle()`) (計画書 4.4.2)。
  - → 2026-12-05 に、W29 の Phase 5 で、体の仕様 (`BodySpec`。同梱の 2 つのパックの分を TypeScript の定数で書いた)、モーションを別の体に載せること (`loadBody()`、`bodyNodes()`)、選手ごとの見た目 (`figure-looks.ts`。ほかのパックの体と性別の選び方を含む)、ユニフォームと頭皮を入れた。W9 で残るのは、`figure.json` から体の仕様を読むことと、体の素材のテクスチャ (計画書 4.5.2)。
- [ ] URL から開く機能のうち、rcssmonitor 20 だけにあるもの: コピーの保存 (File > Save a Copy of Game Log)、最近の URL の一覧 (最大 10)、URL のドロップ、ダウンロードしたログのキャッシュ (消すボタンつき)、Open Game Log from URL のショートカット (Ctrl+Shift+O)。rcssmonitor がリモートのログの計画の段階 1 (D3〜D5) で入れたもの。Web 版は最後に開いた URL だけを覚える (保存しない)。W の番号はない。2026-12-03 に、ログの一覧 (W2) の計画には入れないと決めた (計画書 [`2026-12-03-00_log-browser.md`](plan/2026-12-03-00_log-browser.md) D5)。
- [x] ログを開けないときのエラーのダイアログ。rcssmonitor は、ログを読めないとき (`Failed to read [ファイル]`) と、空のとき (`Empty log file [ファイル]`) に「Error」のメッセージボックスを出す (`main_window.cpp` の `openGameLogFile`)。URL から読めないときも、警告のメッセージボックスを出す (`openGameLogUrl`、`showDownloadError`)。Web 版はステータスバーに出すだけで、気づきにくい (2026-12-03、ユーザ。バイナリの rcg を開いたとき)。URL から読めないときのダイアログには、今のステータスバーと同じく、URL を新しいタブで開くリンク (Download) が要る。W の番号はない。→ 2026-12-03 に入れると決めた。ログの一覧の計画 (RMW-02) を取り込んだ後に、総合の計画 [`2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) の小さな章 (§G) として行う (計画書 [`2026-12-03-00_log-browser.md`](plan/2026-12-03-00_log-browser.md) の記録「2026-12-03: Phase 2」)。2026-12-03 に、総合の計画書に §G の章を書いた (U34〜U37。ログを開けないときすべてに出す、ステータスバーの文も残す、URL から読めないときはダイアログにも Download のリンクを置く)。2026-12-03 に片付けた (総合の計画書 G.7。読めない形式の文に、読める形式の案内も足した。U38)。

### 4.3 3D 表示の改善

rcssmonitor の 3D の計画で決めたこと。詳しくは 3D の計画 §0.2 にある。

- [x] W12 スタミナ容量のバーを 0.15 m に太くする (Web 版は 0.1 m)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U7、§A)。2026-12-02 に片付けた (計画書 A.7)。
- [x] W13 キーパーのキャッチ範囲に、キャッチの向きの制限 (`min_catch_angle`〜`max_catch_angle`) を反映する。2D と 3D の両方。Web 版は円を描き、2 つのパラメータは既定値にあるが使っていない。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U7、§A)。2026-12-02 に片付けた (計画書 A.7。パラメータのないログは ±180、U20)。
- [x] W14 3D の操作を 2D にそろえる (ホイールでフレームを進め戻し、Z と X でカメラを寄せる・離す)。規模は中。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U8、§D)。2026-12-02 に片付けた (計画書 D.7)。
- [x] W15 フォーカス点の表示 (誤差が同じになる線、照準とスポットライト、目の高さからの線、全員のフォーカス点)。規模は中。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U8、§D)。2026-12-02 に片付けた (計画書 D.7)。
- [x] W16 影の設定を `off` / `simple` / `detailed` の 3 択にし、既定を `simple` にする (Web 版はオンとオフだけ)。規模は中。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U9、§C)。2026-12-02 に片付けた (計画書 C.7)。
- [x] W17 設定ダイアログを小さくする (選択肢の要約と説明の行をツールチップへ)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U10、§B)。2026-12-02 に片付けた (計画書 B.7)。
- [x] W18 設定ダイアログの 3D のタブを 3 つ (3D、Players & Ball、Camera) に分け、Default をタブごとにする。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U10、§B)。2026-12-02 に片付けた (計画書 B.7)。
- [x] W19 選手視点で、背番号の見えないキーパーをフィールドプレイヤーの色にする。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U11、§A)。2026-12-02 に片付けた (計画書 A.7)。
- [x] W20 2D と 3D でボールの大きさを別に設定する (`ball_size_3d`)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U11、§B)。2026-12-02 に片付けた (計画書 B.7)。既定の 3D のボールが実寸になることは、次のプレリリースのリリースノートに書く (U11)。
- [x] W21 リアルな芝 (`plain` / `stripes` / `realistic`。Web 版は縞のあり・なしだけ)。規模は中。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U12、§C)。2026-12-02 に片付けた (計画書 C.7)。
- [x] W22 FPS の表示 (`fps_3d`)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U13、§B)。2026-12-02 に片付けた (計画書 B.7)。
- [x] W23 なめらかな縁の切り替え (`antialias_3d`。Web 版はいつもオン)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U13、§B)。2026-12-02 に片付けた (計画書 B.7)。
- [x] W24 ライブの描き方 (2 サイクル遅れ、表示の時計が届いた時刻に時定数で追いつく。Web 版は 1 サイクル遅れで、届いた時刻から測り直す)。規模は中。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U14、§F)。2 サイクル遅れにするかは W29 で決める。2026-12-02 に時計を入れた (計画書 F.7)。遅れは 1 サイクルのまま。
  - 2 サイクル遅れにするかを W29 で決めるときの材料 (計画書 F.7): 擬似サーバとソフトウェア描画の 3D (1 秒に約 50 回の描画) で測ると、1 サイクル遅れでは、次のフレームが遅れて届くたびに時計が最新のフレームに追いついて止まった (8 秒に 8 回、最大 0.15 サイクル)。2 サイクル遅れでは止まらなかった (最大 0.03 サイクル)。
  - → 2026-12-05 に、W29 の計画書 [`2026-12-05-00_figure-motion.md`](plan/2026-12-05-00_figure-motion.md) で、2 サイクル遅れにすると決めた (D5)。動作の瞬間を 1 サイクル早める Phase 2 で変える。2026-12-05 に Phase 2 で 2 サイクル遅れにした (計画書 4.2.2)。
- [x] W25 選手視点の目の高さを選手の身長に合わせる (Web 版は 1.65 m の固定)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U14、§A)。2026-12-02 に片付けた (計画書 A.7。人型では 1.2 倍も掛ける、U21)。
- [x] W26 ボールの転がりと軌跡を、補間と同じ規則で切る (プレイモードの変化、4 m を超える置き直し。Web 版は 5 m の置き直しだけ)。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U15、§A)。2026-12-02 に片付けた (計画書 A.7)。
- [x] W27 精緻な影が覆う高さ (rcssmonitor は 4 m、Web 版は 3 m)。Web 版の人型 (1.2 倍) の頭や手の影が欠けないか確かめる。規模は小。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U15、§A)。2026-12-02 に片付けた (計画書 A.7。4 m にした)。
- [x] W28 観客席を作り直す (4 か所のスタンド、閉じた立体、人の並びと色)。規模は中。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U16、§C)。2026-12-02 に片付けた (計画書 C.7)。
- [x] 観客席の最上段の観客が、体の下半分だけ描かれていて不自然。2026-12-05 にユーザが見つけた。W の番号はない。規模は小。
  - 原因: 段ごとに、踏み面に観客の脚を、その後ろの次の段までの蹴上げに胴と頭を描いている。最上段には蹴上げがない (`src/view/render3d/stands.ts` の段のループの `k < S.rows - 1`)。最上段の後ろは背の壁の上端で、その上は空が見える。
  - 直し方は次のどちらかにする (ユーザの希望)。
    - 最上段を床だけにする (観客と座席を描かない)。
    - 最上段の後ろに、観客の上半身を描いた壁 (蹴上げと同じ高さ) を足す。スタンドの高さ (`standTop()`) と、それを使うもの (スタンドの中のカメラの判定、影など) も見直す。
  - rcssmonitor の観客席 (`src/view3d/stands_3d.cpp`、`d68ce41`) も同じ作りで、最上段に蹴上げがない。rcssmonitor の観客は Web 版の半分の大きさ (計画書 [`2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) U28) なので、目立ちにくい。直すときに、rcssmonitor に知らせるかを決める。
  - → 2026-12-06 にユーザが決めた: 総合の計画 [`2026-12-02-00_desktop-port.md`](plan/2026-12-02-00_desktop-port.md) の章 §H として、プレリリース 20.0.0-beta.8 の前に直す (U43)。最上段を床だけにする (U44)。rcssmonitor にも追従 Issue で知らせる (U45)。
  - → 2026-12-06 に片付けた (計画書 H.7)。最上段の帯を踏み面の色だけで塗り、通路にした。rcssmonitor には https://github.com/rcsoccersim/rcssmonitor/issues/89 で知らせた。
- [x] W29 人型の動きの改善 (位相をそろえた混ぜ方、方向つきの歩きと走り、傾き、キックの接触をログの瞬間に、首を首・頭・胸に分ける)。規模は大。rcssmonitor では未着手。→ 2026-12-02 に入れると決めた (計画書 U17、§6.3)。単独の計画書で行う。
  - キーパーの高低のキャッチ (rcssmonitor の `figures_3d.cpp`。キャッチしたボールの高さ 0.3〜1.5 m で、低い姿勢と高い姿勢を混ぜる) も、W29 で入れる。2026-12-03 に、宙を飛ぶボールの計画 [`2026-12-03-01_ball-flight-live-delay.md`](plan/2026-12-03-01_ball-flight-live-delay.md) から回した (D5)。その計画では、キャッチしたときのボールの高さを返す関数 (rcssmonitor の `heightAtFrame()`) までを作る。今の Web 版の人型のキャッチは、腕を上げる 1 つの姿勢で、ボールの高さを使わない。
  - → 2026-12-05 に、単独の計画書 [`2026-12-05-00_figure-motion.md`](plan/2026-12-05-00_figure-motion.md) を作った。Phase は 5 つ (D7)。人の体 (男女の体、見た目、ユニフォーム) を最後の Phase で圧縮して入れる (D3)。同梱の 100STYLE の BVH は実行時に読む (D4)。拡大倍率の設定 `figure_scale_3d` (既定 1.0) を足し、選手ごとの身長の比を掛ける (D6)。素材の出典は、設定ダイアログの Model の下、Help > About、README に出す (D8)。ユーザの人型パック (W9) だけで使うもの、同梱にない動作のクリップ、rcssmonitor にもないもの (足の IK で接地を固める、速い横の動きのクリップ、キーパーのパンチング) は、この計画の対象外にした (計画書 S1、§8)。2026-12-05 に Phase 1 (土台と歩きと走り。AnimationMixer をやめ、rcssmonitor と同じ役割の層、歩きと走りの混ぜ方、傾き、`figure_scale_3d`) を実装した (計画書 4.1.2)。2026-12-05 に Phase 2 (rcssmonitor の動作: キックの瞬間をビットの 1 つ前に、キックの種類と足の IK、首、キーパーの高低のキャッチ、指差し。ライブの 3D の 2 サイクル遅れ) を実装した (計画書 4.2.2)。2026-12-05 に Phase 3 (後ろと横の歩きと走り: 同梱の 100STYLE の BVH を読み込むときに読んでマネキンへ焼き直し、2 つの向きのクリップを混ぜる。その場の向き変え: 脚の遅れと足踏み。出典に 100STYLE) を実装した (計画書 4.3.2)。2026-12-05 に Phase 4 (動作のクリップ: UAL2 の `Actions.glb` で、スライディングとその起き上がり、ファウルを受けた後の起き上がり。出典に UAL2) を実装した (計画書 4.4.2)。2026-12-05 に Phase 5 (人の体: Universal Base Characters の男女の体にマネキンのモーションを載せ、選手ごとの見た目、ユニフォームの塗り分け、頭皮。`player_model_3d` の `mannequin` と `human`、`figure_bodies_3d`。出典に Universal Base Characters) を実装し、計画の Phase をすべて終えた (計画書 4.5.2)。

## 5. ほかのプロジェクトへの報告

- [x] 移植のときに直した rcssmonitor の不具合 10 件を、rcssmonitor に Issue として報告する (開発計画 §6 の表)。
  - → 2026-12-06 に rcssmonitor の develop (`d68ce41`) のコードで確かめると、10 件とも 2026-11-11〜12 に rcssmonitor の側で直してあったので、報告は要らなかった。直したコミット: ライブの 65,535 フレームの上限 `fbbdf60`、JSON の view quality `6cd8f8e`、JSON の未知のキー `0bf9ee3`、`foul_push_r` `74baac7`、Change Playmode の back_pass `65ded7a`、設定ダイアログの Fix `4a79a2a`、Illegal Defense の色の初期値 `1be43fb`、テキスト rcg のチームグラフィックの長い文字列 `c3f4185`、オフサイドライン `b845363`、キーパーのキャッチ範囲の色 `cbf8c13`。
- [x] asio 版 rcssserver で見つかった問題 3 件 (`dispcard` / `dispdiscard` の unum の範囲検査、`change_player_type` の比較文字列、JSON 文字列のエスケープ) を、サーバ側で検討してもらう (開発計画 §6)。
  - → 2026-12-06 に、rcssserver の develop (`8f1097c`) のコードでまだあることを確かめ、Issue として報告した: https://github.com/rcsoccersim/rcssserver/issues/157 (`dispcard` / `dispdiscard` の unum)、https://github.com/rcsoccersim/rcssserver/issues/158 (`change_player_type`)、https://github.com/rcsoccersim/rcssserver/issues/159 (JSON 文字列の制御文字)。あわせて、待ち受けのアドレスを指定するオプションを要望した (https://github.com/rcsoccersim/rcssserver/issues/160)。
  - → 2026-12-11 に、3 件が rcssserver の計画 SRV-03 で直り、rcssserver の develop に取り込まれた (`7ca050e`。rcssserver 20.0.0 で出る予定)。待ち受けのアドレスの要望は見送られた (not planned)。2026-12-12 に、計画書 [`2026-12-12-00_server-fixes-followup.md`](plan/2026-12-12-00_server-fixes-followup.md) (RMW-08) で、`docs/protocol.md` の記述と、ソースのコメント、単体テストを直した。修正前のサーバのために、ライブの JSON の読み直し (`parseJson()`) と、カードの背番号の検査 (`cardTargetError()`) は残した (D1、S5)。

## 6. 開発の進め方

- [ ] リリースノート (`docs/release-notes/vX.Y.Z.md`) を、計画書の記録から自動で作れるようにする。できるまでは手で書き、ユーザが確かめる。
- [ ] CI の E2E テストのフレーク (コードを変えなくても、ときどき落ちるテスト) を調べる。2026-12-02 に後で調べることにした (計画 RMW-01 §A の CI、https://github.com/hidehisaakiyama/rcssmonitor-web/issues/10)。
  - Firefox の `test/e2e/view3d.spec.ts` の「layers the ground by the drawing order, not by depth」が、CI の仮想の画面 (`xvfb-run`) の上で、WebGL の文脈を作れずに落ちる (`Error creating WebGL context`)。動かし直すと通る。
  - 起きたのは、2026-11-25 の develop (https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/45563931875) と、2026-12-02 の `feature/3d-small-fixes` (https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/46717720989)。2026-12-02 の develop (20.0.0-beta.5 の準備を取り込んだ後、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/46801450583 の 1 回目) でも、同じテストが同じエラーで落ちた (3 回目)。失敗したジョブを動かし直すと通った。2026-12-02 の `feature/3d-controls` (https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/46856689967 の 1 回目) でも落ちた (4 回目)。2026-12-03 の develop (計画 RMW-02 の計画書を取り込んだ後、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/46935614420 の 1 回目) でも落ちた (5 回目)。文書だけの変更で、同じ中身の CI は、PR のコミットでも、同じコミットを指す `feature/log-browser` を作ったときにも通っていた。失敗したジョブを動かし直すと通った。2026-12-03 の develop (計画 RMW-02 の作業を取り込んだ後、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47030846356 の 1 回目) でも落ちた (6 回目)。同じ中身の PR の CI は通っていて、動かし直すと通った。2026-12-03 の計画 RMW-03 の計画書の PR (https://github.com/hidehisaakiyama/rcssmonitor-web/pull/40 、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47074662374 の 1 回目) でも落ちた (7 回目)。文書だけの変更で、失敗したジョブを動かし直すと通った。2026-12-04 の `feature/ball-flight-live-delay` (計画 RMW-03 の Phase 3 のテストの直し、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47136963914 の 1 回目) でも落ちた (8 回目)。失敗したジョブを動かし直すと通った。同じブランチの後のコミット (https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47144388748 の 1 回目) でも落ちた (9 回目)。同じコミットの PR の CI は通っていた。動かし直すと、このテストは通った (別のテストが落ち、テストを直した。計画書 4.2.2)。2026-12-04 の PR #41 の CI (計画 RMW-03 の取り込みの前、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47165201383 の 1 回目) でも落ちた (10 回目)。失敗したジョブを動かし直すと通った。2026-12-04 の `feature/ci-speedup` (計画 RMW-04 の Phase 1。CI を手でワーカー 3 で動かした https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47268103841) でも、Firefox のジョブで落ちた (11 回目。ブラウザごとのジョブに分けた後の最初)。同じブランチの、負荷に弱いテストを直した後の CI (手で動かした https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47274892420) では、同じ誤り (`Error creating WebGL context`) で「sends the referee commands aimed in 3D」が落ちた (12 回目。このテストでは初めて。`wait3d` の 2 回目でも作れなかった)。12 回のうち 4 回が develop へのプッシュの CI で起きている (たまたまかは確かめていない)。
  - 最初の 2 回は、どちらも Firefox で最初に動く 3D のテストだった。起動したばかりの Firefox が、最初の WebGL を作るときに失敗するように見える (推測で、確かめていない)。
  - 2026-11-25 の実行では、Chromium の「shows a live game one cycle behind, to move smoothly」も 1 件落ちた。別のフレークかもしれない。
  - Chromium のこのテストは、2026-12-02 の develop (上の実行の 1 回目) でも落ちた (2 回目)。`test/e2e/view3d.spec.ts` の 446 行目の `expect.poll` が、5 秒のうちに真にならなかった (`Timeout 5000ms exceeded while waiting on the predicate`)。Firefox のフレークと同じ実行で起きたが、エラーは WebGL ではなく待ち時間切れなので、別の原因と見ている (確かめていない)。
  - 2026-12-02 の手元 (`feature/icons-color-scheme`) の Chromium の E2E テストの全体の実行で、`test/e2e/view3d.spec.ts` の「sends the referee commands aimed in 3D」が 1 回落ちた (`page.evaluate: TypeError: Cannot read properties of undefined (reading 'players')`)。擬似サーバからのライブのテストで、止まるフレームは、それまでに届いたフレームの数で変わる。単独で 5 回動かすと 5 回とも通り、全体をもう一度動かすと通った。
    - 2026-12-04 に、計画 RMW-04 の Phase 1 で `fullyParallel` にした後、このテストが CI の Firefox で 2 回、3D が 5 秒のうちに開かずに落ちた。3D を開いてから接続する形に直した (計画書 [`2026-12-04-00_ci-speedup.md`](plan/2026-12-04-00_ci-speedup.md) 4.1.2)。
  - 2026-12-04 の develop (計画 RMW-05 の計画書を取り込んだ後、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47347078874 の 1 回目) で、Firefox の `test/e2e/view3d.spec.ts` の「plays the figures from the log: fouls, and the same pose however a frame is reached」が落ちた。3D の人型を開いたままログ (`json-sample.rcg.gz`) を読み込み、`loadLog` (`test/e2e/helpers.ts`) の待ち時間 (`expect` の既定の 5 秒) のうちに読み込みが終わらなかった (`#load-result` が「Decompressing json-sample.rcg.gz… 100%」のままだった)。WebGL の揺らぎとは別のもので、このテストでは初めて。文書だけの変更で、同じ中身の PR の CI は通っていた。失敗したジョブを動かし直すと通った。
  - 2026-12-05 の `feature/figure-motion` (計画 RMW-06 の Phase 4、https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47494613847 の 1 回目) で、Firefox の `test/e2e/view3d.spec.ts` の「shows a live game two cycles behind, to move smoothly」が落ちた。上の Chromium の「shows a live game one cycle behind」を、Phase 2 でライブの 3D を 2 サイクル遅れにしたときに直したテスト。擬似サーバのライブで、描いたフレームが届いた最新のフレームの 3 つ前である瞬間を 50 ms ごとに探す `expect.poll` が、5 秒のうちに真にならなかった (`Timeout 5000ms exceeded while waiting on the predicate`)。描くタイミングによって、その瞬間を捉えられないことがあるのだと見ている (確かめていない)。人型を使わない (既定の円柱の) テストで、同じコミットの Chromium のジョブ、Phase 2 と 3 の CI、手元の Firefox では通っていた。Firefox のこのテストでは初めて。失敗したジョブを動かし直すと通った。
    - 同じ日の Phase 5 (https://github.com/hidehisaakiyama/rcssmonitor-web/actions/runs/47508123513 の 1 回目) でも、同じ形で落ちた (2 回目。動かし直すと通った)。
    - → 2026-12-05 に原因がわかり、直した (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/62 、計画書 [`2026-12-05-00_figure-motion.md`](plan/2026-12-05-00_figure-motion.md) §10)。擬似サーバがフレームを 200 ms ごとに送っていたので、1 ステップ (100 ms) に 1 サイクル進む時計が毎回最新のフレームに追いつき、2 サイクル遅れで描くのは接続した直後だけだった。テストはその間を捉えたときだけ通っていた。間隔を 100 ms にし、描くたびに遅れを数える形にした。前の「one cycle behind」の Chromium の揺らぎ (上の 2 つの項目) も、同じ 200 ms の間隔によるものだったかもしれない (確かめていない)。
  - 抑える案: CI のときだけ、失敗したテストを 1 回やり直す (Playwright の `retries`)。ただし本当の失敗も隠れやすくなるので、先に原因を調べる。
  - 動かし直しの手間は、CI の高速化の計画 RMW-04 ([`2026-12-04-00_ci-speedup.md`](plan/2026-12-04-00_ci-speedup.md)) で減らす。E2E テストをブラウザごとのジョブに分け、落ちたブラウザのジョブだけを動かし直せるようにする。揺らぎの原因を調べることと `retries` は、その計画の対象外。
- [ ] E2E テストを詰めて、CI をさらに短くする。計画 RMW-04 の後、E2E テストはブラウザごとに 1.7〜2.7 分で、縮むのは 1 分未満の見込みなので、見送った (計画書 [`2026-12-04-00_ci-speedup.md`](plan/2026-12-04-00_ci-speedup.md) 4.3、D5)。案は次のとおり。
  - 準備 (ページを開く、ログを読む、3D を開く) が同じ小さいテストを、1 つにまとめる。
  - ブラウザに依存しない 2D や UI のテスト (`settings`、`open-url`、`log-browser` など) を、Chromium だけで動かす。Firefox で確かめる範囲が減る。
  - 実時間を待つテスト (遅延ライブなど) の待ち時間を縮める。揺らぎやすくなるので、慎重に行う。
- [ ] 開発用の依存パッケージの脆弱性を直す。2026-12-04 に、計画 RMW-04 の CI の `npm ci` の出力で気づいた (前からの出力で、その計画では増えていない)。`npm audit` は 11 件 (moderate 9、high 1、critical 1) を挙げる。どれも開発用で、アプリに入るもの (three.js) ではないので、配布物には影響しない。どれも、メジャー版を上げずに直せる (計画書 [`2026-12-04-00_ci-speedup.md`](plan/2026-12-04-00_ci-speedup.md) §8)。
  - ESLint と typescript-eslint の周り (`minimatch` の DoS、moderate 9 件)。
  - `cross-spawn` (Windows でのコマンドの注入、critical)。ESLint などが間接に使う。
  - `ws` (自動の pong の応答でメモリを使い尽くす DoS、`>=8.0.0 <8.23.0`、high)。擬似サーバと E2E テストで使う。
  - 上げるときは、公開から 2 週間以上たった版を選ぶ (CLAUDE.md の設計の規則)。
  - Claude Code のサンドボックスの中で、Firefox の WebGL が毎回作れないこと (Unix ドメインソケットが止められている) とは別の問題。
  - → 2026-12-04 に、計画書 [`2026-12-04-01_dev-deps-audit.md`](plan/2026-12-04-01_dev-deps-audit.md) を作った。Phase 1 で、2 週間たった版で直せる 10 件を直す。cross-spawn は、直った版 (7.1.0〜7.1.2、2026-11-28〜29 公開) がまだ 2 週間たっていないので、Phase 2 (2026-12-14 以降) で直す (計画書 D1)。2026-12-04 に Phase 1 で、eslint 10.15.0、typescript-eslint 8.73.0、ws 8.23.0 に上げて 10 件を直し、`.npmrc` (`min-release-age=14`) を置いた (計画書 4.1.2)。`npm audit` は cross-spawn の 1 件だけになった。
- [ ] 依存パッケージの脆弱性に気づく仕組みを考える。今は、CI の `npm ci` の出力に `npm audit` の件数が出るだけで、CI は落ちない。案は、CI で `npm audit` を検査する (配布物に入る依存だけなら `npm audit --omit=dev`)、GitHub の Dependabot alerts を有効にする (2026-12-04 の時点で無効)。2026-12-04 に、脆弱性の計画で対象外にした (計画書 [`2026-12-04-01_dev-deps-audit.md`](plan/2026-12-04-01_dev-deps-audit.md) §8)。
- [ ] 依存パッケージを、公開から 2 週間たった新しい版にまとめて上げる。脆弱性の計画では、直すのに要るものだけを上げる (計画書 [`2026-12-04-01_dev-deps-audit.md`](plan/2026-12-04-01_dev-deps-audit.md) S3、§8)。`@playwright/test` を上げるときは、CI のイメージの版も同じコミットで上げる (`docs/release.md`)。

## 7. 対象外としたもの

今のところ対応しない。方針が変わったら「将来の拡張」に移す。

- インターネット越しの接続と TLS (`wss://`)。運用は localhost か LAN 内のサーバへの接続を想定する (開発計画 §1)。
- Qt 固有の機能 (Window Style、About Qt、終了、auto quit) (開発計画 §5 Phase 5)。
- PR のあるブランチで、同じコミットの CI を push と pull_request で 2 回動かしていること。並んで動くので、待ち時間は延びない (計画書 [`2026-12-04-00_ci-speedup.md`](plan/2026-12-04-00_ci-speedup.md) §8)。
- rcssmonitor 20.0.0 の機能のうち、次の 2 つ。2026-11-25 にユーザが決めた (rcssmonitor の総合の計画 U21。§4 を参照)。同じときに入れないと決めた W5 (審判の笛) は、将来また検討するので §3 に書いた。
  - W4 デスクトップから起動する (デスクトップエントリ)。Web 版にはない (総合の計画 F3)。
  - W6 画像と動画の出力 (総合の計画 F6)。
- ログの一覧 (W2) のうち、次のもの。2026-12-03 に決めた (計画書 [`2026-12-03-00_log-browser.md`](plan/2026-12-03-00_log-browser.md) §8)。
  - GitHub のトークンによる認証 (1 時間の上限を 60 回から 5000 回に上げられるが、トークンの保存が要る) と、非公開のリポジトリ。rcssmonitor も対象外。
  - ダウンロードしながらの再生、rcl (コマンドのログ) のダウンロード、出どころをまたいだ検索。rcssmonitor も対象外。
  - CORS を許さないサーバを読むための中継。読めない理由を出すだけにする (D2)。
- 修正前の rcssserver (develop の `7ca050e` より前) が書いた JSON rcg で、文字列に制御文字が入った行の読み直し。ライブでは制御文字をエスケープして読み直すが、JSON rcg では今までどおり、その行を警告して読み飛ばす。制御文字が入るのは、運用者が制御文字を含む文字列のサーバパラメータを与えたときなどに限られ、まれである。改行は 1 行 1 記録の行を割るので、読み直しても戻せない。2026-12-12 に決めた (計画書 [`2026-12-12-00_server-fixes-followup.md`](plan/2026-12-12-00_server-fixes-followup.md) S8、§8)。

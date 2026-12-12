# rcssserver で直った問題の記述を直す 計画

| 項目 | 内容 |
|---|---|
| 作成日 | 2026-12-12 |
| 最終更新日 | 2026-12-12 |
| 対象 | develop (`cdc8a11`。プレリリース 20.0.0-beta.8 の準備を取り込んだもの) |
| ブランチ | develop から切った `feature/server-fixes-followup` で、計画書と Phase 1 を作り、PR で develop に取り込む (D3) |
| 計画 ID | RMW-08 |
| 計画 Issue | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/73 |
| 関連 | 追従 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 (D4)。rcssserver の計画 SRV-03 の計画書 https://github.com/rcsoccersim/rcssserver/blob/develop/docs/plan/2026-12-09-01_reported-issues.md (§2.2、§4.4) と計画 Issue https://github.com/rcsoccersim/rcssserver/issues/170 。報告した Issue https://github.com/rcsoccersim/rcssserver/issues/157 、https://github.com/rcsoccersim/rcssserver/issues/158 、https://github.com/rcsoccersim/rcssserver/issues/159 、https://github.com/rcsoccersim/rcssserver/issues/160 。修正の PR https://github.com/rcsoccersim/rcssserver/pull/174 。[`docs/todo.md`](../todo.md) §5 の 2 つ目の項目。開発計画 [`2026-11-07-00_development.md`](2026-11-07-00_development.md) §6 (asio 版サーバで見つかった問題) と §9 の Phase 4 (読み直しを入れた記録) |

## Phase と Issue

| Phase | 内容 | 実装の記録 | Issue |
|---|---|---|---|
| 1 | `docs/protocol.md`、ソースのコメント、単体テスト、`docs/todo.md` を、rcssserver の修正に合わせて直す。`parseJson()` の読み直しは残す (§4.1。D1、S1〜S10) | 4.1.2 (2026-12-12) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/73 |

## 1. 目的と方針

### 目的

rcssserver の計画 SRV-03 で、このリポジトリから報告した問題のうち 3 件が直り、2026-12-11 に rcssserver の develop に取り込まれた。待ち受けのアドレスの要望は見送られた。`docs/protocol.md` などには、直る前の問題が、今のサーバの振る舞いとして書いてある。これを修正後の振る舞いに合わせて直し、追従 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 を片付ける。

### 方針

- **修正前のサーバも相手にする:** 修正は rcssserver 20.0.0 で出る予定で、まだリリースされていない。Web 版は修正前のサーバ (asio 版の作業ツリーや、develop の古いビルド) にもつなぐ。そのため、修正前のサーバのための処理 (`parseJson()` の読み直しと、カードの背番号の検査) は残す (D1、S5)。文書にも、修正前の振る舞いを「修正前のサーバ」の振る舞いとして残す (S2)。
- **振る舞いは変えない:** 変えるのは、文書、ソースのコメント、単体テストだけにする。アプリの振る舞いは変えない。

## 2. 現状

### 2.1 rcssserver (develop `1f39e48`)

- PR https://github.com/rcsoccersim/rcssserver/pull/174 (`7ca050e`、2026-12-11) で、次の修正が develop に入った (計画 SRV-03 の Phase 1 と Phase 2)。
  - https://github.com/rcsoccersim/rcssserver/issues/157 : モニタのコマンドが値の範囲を確かめるようになった。`dispplayer`、`dispdiscard`、`dispcard` では side (1 か -1) と背番号 (1〜11) を、`dispfoul` では side (1、0、-1) を確かめる。範囲外の値には `(error illegal_command_form)` を返し、何もしない。`Stadium::getPlayer()` も、範囲外の背番号には `nullptr` を返す。修正前は、`dispcard` と `dispdiscard` が選手の配列の外を読んでいた (サーバが落ちうるし、相手のチームの選手を罰しうる)。`dispplayer` は、範囲外の値を応答なしで無視していた。
  - https://github.com/rcsoccersim/rcssserver/issues/158 : coach モードの `(change_player_type TEAM UNUM TYPE)` を受け付けるようになった。修正前は、いつも `(error illegal_command_form)` を返していた。
  - https://github.com/rcsoccersim/rcssserver/issues/159 : JSON モニタプロトコルと JSON rcg の書き出しが、すべて `json_quoted()` を使うようになった。`json_quoted()` は、文字列の `"`、`\`、制御文字 (U+0000〜U+001F) をエスケープする。あわせて、印字できる ASCII とタブ以外の文字を含むチームグラフィックを、`(error invalid_xpm_data)` で拒むようになった。
- https://github.com/rcsoccersim/rcssserver/issues/160 (待ち受けのアドレスを指定する要望) は見送られ、not planned で閉じた (SRV-03 の D5)。
- 修正は NEWS の 20.0.0 の節に書いてある。20.0.0 はまだリリースされていない。CMakeLists.txt の版は、修正の前も後も 19.0.0 なので、版の番号では修正の前後を区別できない。
- SRV-03 の調べ (その計画書の §2.2) によると、JSON の文字列に制御文字が入りうるのは、次の 2 つだけである。発言 (say) とチーム名は、サーバの字句解析で使える文字が限られている。
  - オンラインコーチが送るチームグラフィック
  - 運用者が与えた文字列のサーバパラメータ (例: `server::ws_allowed_origins`)
- SRV-03 は、このリポジトリでの追従を https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 にまとめた (その計画書の §4.4)。この Issue は、SRV-03 の 3 つの Phase の Issue (https://github.com/rcsoccersim/rcssserver/issues/171 〜 https://github.com/rcsoccersim/rcssserver/issues/173) に blocked by でつながっている。3 つとも閉じている。

### 2.2 Web 版 (develop `cdc8a11`)

- **`docs/protocol.md`:**
  - 冒頭の出典は「asio 版 rcssserver 19.x の作業ツリー (2026-11 時点)」になっている。
  - §1 (15 行目): 待ち受けのアドレスを指定するオプションはない、と書いてある。
  - §3.5: チームグラフィックに使える文字についての記述はない。
  - §3.6 (173 行目): 文字列でエスケープするのは `"` と `\` だけで、コーチの発言などに改行が入ると不正な JSON になる、と書いてある。発言を例にしたのは、SRV-03 の調べ (§2.1) と合わない。
  - §6 の表 (269〜270 行目): `dispdiscard` と `dispcard` の内容の欄が空になっている。
  - §6 の coach モードのコマンドの一覧に、`change_player_type` がない。
  - §6 の注意 (284 行目、286 行目): 背番号の範囲を検査しないので、範囲外の値はサーバを落としうる、と書いてある。`change_player_type` には届かない、とも書いてある。
- **`src/io/live/protocol.ts` の `parseJson()`:** `JSON.parse` に失敗したら、制御文字を `\u00XX` にエスケープして読み直す。コメントには「サーバは `"` と `\` だけをエスケープするので、たとえばコーチの改行が入ると不正な JSON になる」と書いてある。単体テスト `test/unit/live-protocol.test.ts` の「reads a message with control characters, which the server does not escape」が、この読み直しを確かめる。
- **`src/io/live/commands.ts` の `cardTargetError()`:** 送る前に、side と背番号 (1〜11) を確かめる。コメントには、サーバが背番号を確かめずに配列を引く、と書いてある。Web 版が送るのは `dispcard` だけで、`dispdiscard`、`dispplayer`、`change_player_type` は送らない。
- **`src/io/rcg-json.ts`:** JSON rcg を 1 行ずつ `JSON.parse` する。失敗した行は警告 (not a JSON record) を出して読み飛ばし、読み直さない。
- **`docs/todo.md` §5 の 2 つ目の項目:** 2026-12-06 に 4 件を報告したことが書いてある。
- **開発計画:** §6 に 3 件が「asio 版サーバで見つかった問題」として、§9 の Phase 4 に読み直しを入れたことが書いてある。
- **Issue:** https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 は、Project の Backlog にある。

## 3. 決定事項

### 3.1 ユーザの決定

| # | 決定 | 決めた日 |
|---|---|---|
| D1 | `parseJson()` で、制御文字をエスケープして読み直す処理を残す。修正前のサーバのため | 2026-12-12 (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 を確かめた後) |
| D2 | Phase は 1 つにする | 2026-12-12 (同上) |
| D3 | ブランチは develop から切った `feature/server-fixes-followup` の 1 本にする。計画書と Phase 1 を同じブランチで作り、PR を 1 つにする | 2026-12-12 (計画書の確認時) |
| D4 | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 を、この計画の計画 Issue のサブ Issue にし、Status を Backlog から Todo に移す。タイトル (`[SRV-03] Follow-up: ...`) は、SRV-03 の Issue として探せるよう変えない。Status は計画 Issue と同じに進める。取り込みの後、計画 Issue を閉じる前に閉じる | 2026-12-12 (計画書の確認時) |
| D5 | 計画 Issue は、総合の計画 RMW-01 の計画 Issue (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9) のサブ Issue にしない。デスクトップ版の移植に伴う作業ではないため | 2026-12-12 (計画書の確認時) |

### 3.2 設計上の判断 (Claude)

| # | 判断 | 理由 |
|---|---|---|
| S1 | 修正前のサーバは、版の番号ではなく、Issue とコミットで指す (rcssserver の develop の `7ca050e` より前)。修正は 20.0.0 で出る予定であることも書く | 修正の前後とも版が 19.0.0 なので、版の番号では区別できない (§2.1) |
| S2 | `docs/protocol.md` には、修正後の振る舞いを本文として書く。修正前の振る舞いも「修正前のサーバ」として残す | Web 版は修正前のサーバにもつなぐ。読み直しと背番号の検査を残す理由を、文書でも追えるようにする |
| S3 | サーバの仕様について新しくわかったことを `docs/protocol.md` に足す。足すのは、`dispplayer` と `dispfoul` の範囲の検査とその応答、`change_player_type` の形式と応答、チームグラフィックの `(error invalid_xpm_data)`、制御文字が入りうる文字列の 2 つ (チームグラフィックと文字列のサーバパラメータ)。「コーチの発言などに改行が入ると」の記述は直す | CLAUDE.md の「サーバの仕様について新しくわかったことは、`docs/protocol.md` に書く」。発言を例にした記述は、SRV-03 の調べと合わない |
| S4 | 待ち受けのアドレスの記述 (§1、15 行目) は変えない。要望が見送られたことと、その Issue の URL だけを書き足す | 振る舞いは変わっていない (https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 のコメント)。読む人が、要望の行方を追えるようにする |
| S5 | `cardTargetError()` の範囲の検査は残し、コメントだけを直す | 修正前のサーバは、範囲外の値で落ちうる。修正後のサーバでも、送る前に理由を出せる。rcssmonitor も、送る前に確かめている |
| S6 | `parseJson()` のコードは変えず、コメントだけを直す。修正前のサーバのための処理であることと、制御文字が入りうる所を書く (D1) | 読み直すのは `JSON.parse` が失敗したときだけなので、修正後のサーバからの通信は今までどおり 1 度で読める |
| S7 | 単体テストの名前を、修正前のサーバのものと読めるように直す。修正後のサーバの書き方 (制御文字をエスケープした文字列) を、警告なしで読むテストを足す | 修正後のサーバの通信を、読み直しを通らずに正しく読めることを確かめる |
| S8 | JSON rcg の読み込み (`src/io/rcg-json.ts`) には、読み直しを足さない (§8) | 修正前のサーバの JSON rcg で制御文字が入るのは、運用者が制御文字を含む文字列のサーバパラメータを与えたときなどに限られ、まれである。改行は 1 行 1 記録の行を割るので、読み直しても戻せない。今は、その行を警告して読み飛ばす |
| S9 | 開発計画の §6 と §9 は直さない。片付いたことは `docs/todo.md` §5 の項目に書き足す | 開発計画の書式は直さない (CLAUDE.md)。開発計画の記述は、当時の記録として残す |
| S10 | リリースノートには書かない | アプリの振る舞いは変わらない |

### 3.3 Phase の初めに決めること

- なし。

## 4. 設計

### 4.1 Phase 1: rcssserver で直った問題の記述を直す

#### 4.1.1 設計

- **`docs/protocol.md`:**
  - **冒頭:** 出典の箇条の後に、次の箇条を足す (S1)。
    - rcssserver で直った問題 (計画 SRV-03) についての記述 (§1 の待ち受け、§3.5、§3.6、§6) は、rcssserver の develop `1f39e48` (2026-12-11) で確かめた。
    - 修正は rcssserver 20.0.0 で出る予定 (NEWS)。
    - 「修正前のサーバ」は、develop の `7ca050e` より前のものを指す (版はどちらも 19.0.0)。
  - **§1 の待ち受け:** 「待ち受けアドレスを指定するオプションはない」の後に、要望 (https://github.com/rcsoccersim/rcssserver/issues/160) が見送られたことを書き足す (S4)。
  - **§3.5:** 修正後のサーバについて、次を足す (S3)。印字できる ASCII とタブ以外の文字を含むチームグラフィックは、`(error invalid_xpm_data)` で拒まれ、モニタには送られない。
  - **§3.6:** 1 つ目の箇条を、次の 3 つに書き換える。
    - 修正後のサーバは、文字列の `"`、`\`、制御文字 (U+0000〜U+001F) をエスケープする (`\b` `\f` `\n` `\r` `\t`。そのほかは `\u00XX`)。
    - 修正前のサーバは `"` と `\` だけをエスケープし、制御文字をそのまま出力するので、不正な JSON になる。制御文字が入りうるのは、オンラインコーチのチームグラフィックと、運用者が与えた文字列のサーバパラメータだけ。発言とチーム名は、使える文字が限られる (S3)。
    - Web 版は、ライブで解析に失敗したときに、制御文字をエスケープして読み直す (`src/io/live/protocol.ts` の `parseJson()`)。JSON rcg では読み直さない (S8)。
  - **§3.6 の 2 つ目の箇条 (UTF-8 として不正なバイト列):** 修正後のサーバも、文字列のサーバパラメータにある 0x80 以上のバイトはそのまま出力する、と書き足す。
  - **§6 の表:**
    - `dispfoul`: SIDE が 1、0、-1 のどれでもなければ、`(error illegal_command_form)` を返す (修正後)。
    - `dispplayer`: side が 1 か -1 でないとき、または背番号が 1〜11 でないときは、`(error illegal_command_form)` を返す (修正後)。修正前のサーバは、応答なしで無視する。
    - `dispdiscard` と `dispcard`: 範囲外の値には `(error illegal_command_form)` を返し、何もしない (修正後)。修正前のサーバについては、注意を参照。
  - **§6 の coach モードの一覧:** `(change_player_type TEAM UNUM TYPE)` を足す (S3)。
    - TEAM はチーム名、TYPE は選手の型の番号。
    - 応答は `(ok change_player_type TEAM UNUM TYPE)`、`(warning no_team_found)`、`(error out_of_range_player_type)`、`(warning no_such_player)` のどれか。
    - 修正前のサーバは、いつも `(error illegal_command_form)` を返す。
  - **§6 の注意:**
    - 284 行目を、次の趣旨に書き換える。修正前のサーバの `getPlayer()` は、背番号を検査せずに配列を引くので、範囲外の値はサーバを落としうる。修正後のサーバは拒むが、修正前のサーバのために、送る前に確かめる (Web 版は `cardTargetError()`)。
    - 286 行目を、次の趣旨に書き換える。修正前のサーバでは、比較文字列に `(` が欠けているため、`change_player_type` には届かない。
  - **行番号:** 書き換える箇所で示すサーバのソースの行番号は、`1f39e48` のものに直す。触れない箇所の行番号は変えない (冒頭に「行番号は調査時点のもの」とある)。
  - 3.4 の `(change_player_type l 3 5)` は、選手の型が変わったことをサーバが知らせる msg で、この修正とは関係がないので変えない。
- **`src/io/live/protocol.ts`:** `parseJson()` のコメントを、次の趣旨に直す (S6)。修正前のサーバ (rcsoccersim/rcssserver#159 の修正より前。develop の `7ca050e` より前) は、文字列の `"` と `\` だけをエスケープする。そのため、制御文字を含む文字列のサーバパラメータやチームグラフィックがあると、不正な JSON になる。修正後のサーバの通信は、1 度目の `JSON.parse` で読める。この計画書の D1 を指す。コードは変えない。
- **`src/io/live/commands.ts`:** `cardTargetError()` のコメントを、次の趣旨に直す (S5)。修正前のサーバ (rcsoccersim/rcssserver#157 の修正より前) は、背番号を確かめずに選手の配列を引くので、落ちうる。修正後のサーバは `(error illegal_command_form)` を返す。どちらの場合も、送る前に確かめる。コードは変えない。
- **`test/unit/live-protocol.test.ts` (S7):**
  - 「reads a message with control characters, which the server does not escape」の名前を、修正前のサーバのテストと読めるように直す (例: 「..., which servers before the fix do not escape」)。中身は変えない。
  - 修正後のサーバの書き方 (`\n`、`\t`、`\u0001` のようにエスケープした文字列) の msg を、警告なしで読み、元の文字に戻すテストを足す。
- **`docs/todo.md`:**
  - §5 の 2 つ目の項目に、次の 2 点を書き足す。
    - 2026-12-11 に、3 件 (https://github.com/rcsoccersim/rcssserver/issues/157 〜 https://github.com/rcsoccersim/rcssserver/issues/159) が rcssserver の develop で直り (`7ca050e`)、https://github.com/rcsoccersim/rcssserver/issues/160 が見送られたこと。
    - この計画で、`docs/protocol.md` などを直したこと。
  - §7 (対象外としたもの) に、JSON rcg の読み直しを足す (S8、§8)。

#### 4.1.2 実装 (2026-12-12)

- **`docs/protocol.md`:**
  - **冒頭:** 2 つの箇条を足した。1 つ目は、直った問題の記述を rcssserver の develop `1f39e48` で確かめたこと、修正が 20.0.0 で出る予定であること。2 つ目は、「修正前のサーバ」が `7ca050e` より前のサーバを指し、版の番号では区別できないこと (S1)。
  - **行番号:** 足したり直したりした行番号は `1f39e48` のものにした。同じ箇条や同じ表の行にある、ほかの行番号 (`server/stadium.cpp:1259-1302` など) は、調査時点のままにした。このことも冒頭に書いた。
  - **§1 の待ち受け:** 要望 (https://github.com/rcsoccersim/rcssserver/issues/160) が見送られたことを書き足した。行番号は `1f39e48` の `listen_tcp()` (93〜106 行) に直した。記述は変えていない (S4)。
  - **§3.5:** 修正後のサーバが、印字できる ASCII とタブ以外の文字を含むチームグラフィックを拒むことを足した。調べると、`(error invalid_xpm_data)` が返るのはオンラインコーチで、モニタには何も送られなかった。そのとおりに書いた。
  - **§3.6:** 1 つ目の箇条を 3 つに分けて書き換えた (修正後のサーバのエスケープ、修正前のサーバと制御文字が入りうる所、Web 版の読み直し)。「コーチの発言などに改行が入ると」の記述はなくした (S3)。2 つ目の箇条 (UTF-8 として不正なバイト列) に、修正後も 0x80 以上のバイトはそのまま出力され、入りうるのは文字列のサーバパラメータだけであることを書き足した。
  - **§6 の表:** `dispfoul`、`dispplayer`、`dispdiscard`、`dispcard` の欄に、修正後のサーバの範囲の検査と応答を足した。`dispplayer` の ANG の行番号は `1f39e48` のもの (473〜475 行) に直した。
  - **§6 の coach モードの一覧:** `change_player_type` の形式と、4 つの応答を足した。
  - **§6 の注意:** 背番号の検査と `change_player_type` の 2 つの箇条を、修正前のサーバのこととして書き換えた。検査の箇条では、確かめる値に SIDE も加え、相手のチームの選手を罰しうることも書いた。`change_player_type` の箇条には、Web 版がこれを送らないことを足した。
- **ソースのコメント:**
  - `parseJson()` (`src/io/live/protocol.ts`): 修正前のサーバのための処理であること、制御文字が入りうる所、修正後のサーバの通信は 1 度目の `JSON.parse` で読めることを書き、この計画書の D1 を指した (S6)。
  - `cardTargetError()` (`src/io/live/commands.ts`): 修正前と修正後のサーバの振る舞いを書き、どちらにも送る前に確かめることを書いた (S5)。
  - どちらも、コードは変えていない。
- **単体テスト (`test/unit/live-protocol.test.ts`):**
  - 読み直しのテストの名前を「reads a message with control characters, which servers before the fix do not escape」に直した。
  - 「reads a message with the control characters escaped, as the fixed server writes it」を足した。修正後のサーバのように `\n`、`\t`、`\u0001`、`\\` とエスケープした msg を読み、`kind` が `json`、警告が 0 件で、元の文字に戻ることを確かめる (S7)。
- **`docs/todo.md`:**
  - §5 の 2 つ目の項目に、2026-12-11 に 3 件が直り、待ち受けのアドレスの要望が見送られたこと、この計画で記述を直したことを書き足した。
  - §7 に、JSON rcg の読み直しを対象外にしたことを足した (S8)。
- **確かめたこと:**
  - `bash .tmp/check-all.sh` が通った: lint、format:check、typecheck、単体テスト (52 ファイル、638 件。1 件増えた)、build、build:single、Chromium の E2E テスト (101 件)。
  - Firefox はサンドボックスでは動かせないので、CI で確かめる。アプリの振る舞いは変えていない。

## 5. Phase

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | `docs/protocol.md` の冒頭、§1、§3.5、§3.6、§6 を、修正後のサーバに合わせて直す。`parseJson()` と `cardTargetError()` のコメントと、単体テストを直す。`docs/todo.md` の §5 と §7 を直す | `docs/protocol.md` に、修正前の問題を今の振る舞いとして書いた所が残っていない。`parseJson()` の読み直しと `cardTargetError()` の検査は残っている。修正後のサーバの書き方の文字列を、警告なしで読む単体テストが通る。手元の確認 (lint から Chromium の E2E テストまで) と、push と PR の CI が通る |

## 6. テスト

- **単体テスト (`test/unit/live-protocol.test.ts`):**
  - 名前を直したテストが、今までどおり通る。
  - 足したテストでは、修正後のサーバの書き方の msg を読み、`kind` が `json`、警告が 0 件で、エスケープが元の文字 (改行、タブ、U+0001) に戻ることを確かめる。
- **手元:** lint、format:check、typecheck、単体テスト、build、build:single、Chromium の E2E テストを通す (`bash .tmp/check-all.sh`)。Firefox は CI で確かめる。
- **修正後のサーバでの確かめ:** この計画では、修正後のサーバをビルドしてつなぐことはしない。サーバの振る舞いは、rcssserver の smoke test (`monitor_commands`、`json_strings`) が確かめている。アプリの振る舞いは変えない。

## 7. 変更するファイル (見込み)

- `docs/protocol.md`
- `src/io/live/protocol.ts` (コメント)
- `src/io/live/commands.ts` (コメント)
- `test/unit/live-protocol.test.ts`
- `docs/todo.md` (§5 と §7)
- この計画書

## 8. 対象外

- **JSON rcg の読み直し:** 修正前のサーバが書いた JSON rcg で、文字列に制御文字が入った行は、今までどおり警告して読み飛ばす (S8)。`docs/todo.md` §7 に書く。
- **開発計画の記述:** §6 と §9 は、当時の記録として直さない (S9)。

## 9. 記録

### 2026-12-12: 計画の作成

- https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 を確かめた。blocked by の 3 件 (https://github.com/rcsoccersim/rcssserver/issues/171 〜 https://github.com/rcsoccersim/rcssserver/issues/173) は閉じていた。修正は PR https://github.com/rcsoccersim/rcssserver/pull/174 で rcssserver の develop に入っていた (`7ca050e`)。develop (`1f39e48`) のコードで、3 件の修正を確かめた。JSON の書き出しには `std::quoted` が残っていないことも確かめた。`xpmholder.cpp` に残っている 2 か所のうち、`print()` は S 式の書き出しで使われ、`printEscaped()` は使われていない (§2.1)。
- ユーザが、`parseJson()` の読み直しを残すこと (D1) と、Phase を 1 つにすること (D2) を決めた。
- D3〜D5 は、案として書いた。計画書の確認で決める。
- この後: 計画書の確認を受け、計画 ID を振り、計画 Issue の案を示す。

### 2026-12-12: 計画の確定

- ユーザが計画書を確認し、D3〜D5 を案のとおりに決めた。計画 ID を RMW-08 にした。
- 計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/73 (ラベル `plan`) を作り、Project に加えた (Status は Todo)。Phase が 1 つなので、Phase のサブ Issue は作らず、計画 Issue が Phase 1 の Issue を兼ねる。総合の計画 RMW-01 のサブ Issue にはしない (D5)。
- https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 を計画 Issue のサブ Issue にし、Status を Backlog から Todo に移した。組み込んだことを、その Issue にコメントで書いた (D4)。
- Issue の本文の計画書の URL は、作業ブランチ (`feature/server-fixes-followup`) のパスで書いた。取り込んだ後に、develop のパスへ直す。
- この後: ユーザの確認を受けて、同じブランチで Phase 1 を始める。

### 2026-12-12: Phase 1 rcssserver で直った問題の記述を直す

- ユーザの確認を受けて、Phase 1 を始めた。計画 Issue と https://github.com/hidehisaakiyama/rcssmonitor-web/issues/72 の Status を In progress にした。
- `docs/protocol.md` の冒頭、§1 の待ち受け、§3.5、§3.6、§6 を、修正後のサーバに合わせて直した。修正前の振る舞いは「修正前のサーバ」として残した (4.1.2)。
- `parseJson()` と `cardTargetError()` のコメントを直した。コードは変えていない。読み直しの単体テストの名前を直し、修正後のサーバの書き方を読むテストを 1 件足した。
- `docs/todo.md` の §5 と §7 を直した。
- 手元の確認が通った (単体テスト 638 件、Chromium の E2E テスト 101 件)。
- この後: CI の結果を見て、ユーザに Phase 1 の確認を受ける。その後、PR で develop に取り込む。

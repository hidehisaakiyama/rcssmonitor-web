# 開発用の依存パッケージの脆弱性の修正 計画

| 項目 | 内容 |
|---|---|
| 作成日 | 2026-12-04 |
| 最終更新日 | 2026-12-04 |
| 対象 | develop (`5220fda`。計画 RMW-04 を取り込んだもの)。`package.json`、`package-lock.json`。npm 11.21.3 (Node 24.23.0) |
| ブランチ | 計画書は develop から切った `docs/dev-deps-audit-plan` で作り、PR で develop に取り込む。Phase 1 は develop から切った `feature/dev-deps-audit` で行い、PR で取り込む。Phase 2 は、2026-12-14 以降に develop から切った `feature/dev-deps-cross-spawn` で行い、PR で取り込む (D1) |
| 計画 ID | RMW-05 |
| 計画 Issue | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/47 |
| 関連 | [`docs/todo.md`](../todo.md) §6 (開発用の依存パッケージの脆弱性を直す)。計画 RMW-04 の計画書 [`2026-12-04-00_ci-speedup.md`](2026-12-04-00_ci-speedup.md) §8 と、記録「2026-12-04: 開発用の依存パッケージの脆弱性」(その計画の CI の `npm ci` の出力で気づいた)。総合の計画 RMW-01 の計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/9 (残りの 20.0.0-beta.7 の判断と W29 の前に行う。そのサブ Issue にはしない) |

## Phase と Issue

| Phase | 内容 | 実装の記録 | Issue |
|---|---|---|---|
| 1 | `.npmrc` で 2 週間の規則を npm に守らせ、2 週間たった版で 10 件を直す (§4.1。D1、D2、S1〜S6) | 4.1.2 (2026-12-04) | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/48 |
| 2 | 2026-12-14 以降に、cross-spawn を上げる (§4.2。D1、S7) | — | https://github.com/hidehisaakiyama/rcssmonitor-web/issues/49 |

## 1. 目的と方針

### 目的

`npm audit` が挙げる、開発用の依存パッケージの脆弱性 11 件 (critical 1、high 1、moderate 9) を直す。あわせて、依存パッケージを公開から 2 週間たった版だけで入れることを、npm の設定で守らせる。

### 方針

- **規則を曲げない:** 公開から 2 週間たった版だけを使う (CLAUDE.md の設計の規則)。間接の依存パッケージにも当てる。直った版がまだ 2 週間たっていない cross-spawn は、たつのを待つ (D1)。
- **上げるのは要るものだけ:** 脆弱性を直すのに要るパッケージと、それに伴って変わるものだけを上げる (S3)。
- **配布物は変えない:** アプリの依存 (three.js) は変えない。ビルドの出力が、上げる前と同じであることを確かめる (§2.5)。

## 2. 現状

### 2.1 npm audit (develop `5220fda`、2026-12-04)

| パッケージ | 今の版 | 重さ | 依存 | 中身 |
|---|---|---|---|---|
| `cross-spawn` | 7.0.6 | critical | 間接 (eslint) | Windows でバッチファイルを起動するときのコマンドの注入 (GHSA-ghv9-86vm-4v8m)。二重引用符の前のバックスラッシュによる引数の注入 (GHSA-m6qr-m48x-3xhh)。`>=7.0.0 <7.1.0` |
| `ws` | 8.22.0 | high | 直接 | 自動の pong の応答をため込ませて、メモリを使い尽くさせる DoS (GHSA-37g9-w4hg-h9qr)。`>=8.0.0 <8.23.0` |
| `minimatch` | 10.2.6 | moderate | 間接 (eslint、`@eslint/config-array`、`@typescript-eslint/typescript-estree`) | パターンの展開による DoS (GHSA-g3hv-75wg-m249、`<11.0.1`)。`minimatch.escape()` の出力が、元の文字列と違うものに合う (GHSA-c859-jr93-m5j4、`<=11.0.7`) |
| `eslint` | 10.13.0 | moderate | 直接 | minimatch による (`10.0.0-alpha.0 - 10.14.0`) |
| `@eslint/config-array` | 0.23.5 | moderate | 間接 (eslint) | minimatch による (`0.23.0 - 0.23.5`) |
| `typescript-eslint` | 8.72.0 | moderate | 直接 | 下の 5 つによる (`<=8.72.2`) |
| `@typescript-eslint/` の 5 つ (`eslint-plugin`、`parser`、`type-utils`、`typescript-estree`、`utils`) | 8.72.0 | moderate | 間接 (typescript-eslint) | minimatch による (`6.16.0 - 8.72.2`) |

- どれも devDependency の側にある。npm audit は、どれも `npm audit fix` で直せる (`fixAvailable`) とする。

### 2.2 使っている所

- **ESLint と typescript-eslint:** `npm run lint` だけで使う。
- **cross-spawn:** ESLint が、`--init`、`--mcp`、`--inspect-config` のときに、npm や npx を起動するのに使う。`npm run lint` では使わない。脆弱性は Windows だけのもので、手元と CI は Linux。
- **ws:** 擬似サーバ (`tools/replay-server/replay-server.ts`) の WebSocket のサーバ。単体テスト (`test/unit/replay-server.test.ts`、`test/unit/live-client.test.ts`) と、ライブの E2E テスト (`live.spec.ts`、`view3d.spec.ts`、`open-url.spec.ts`) で使う。アプリはブラウザの WebSocket を使い、ws を含まない。
- **配布物:** アプリの依存は three.js だけで、npm audit は挙げていない。

### 2.3 直った版と公開日

2026-12-04 に、`npm view <名前> time` で調べた。2 週間たった版は、2026-11-20 までに出た版。

| パッケージ | 直った最初の版 | 2 週間たった版 | それより新しい版 |
|---|---|---|---|
| `eslint` | 10.15.0 (2026-11-13) | 10.15.0 | 10.16.0 (2026-11-27) |
| `@eslint/config-array` | 0.23.6 (2026-11-13) | 0.23.6 | 0.23.7 (2026-11-27) |
| `minimatch` | 11.0.8 (2026-11-11) | 11.0.9 (2026-11-16) | 11.0.10 (2026-11-30) |
| `typescript-eslint` と `@typescript-eslint/*` | 8.73.0 (2026-11-16) | 8.73.0 | 8.74.0 (2026-11-23) |
| `ws` | 8.23.0 (2026-11-12) | 8.23.0 | 8.23.1 (2026-11-27) |
| `cross-spawn` | 7.1.0 (2026-11-28) | なし | 7.1.1 (2026-11-28)、7.1.2 (2026-11-29)、8.0.0 (2026-11-29) |

- **範囲:** 直接の依存 (eslint、typescript-eslint、ws) は、`package.json` の今の範囲 (`^`) の中で直る。minimatch は 10 から 11 にメジャー版が上がるが、eslint 10.15.0 と `@eslint/config-array` 0.23.6 が求める範囲 (`^11.0.5`) の中で、`package.json` には現れない。この範囲には、脆弱な 11.0.5〜11.0.7 も入る。
- **typescript-eslint 8.73.0:** TypeScript の範囲は `>=4.8.4 <6.1.0` で、今の TypeScript 6.0.3 が入る。
- **cross-spawn の版の流れ** (GitHub のリリースノート):
  - 7.1.0 (2026-11-28 18:48 UTC): 上の 2 件を直した。
  - 7.1.1 (同 23:09 UTC): 7.1.0 の直しが当たらない書き方のコマンドで起きる、別のコマンドの注入 (GHSA-w3gc-668g-rf8f、high、Windows だけ) を直した。npm audit は、2026-12-04 の時点でこれを挙げていない。
  - 7.1.2 (2026-11-29 03:57 UTC): 7.1.0 からの退行 (PATH で見つけたバッチファイルが、`%~dp0` で自分のディレクトリを得られない) を直した。
  - 8.0.0 (2026-11-29): Node 22.13 以上、ES モジュールだけ。eslint 10.15.0 の範囲 (`^7.0.6`) の外。
  - → 7.1.2 を使う。依存は 7.0.6 と同じ (`which`、`path-key`、`shebang-command`)。2 週間たつのは 2026-12-13 の 12:57 (日本時間)。

### 2.4 試しの解決 (2026-12-04)

`package.json` と `package-lock.json` を `.tmp/` に写し、lock だけを解決した (`--package-lock-only`)。プロジェクトのファイルは変えていない。

- **2 週間たった版だけ:** eslint 10.15.0、typescript-eslint 8.73.0、ws 8.23.0 を名指しして入れると (`--before=2026-11-20` でも `--min-release-age=14` でも同じ)、19 個のパッケージが変わり (§4.1.1 の表)、npm audit は cross-spawn の 1 件だけになった。
- **素の `npm audit fix`:** 11 件を直すが、2 週間たっていない版を選んだ (eslint 10.16.0、`@eslint/config-array` 0.23.7、typescript-eslint 8.74.0、minimatch 11.0.10、ws 8.23.1、cross-spawn 7.1.2、`brace-expansion` 5.1.2、`ignore` 7.0.17)。
- **`.npmrc` と `npm audit fix`:** `.npmrc` に `min-release-age=14` を置いて `npm audit fix` を動かすと、名指しのときと同じ 19 個が変わり、cross-spawn が残った。ただし、`package.json` の範囲は上げなかった。
- **`npm ci`:** `.npmrc` (`min-release-age=14`) のもとでも、lock のとおりに入れた (2 週間たっていない版を含む lock で確かめた)。CI の `npm ci` は影響を受けない。
- **14 日未満の版を名指ししたとき:**
  - `npm install ws@8.23.1` は、`ETARGET` (`No matching version found for ws@8.23.1 with a date before ...`) の誤りで止まった。
  - `npm install eslint@10.16.0` は、誤りを出さずに、15 分たっても終わらなかった。詳しいログでは、名指しの版 (除かれて空になる) と、`@typescript-eslint/eslint-plugin` の peer 依存が求める版 (10.15.0) との置き換えを、交互に繰り返していた (60 秒で 3422 回)。npm の文書は、この場合は誤りを出すとしているので、npm 11.21.3 の不具合と見ている。
- **npm の版:** `min-release-age` は、手元の npm 11.21.3 (Node 24.23.0) と 11.19.1 (Node 24.22.2) の文書にある。CI は、`.nvmrc` (`24`) の Node を `actions/setup-node` で入れる。

### 2.5 ビルドの出力

`npm run build` と `npm run build:single` を 2 回動かすと、出力の 6 個のファイル (`dist/` と `dist-single/`) が、バイトまで同じだった。上げる前と後で出力を比べれば、配布物が変わらないことを確かめられる。

## 3. 決定事項

### 3.1 ユーザの決定

| # | 決定 | 決めた日 |
|---|---|---|
| D1 | Phase を 2 つに分ける。Phase 1 で、2 週間たった版で直せる 10 件を直し、develop に取り込む。Phase 2 で、cross-spawn を 7.1.2 に上げる。7.1.2 の公開から 2 週間たった 2026-12-14 以降に、別のブランチで行う。2 週間の規則の例外にはしない | 2026-12-04 (計画の作成時) |
| D2 | プロジェクトの直下に `.npmrc` を置き、`min-release-age=14` で、2 週間の規則を npm に守らせる (Phase 1) | 2026-12-04 (計画の作成時) |

### 3.2 設計上の判断 (Claude)

| # | 判断 | 理由 |
|---|---|---|
| S1 | 直接の依存 (eslint、typescript-eslint、ws) は、`npm install <名前>@<版>` で版を名指しして上げ、`package.json` の範囲の下限を直った版にする (`^10.15.0`、`^8.73.0`、`^8.23.0`) | lock なしで入れても、脆弱な版を選ばない。`npm audit fix` は lock だけを変え、範囲を上げない (§2.4) |
| S2 | 間接の依存 (minimatch、`@eslint/config-array`、cross-spawn) は、`overrides` を使わず、lock で版を決める | 親の範囲の中で、直った版を選べる。`overrides` は、親が上げた後に外し忘れやすい |
| S3 | 上げるのは、脆弱性を直すのに要るパッケージと、それに伴って変わるものだけにする | 変化を小さくし、何が変わったかを追いやすくする。依存パッケージの一斉の更新は別の作業 (§8) |
| S4 | 名指しする版は、§2.3 の「2 週間たった版」に固める。Phase を始める日に、より新しい版が 2 週間たっていても上げない。間接の依存は、その日に `.npmrc` のもとで npm が選ぶ版にし、変わったものを記録する | 名指しする版が、始める日で変わらない。間接の依存は、規則の中で npm に任せる |
| S5 | ws 8.23.0 で入った `maxPendingAutoPongs` (ため込む自動の pong の上限。超えると接続を切る) は、擬似サーバで設定しない | 既定で 60 に制限される (ws の文書)。擬似サーバは、手元や LAN で使う開発用の道具 |
| S6 | 依存パッケージの上げ方を、`docs/release.md` の新しい節に書く。README の Development に、`.npmrc` のことを 1 文で書く | `.npmrc` の働きと、14 日未満の版を名指ししたときの振る舞い (§2.4) を知らないと、npm が終わらない理由がわからない |
| S7 | Phase 2 では、`npm update cross-spawn` で cross-spawn だけを上げる | cross-spawn は間接の依存なので、`npm install cross-spawn@<版>` は直接の依存に加えてしまう。eslint の範囲 (`^7.0.6`) の中で、`.npmrc` のもとで 2 週間たった最も新しい版を選ぶ |

### 3.3 Phase の初めに決めること

- **Phase 1:** 新しい ESLint と typescript-eslint で、lint に新しい指摘が出たときの扱い。出たら、指摘と直し方の案をユーザに示して決める。ソースを直すと、ビルドの出力が上げる前と同じにならないことがある。→ 新しい指摘は出なかった (4.1.2)。
- **Phase 2:** cross-spawn の版。7.1.2 の後に 7.1 系の新しい版が出て、2 週間たっていれば、その中身を見て決める。

## 4. 設計

### 4.1 Phase 1: `.npmrc` と、2 週間たった版での直し

#### 4.1.1 設計

- **`.npmrc`** (D2、新しく置く):

  ```ini
  # Install only versions published at least 14 days ago, transitive dependencies included.
  # npm ci installs package-lock.json as it is, so it is not affected.
  min-release-age=14
  ```

- **上げ方** (S1、S4): `.npmrc` を置いてから、`npm install eslint@10.15.0 typescript-eslint@8.73.0 ws@8.23.0`。
- **変わる見込み** (§2.4。すべて開発用で、three.js は変わらない):

  | パッケージ | 今 | 後 |
  |---|---|---|
  | `eslint` (直接) | 10.13.0 | 10.15.0 |
  | `typescript-eslint` (直接) | 8.72.0 | 8.73.0 |
  | `ws` (直接) | 8.22.0 | 8.23.0 |
  | `@typescript-eslint/` の 10 個 (`eslint-plugin`、`parser`、`project-service`、`scope-manager`、`tsconfig-utils`、`type-utils`、`types`、`typescript-estree`、`utils`、`visitor-keys`) | 8.72.0 | 8.73.0 |
  | `@eslint/config-array` | 0.23.5 | 0.23.6 |
  | `minimatch` | 10.2.6 | 11.0.9 |
  | `brace-expansion` | 5.0.12 | 5.0.13 |
  | `semver` | 7.8.5 | 7.8.6 |
  | `ignore` (`@typescript-eslint/eslint-plugin` の下) | 7.0.14 | 7.0.16 |
  | `@isaacs/nonrecursive-glob-match` (新しく入る。minimatch 11 の依存。BlueOak-1.0.0。2026-11-05 公開) | — | 1.1.0 |

- **擬似サーバ** (S5): 変えない。
- **`docs/release.md`** (S6): 「依存パッケージ」の節を足す。
  - `.npmrc` の `min-release-age=14` で、`npm install` や `npm audit fix` は、公開から 14 日たった版だけを選ぶ (間接の依存も)。`npm ci` は lock のとおりに入れ、影響しない。
  - 直接の依存を上げるときは、版を名指しする (`npm install <名前>@<版>`)。`package.json` の範囲の下限も上がる。
  - 14 日未満の版を名指しすると、誤り (`ETARGET`) で止まるか、peer 依存が絡むと終わらないことがある (§2.4)。
  - 14 日未満の版がどうしても要るときは、ユーザが決め、そのコマンドだけ `--min-release-age=0` を付ける。
  - `@playwright/test` を上げるときは、CI のイメージの版も同じコミットで上げる (今の「ブランチ」の節にある記述を指す)。
- **README** (S6): Development に、`.npmrc` が 14 日たった版だけを選ばせることと、`docs/release.md` への案内を 1 文で書く。
- **`docs/todo.md`:** §6 の項目に、Phase 1 で 10 件を直し、cross-spawn が Phase 2 に残ることを書き足す。
- **確かめること:**
  - `npm audit` が cross-spawn の 1 件だけになる。
  - lint に新しい指摘が出ない (出たら §3.3)。
  - 単体テスト (擬似サーバを含む) と、Chromium の E2E テスト (ライブを含む) が通る。
  - build と build:single の出力が、上げる前と同じ (§2.5)。
  - `package-lock.json` の変化を、上の表と比べる。違えば記録する (S4)。

#### 4.1.2 実装 (2026-12-04)

- **`.npmrc`:** 設計 (4.1.1) のとおりに置いた。`npm config get min-release-age` が `14` を返し、npm がプロジェクトの設定として読むことを確かめた。
- **上げ方:** `npm install eslint@10.15.0 typescript-eslint@8.73.0 ws@8.23.0`。3 秒で終わり、1 個を加え、18 個を変えた。
- **変わったパッケージ:** 4.1.1 の表のとおりの 19 個で、ほかは変わらなかった。すべて開発用で、three.js は変わらない。
  - 公開日をレジストリで確かめた。いちばん新しいのは `ignore` 7.0.16 (2026-11-17) で、公開から 17.3 日。ほかは `@typescript-eslint/*` 8.73.0 と typescript-eslint 8.73.0 (2026-11-16、17.9 日)、minimatch 11.0.9 (2026-11-16、17.7 日)、ws 8.23.0 (2026-11-12)、eslint 10.15.0 と `@eslint/config-array` 0.23.6 (2026-11-13)、`brace-expansion` 5.0.13 (2026-11-11)、`@isaacs/nonrecursive-glob-match` 1.1.0 (2026-11-05)、`semver` 7.8.6 (2026-11-02)。
- **`package.json`:** 範囲の下限だけが変わった (eslint `^10.13.0` → `^10.15.0`、typescript-eslint `^8.72.0` → `^8.73.0`、ws `^8.22.0` → `^8.23.0`)。
- **`npm audit`:** 11 件 (moderate 9、high 1、critical 1) から、cross-spawn の 1 件 (critical) だけになった。
- **`npm update` と `.npmrc`:** `docs/release.md` に書くため、写しの lock で `npm update cross-spawn` を試した。`.npmrc` のもとでは何も変わらず (7.1.x はまだ 14 日たっていない)、`--min-release-age=0` を付けると cross-spawn だけが 7.0.6 から 7.1.2 になった。`npm update` も規則に従う。Phase 2 の lock の変化が cross-spawn だけという見込み (4.2.1) とも合う。
- **`docs/release.md`:** 「依存パッケージ」の節を足した (S6)。2 週間の規則と `.npmrc`、`npm ci` が影響を受けないこと、版を名指しして上げること、14 日未満の版を名指ししたときの振る舞い (§2.4)、急ぎのときに `--min-release-age=0` で外すこと (ユーザが決める)、上げた後に確かめること、`@playwright/test` とイメージの版。
- **README:** Development に、`.npmrc` が 14 日たった版だけを選ばせることと、`npm ci` は lock のとおりに入れること、上げ方は `docs/release.md` にあることを書いた (S6)。
- **擬似サーバ:** 変えていない (S5)。
- **`docs/todo.md`:** §6 の脆弱性の項目に Phase 1 の結果を書いた。CI の揺らぎの項目に、計画書を取り込んだ後の develop の CI で落ちた Firefox のテスト (3D の人型を開いたままのログの読み込みが、5 秒のうちに終わらなかった) を書き足した。WebGL の揺らぎとは別のもので、このテストでは初めて。
- **コミットの前に確かめたこと:**
  - lint (新しい指摘はなかった)、format:check、typecheck、単体テスト (44 ファイル 553 件。擬似サーバの `replay-server.test.ts`、`live-client.test.ts` を含む)、build、build:single が通った。
  - Chromium の E2E テスト (100 件。ライブを含む) が通った (22 秒)。
  - build と build:single の出力の 6 個のファイル (`dist/` と `dist-single/`) が、上げる前とバイトまで同じだった (§2.5)。
  - Firefox の E2E テストは、CI で確かめる。

### 4.2 Phase 2: cross-spawn を上げる

#### 4.2.1 設計

- **始める日:** 2026-12-14 以降 (D1)。develop から切った `feature/dev-deps-cross-spawn` で行う。
- **上げ方** (S7): `npm update cross-spawn`。7.1.2 の見込み (§3.3)。
- **変わる見込み:** `package-lock.json` の cross-spawn だけ。依存は 7.0.6 と同じ (§2.3)。`package.json` は変わらない。
- **`docs/todo.md`:** §6 の項目を片付けた (`[x]`) にする。
- **確かめること:**
  - `npm audit` が 0 件になる。
  - lint (ふだんの lint は cross-spawn を使わない)、単体テスト、Chromium の E2E テストが通る。
  - build と build:single の出力が、上げる前と同じ。

## 5. Phase

| # | 作業 | 完了条件 |
|---|---|---|
| 1 | `.npmrc` (`min-release-age=14`) を置く。eslint、typescript-eslint、ws を、2 週間たった直った版に上げる。`docs/release.md` と README に上げ方を書く | `npm audit` が cross-spawn の 1 件だけになる。手元の確認 (lint から Chromium の E2E テストまで) と、push と PR の CI が通る。ビルドの出力が上げる前と同じ。変わったパッケージと版を計画書に記録する |
| 2 | 2026-12-14 以降に、cross-spawn を 7.1.2 (の見込み) に上げる | `npm audit` が 0 件になる。手元の確認と、push と PR の CI が通る。ビルドの出力が上げる前と同じ |

## 6. テスト

- テストのコードは変えない。上げたパッケージで、今のテストが通ることを確かめる。
- **手元:**
  - lint、format:check、typecheck、単体テスト、build、build:single、Chromium の E2E テストを通す。
  - Firefox は、ユーザに `npm run test:e2e:firefox` を頼むか、CI で確かめる。
  - `npm audit` の件数を、上げる前と後で記録する。
  - 上げる前と後で、`dist/` と `dist-single/` のファイルのハッシュを比べる (§2.5)。
- **CI:** 各 Phase で、push と PR の実行が通ること。`npm ci` の出力の audit の件数も見る。

## 7. 変更するファイル (見込み)

- `.npmrc` (Phase 1。新しく置く)
- `package.json` (Phase 1)
- `package-lock.json` (Phase 1、2)
- `docs/release.md`、`README.md` (Phase 1)
- `docs/todo.md` (§6 の項目。Phase 1、2。対象外にしたもの)
- この計画書

## 8. 対象外

- **依存パッケージの一斉の更新** (S3): 2 週間たった新しい版があっても、脆弱性を直すのに要らないものは上げない。`@playwright/test` も上げない (上げるときは、CI のイメージの版も同じコミットで上げる。`docs/release.md`)。`docs/todo.md` §6 に書く。
- **脆弱性に気づく仕組み:** CI で `npm audit` を検査すること (たとえば、配布物に入る依存だけを `npm audit --omit=dev` で見る)、GitHub の Dependabot alerts (このリポジトリでは無効。2026-12-04 に確かめた)。今は、CI の `npm ci` の出力に件数が出るだけで、CI は落ちない。`docs/todo.md` §6 に書く。

## 9. 記録

### 2026-12-04: 計画の作成

- `npm audit` の 11 件と、直った版の公開日を調べた (§2.1〜§2.3)。cross-spawn は、直った版がどれも 2 週間たっていない。
- `package.json` と `package-lock.json` の写しで、2 週間たった版だけで解決すると 10 件が直り、cross-spawn だけが残ることを確かめた。`min-release-age` のもとでの `npm audit fix`、`npm ci`、14 日未満の版の名指しの振る舞いも確かめた (§2.4)。
- ビルドの出力が、2 回のビルドでバイトまで同じであることを確かめた (§2.5)。
- ユーザが、Phase を 2 つに分けること (D1) と、`.npmrc` を置くこと (D2) を決めた。
- `docs/todo.md` §6 の項目にこの計画書を書き足し、対象外にした 2 つ (§8) を書いた。その項目の ESLint の周りの件数 (moderate 8 件) は、内訳を足すと 11 件にならないので、9 件に直した。
- この後: 計画書の確認を受け、計画 ID を振り、計画 Issue と Phase のサブ Issue の案を示す。

### 2026-12-04: 計画の確定

- ユーザが計画書を確認した。計画 ID を RMW-05 にした。
- 計画 Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/47 (ラベル `plan`) と、Phase のサブ Issue https://github.com/hidehisaakiyama/rcssmonitor-web/issues/48 (Phase 1)、https://github.com/hidehisaakiyama/rcssmonitor-web/issues/49 (Phase 2) を作り、Project に加えた。総合の計画 RMW-01 のサブ Issue にはしない。
- Issue の本文の計画書の URL は、作業ブランチ (`docs/dev-deps-audit-plan`) のパスで書いた。取り込んだ後に、develop のパスへ直す。
- この後: 計画書を PR で develop に取り込む。その後、ユーザの確認を受けて、develop から切った `feature/dev-deps-audit` で Phase 1 を始める。

### 2026-12-04: Phase 1 `.npmrc` と、2 週間たった版での直し

- `.npmrc` に `min-release-age=14` を置き、eslint を 10.15.0 に、typescript-eslint を 8.73.0 に、ws を 8.23.0 に上げた (4.1.2)。変わったパッケージは見込みどおりの 19 個で、どれも公開から 17 日以上たっていた。`npm audit` は、11 件から cross-spawn の 1 件だけになった。
- `docs/release.md` に依存パッケージの上げ方を、README に `.npmrc` のことを書いた。
- `docs/todo.md` §6 に、Phase 1 の結果と、計画書を取り込んだ後の develop の CI で落ちた Firefox のテスト (新しい揺らぎ) を書いた。
- 確かめたこと: lint、format:check、typecheck、単体テスト 553 件、2 つのビルド、Chromium の E2E テスト 100 件。ビルドの出力は、上げる前とバイトまで同じだった。
- この後: プッシュして CI を確かめる (Firefox の E2E テストを含む)。ユーザの確認を受けて Phase 1 を閉じ、`feature/dev-deps-audit` を PR で develop に取り込む。Phase 2 は、2026-12-14 以降に `feature/dev-deps-cross-spawn` で行う。

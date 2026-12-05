# リリース手順

タグ `vX.Y.Z` を push すると、GitHub Actions (`.github/workflows/release.yml`) が次を行う。

版のメジャーは rcssserver にそろえる (asio 版の rcssserver は 20 として出る予定なので 20)。正式版の前のベータは `20.0.0-beta.1`、`20.0.0-beta.2` のように付ける。タグに `-` が入る版は、GitHub のリリースに Pre-release の印が付く。Pages はベータでも更新する。

1. CI と同じ確認 (lint、型検査、単体テスト、2 種類のビルド、E2E テスト)。タグと `package.json` の版が違うとき、タグが main にないときは止まる。
2. GitHub のリリースを作り、次の 2 つを添付する。
   - `rcssmonitor-web-vX.Y.Z.html`: 単一 HTML。ダウンロードして file:// で開く (LAN 内のサーバに接続できる)
   - `rcssmonitor-web-vX.Y.Z-dist.zip`: 分割ビルド (`dist/`)。自分の Web サーバに置く場合に使う
3. 分割ビルドを GitHub Pages に公開する。

リリースノートは `docs/release-notes/vX.Y.Z.md` があればそれを使い、なければ GitHub が自動で作る。

## ブランチ

| ブランチ | 内容 |
|---|---|
| `main` | リリースした状態。タグは main に付ける。リポジトリの既定のブランチ |
| `develop` | 開発の取り込み先。次のリリースに入れるものを集める |
| `feature/*` | 機能ごとの作業 (例 `feature/3d-view`)。develop から切り、develop に取り込む |
| `hotfix/*` | リリース済みの版の急ぎの修正 (例 ベータの `beta.2`)。main から切り、main に取り込む。その後に main を develop に取り込む |

- `feature/*` を develop に、`hotfix/*` を main に取り込むときは、内容が機能のまとまりとして適切なら Squash Merge を使う。作業の段階ごとのコミットを残したいときは、通常の merge (マージコミットを作る) にする。
- main と develop のあいだの取り込み (リリースのための develop → main、hotfix の後の main → develop) は、通常の merge で行う。Squash Merge にすると、取り込んだ側の履歴が元のブランチとつながらず、次に取り込むときに同じ変更がぶつかることがあるため。
- CI は main、develop、`feature/**`、`hotfix/**` への push と、PR で動く。手でも動かせる (Actions の画面か `gh workflow run ci.yml --ref <ブランチ>`)。手で動かすときは、E2E テストのワーカーの数を選べる (`-f workers=3` など)。
- CI のジョブは 3 つで、並べて動く。ブラウザを使わない確認 (`check`) と、ブラウザごとの E2E テスト (`e2e (chromium)`、`e2e (firefox)`)。片方のブラウザが落ちたときは、そのジョブだけを動かし直せる。
- E2E のジョブは、Playwright のコンテナ (`mcr.microsoft.com/playwright:v<版>-resolute`) の中で動かす。ブラウザと、それが要るパッケージは、イメージに入っている。`@playwright/test` を上げるときは、`.github/workflows/ci.yml` のイメージの版も、同じコミットで上げる。版が違うと、E2E のジョブはテストの前に止まる。Release ワークフローは、今までどおり runner にブラウザを入れて動かす。
- GitHub で PR を作るときは、宛先が既定で main になる。feature ブランチの PR は develop に向ける。

## 依存パッケージ

- 依存パッケージは、公開から 2 週間 (14 日) たった版だけを使う。プロジェクトの直下の `.npmrc` の `min-release-age=14` で、`npm install`、`npm update`、`npm audit fix` は、間接の依存も含めて、14 日たった版だけを選ぶ。
- `npm ci` は `package-lock.json` のとおりに入れるので、この設定の影響を受けない。CI も同じ。
- 直接の依存を上げるときは、版を名指しする (`npm install <名前>@<版>`)。`package.json` の範囲の下限も、その版に上がる。`npm audit fix` は lock だけを変え、範囲を上げない。
- 14 日たっていない版を名指しすると、`npm install` は `ETARGET` (`No matching version found for <名前>@<版> with a date before ...`) で止まる。ただし、その版がほかのパッケージの peer 依存にも当たるとき (eslint など) は、誤りを出さずに終わらないことがある (npm 11.21.3。計画書 `docs/plan/2026-12-04-01_dev-deps-audit.md` §2.4)。止まらないときは中断し、名指しした版の公開日を `npm view <名前> time` で確かめる。
- 14 日たっていない版がどうしても要るとき (急ぎの脆弱性の修正など) は、ユーザが決め、そのコマンドだけ `--min-release-age=0` を付ける。
- 上げた後は、`npm audit` の結果と、変わったパッケージと版を確かめる。
- `@playwright/test` を上げるときは、CI のイメージの版も同じコミットで上げる (上の「ブランチ」の節)。

## 初回だけ必要な設定 (GitHub の Web 画面)

1. Settings > Pages > Build and deployment の Source を「GitHub Actions」にする。
2. Settings > Environments > `github-pages` > Deployment branches and tags に、タグの規則 `v*` を加える。既定では main ブランチからの公開しか許されず、タグからの公開が拒否される。

## リポジトリを移したとき (rcsoccersim の Organization へ)

2026-12-05 の時点で、移すことは計画していない (リポジトリは個人の管理のままにする)。移すと決めたときのための手順として残す。

GitHub のドキュメント (Transferring a repository) によると、移しても次は保たれる。

- コミットとタグ、リリース、issue、スター。
- 古い URL (リポジトリやリリースのページ、`git clone` / `push`) から新しい URL への転送。ただし、元の場所 (hidehisaakiyama/rcssmonitor-web) に同じ名前のリポジトリやフォークを作ると、転送は消える。

一方、GitHub Pages は転送されない。`https://hidehisaakiyama.github.io/rcssmonitor-web/` は見られなくなり、新しい場所は `https://rcsoccersim.github.io/rcssmonitor-web/` になる。そのため、移した後に次を行う。

1. 移した先で、上の「初回だけ必要な設定」を確かめる (Pages と環境の設定が引き継がれるかは、ドキュメントに書かれていない)。Organization の Actions の制限 (使ってよいアクション、`GITHUB_TOKEN` の権限) も確かめる。
2. Actions の画面で Release ワークフローを手で実行し (Run workflow)、`tag` に最新のタグ (例 `v20.0.0-beta.1`) を入れる。そのタグの版をビルドし直して新しい Pages に公開し、リリースの添付ファイルを差し替える。
3. README と `docs/` の URL、About の「Source code」のリンク (`src/ui/dialogs/help-dialogs.ts` の `SOURCE_URL`) を新しい場所に書き換える。リリースノートの本文も、必要なら GitHub の画面で直す。
4. 手元のクローンの接続先を変える (`git remote set-url origin git@github.com:rcsoccersim/rcssmonitor-web.git`)。

すでにダウンロードされた単一 HTML はそのまま使える。その About のリンクは古い URL のままだが、転送で新しい場所に届く。

## 手順

1. develop から切ったリリースのブランチ `feature/release-X.Y.Z` で、`package.json` の版を上げる。develop と main には直接コミットしない。`feature/` の下にするのは、push で CI を動かすため (`release/*` では動かない)。急ぎの修正なら、main から切った `hotfix/*` で行う。

   ```sh
   npm version X.Y.Z --no-git-tag-version
   ```

2. `docs/release-notes/vX.Y.Z.md` を書く (英語)。`docs/parity.md` と README の状態を確かめる。正式版 (20.0.0) では、README のベータの注記を消す。
3. コミットして push し、CI が通るのを確かめる。取り込みは GitHub の PR で行う。
   - `feature/release-X.Y.Z` を develop に取り込む (Squash Merge)。develop の CI が通るのを確かめる。
   - develop を main に取り込む PR を作り、通常の merge (Create a merge commit) で取り込む。main の CI が通るのを確かめる。
   - `hotfix/*` のときは、main に取り込む PR を作る。その後に main を develop に取り込む PR を作る (どちらも通常の merge)。

4. main でタグを付けて push する。

   ```sh
   git tag -a vX.Y.Z -m "rcssmonitor-web X.Y.Z"
   git push origin vX.Y.Z
   ```

5. Actions の Release ワークフローが終わったら、リリースのページと Pages を確かめる。
   - 添付された単一 HTML を file:// で開き、ログを読み込めること。
   - Pages 版を開き、Help > About の版が新しいこと。

## 失敗したとき

- 確認の段階で失敗した場合は、直してコミットし、タグを付け直す (`git tag -d vX.Y.Z`、`git push origin :refs/tags/vX.Y.Z` の後に手順 4)。
- リリースだけ作られて Pages の公開が失敗した場合 (上の初回の設定が足りないなど) は、設定を直してから、Release ワークフローを手で実行する (`tag` にそのタグ)。リリースがすでにあるときは、作り直さずに添付ファイルだけを差し替える。

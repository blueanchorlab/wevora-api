# 发布前清单（维护者）

本文件是 v0.1.0 首发清单。仓库、SDK、MCP、mock、OpenAPI、测试与官网接入源码已完成；发布目标是 `https://github.com/blueanchorlab/wevora-api`。

## 0. 发布边界（先读）

- 本次发布的是**独立集成层**（Apache-2.0）。不要把它描述成“WeVora API 全部开源”或“引擎开源”；README 与官网必须保留“官方引擎和 Pro 闭源、订阅收费”的事实。
- 不要从 `products/wevora-api` 复制任何文件、DLL、密钥、日志、测试截图或 `.bak` 到这个仓库。本仓库的代码/数据必须保持自己独立来源。
- 官方产品的上游 WeFlow CC BY-NC-SA 授权问题、商业授权/clean-room 路线是**另一条 P0 工作流**，不能被这次 SDK 开源“解决”或掩盖。对上游的书面请求继续单独推进。
- 不声称腾讯/微信/WeFlow 作者背书，不称“官方微信 API”。品牌使用见 `TRADEMARK.md`。

## 1. GitHub：创建公开仓库

1. 发布目标：`blueanchorlab/wevora-api`。该账号用于独立开源身份；官网互链前确认该账号会长期维护，后续可考虑迁移到正式组织。
2. 把仓库的 About → Website 设为 `https://wevora.me/wevora-api/`；Description 建议：
   `Open SDK, MCP bridge, OpenAPI contract and synthetic mock for the local WeVora API (Apache-2.0).`
3. Topics 建议：`mcp`, `model-context-protocol`, `openapi`, `typescript-sdk`, `local-first`, `ai-agents`, `wechat`, `wevora`。不要加误导性的“全开源/腾讯官方”标签。
4. 启用 Issues、Discussions（可选）、**Private vulnerability reporting**；不要关闭 security advisories。设置分支保护，CI 必须通过。
5. 在本地独立目录执行（第一次 commit 前检查用户名/邮箱）：
   ```bash
   git init -b main
   git add .
   git commit -s -m "feat: initial open integration layer v0.1.0"
   git remote add origin git@github.com:blueanchorlab/wevora-api.git
   git push -u origin main
   ```
6. 发布前最后检查：
   - 用 `git ls-files` 核对只有本仓库自己的源码、测试、文档、配置与一张合成 demo PNG；
   - 本地运行 gitleaks 或 trufflehog 扫描整个仓库（含历史）；
   - 确认没有任何真实 token、私钥、`.env` 或真实聊天内容；`wevora_demo_token` 只应出现在 mock 与文档示例里。
   - CI 可加 secret scanning（如允许第三方 Action），或至少在每次 release 前本地跑一次。
7. 如果之前误推过密钥/数据：立即 rotate 再处理历史，不要只删最新提交。

## 2. Release 与官网链接

1. 在 GitHub Releases 发布 `v0.1.0`，链接官网下载页/使用问题入口。不要在此处放真实客户截图。
2. 把实际仓库 URL 写进官网源码的 `wevora-site/src/site-config.js` 的 `WEVORA_OPEN_SOURCE_REPO_URL`（见第 4 节）；未设置时页面会如实显示“开源仓库准备中”，不会给出假链接。
3. 确认 GitHub About Website、README UTM、官网链接互相一致。README 和快速开始中的 clone 地址必须保持为 `https://github.com/blueanchorlab/wevora-api.git`。
4. 官网/README 的对外口径：
   - 官网标题可用“开源集成层 / Open integration”；不要写“WeVora API 完全开源”。
   - 说明 SDK、MCP、OpenAPI、mock 在 Apache-2.0 下可自由使用/修改/分发；官方应用、本地引擎、Pro 功能与订阅另行收费。
   - “数据不上传”限定在连接器/官方应用自身；提醒 AI 客户端可能把工具结果交给模型提供商。
5. 建议发 2–3 篇真实可复现内容：离线 quickstart、MCP 接入、为什么只开源集成层与免费/Pro 边界。发布后再看 GitHub→官网 UTM 日志，不要买星/刷 fork。

## 3. npm 包（与 GitHub 同批或稍早）

首发包名 `wevora-agent-sdk` 与 `wevora-mcp` 在 2026-12-18 检查时未在 npm registry 占用；**先再次确认所有权/名称可取**。两个包版本均 `0.1.0`，`wevora-mcp` 精确依赖 `wevora-agent-sdk@0.1.0`。在发布前确认 `packages/*/LICENSE` 副本、README、`files` 列表与 package metadata（repository/homepage 可指向真实官方 GitHub/官网）。

```bash
npm ci
npm run build
npm test
npm run validate:openapi
npm pack --dry-run -w wevora-agent-sdk
npm pack --dry-run -w wevora-mcp

# 用 npm 的 trusted publishing/OIDC 或受保护的 NPM_TOKEN 登录，不要写进仓库
# 先发布 SDK，再发布依赖它的 MCP
npm publish -w wevora-agent-sdk --access public
npm publish -w wevora-mcp --access public
```

发布后从干净临时目录验证 `npx -y wevora-mcp@0.1.0`（配置有效 token 时才真正启动）与 `npm install wevora-agent-sdk`，再更新 README 的“目前从源码构建，npm 首次发布后可用”措辞和 npm 徽标（如加）。不要把 `.tgz` 提交进 Git。

## 4. 官网 wevora.me staging 改造（源码已落盘）

`wevora-site/` 已新增 `/open-source/` 页面源码、API 页入口、页脚入口、Vite 构建清单和离线单文件路由。**非空官方 GitHub URL 需在上线时设置**：

- 编辑 `wevora-site/src/site-config.js` 的 `WEVORA_OPEN_SOURCE_REPO_URL` 为真实仓库 URL；
- 重新 `pnpm build`、`pnpm build:offline`（或根 bundle 的 build:offline 命令）；
- 跑官网的 smoke/离线校验脚本并人工点开 GitHub 链接；
- 部署到现网前确认 CTA 的目标是官网官方 GitHub，链接可点击且不是 404；
- 在 Nginx 日志中观察带 `utm_source=github` 的 `/wevora-api/`、`/download/`、`/open-source/` 请求。官网是静态站，不引入第三方追踪脚本。

在 GitHub URL 为空时，页面明确显示“官方仓库正在准备公开，正式地址将以官网为准”，**不会渲染死链**；一旦设置 URL 并重新构建，`/open-source/`、API 页按钮与页脚入口自动显示真实 GitHub 链接。反向互链与 UTM 链接如下（已编码在源码中）：

| 位置 | 目标 | 用途 |
|---|---|---|
| README 第一屏“官网” | `https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=open_source` | 开源访客→官方产品页 |
| README 第一屏“官方下载” | `https://wevora.me/download/?utm_source=github&utm_medium=readme&utm_campaign=download` | 下载官方免费应用 |
| README“Pro 方案” | `https://wevora.me/wevora-api/?utm_source=github&utm_medium=readme&utm_campaign=pro#tier-title` | 查看订阅 |
| MCP Pro 提示 | `https://wevora.me/wevora-api/?utm_source=mcp&utm_medium=tool_error&utm_campaign=pro#tier-title` | 从真实工具错误到定价区 |
| 官网 `/open-source/` → GitHub | `<WEVORA_OPEN_SOURCE_REPO_URL>`（不带 UTM，GitHub 端看 Referrer） | 官网访客→源码 |
| 官网下载页/API 页→GitHub | 同上 | 下载/API 用户发现源码 |

**注意实际锚点**：WeVora API 页的价格区 id 是 `#tier-title`，不存在 `#pricing`（官网首页的 `/#pricing` 是客户端价格）。所有 UTM 参数放在 `?` 后，hash 放最后。

## 5. 发布后 48 小时与 8–12 周

- 48h：保证 issue 有回应；不承诺做不到的 SLA。观察是否有人误以为完整引擎开源，及时在 README 顶部解释。
- 1 周：检查入口链接、npm 安装、Windows/macOS 至少一位真实用户用官方 API + MCP 跑通；收集外部 issue/PR。
- 8–12 周：看 GitHub→官网 UTM 的访问/下载/Pro 付费转化；当前 Pro 仍保留 ¥8/21/79 的创始用户价，不以 Star 数代替收入。只有上游授权/clean-room 取得实质进展、且付费转化与维护可持续时，才讨论开放核心或 Team/OEM 套餐。
- 每周至少一次检查密钥/依赖安全、未授权冒名/转载链接；公开仓库永不接收真实聊天数据。

## 6. 验收命令（本地已通过）

```powershell
cd products/wevora-agent-kit
npm test                          # build + OpenAPI lint + mock/SDK/MCP tests
npm run test:live-mock            # 自包含 quickstart 演示
node scripts/validate-openapi.mjs
```

期望：OpenAPI `17 GET operations`；测试全通过（当前 23 项）；没有需要真实微信/token 的测试步骤。

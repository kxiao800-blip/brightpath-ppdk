# BrightPath PPDK 交接文档

> 用途：给接手本项目的新 AI 会话/新开发者提供完整上下文。
> 最后更新：2026-10-24 · 最新提交 `2d39ce3` · 飞书进展文档 revision 22

---

## 1. 项目是什么

BrightPath PPDK 是 PPDK USM（马来西亚特殊教育学校）的辅助学习平台原型，课程 CKS221/CSE341 Software Architecture and Design，Group 6。面向有学习障碍的特殊儿童：孩子用平板完成图片配对、听音选图、数一数、拼图四类练习，教师端负责绑定设备、分配练习、查看报告、自建内容。

**目标等级：商业级、可获奖。** 用户要求自主持续推进，不要反复询问下一步。

### 用户明确要求的工作规则（必须遵守）

1. 每完成一个功能：**跑测试 → 验收 → Git 提交 → 更新飞书**。
2. 飞书更新**必须追加到同一篇文档**，绝不新建：
   - 标题：《BrightPath PPDK 项目进展更新》
   - URL：https://xcnxtfm2zqt1.feishu.cn/docx/Qof7dZ6j7oWdg7xNMW0cbvPNncg
   - document_id：`Qof7dZ6j7oWdg7xNMW0cbvPNncg`
   - 使用 `lark-doc` skill 的 `docs +update --command append`，语言面向非技术组员，讲「能做什么」而非技术细节。
3. 每阶段验收通过后创建 Git 提交。
4. 开发截止 **2026-11-04**；用户本人负责开发；A1 书面报告由用户自理，不需要 AI 协助。

---

## 2. 当前状态（2026-10-24）

- 上传与部署代码：`c54fcfa feat: add authenticated picture uploads and prepare Vercel deployment`；验收记录与交接文档：`d6d8b48 docs: record private repository deployment and live upload acceptance`。
- 用户原有 `docs/IMAGE-PROMPTS.md` 未跟踪文件保留，未混入本次提交。
- 自动化测试：**27 个测试文件 / 239 个用例全部通过**；`typecheck`、`lint`、`build` 全绿。
- 线上地址：https://brightpath-ppdk.vercel.app；GitHub 私有仓库：https://github.com/kxiao800-blip/brightpath-ppdk。
- Vercel Hobby：`xk9/brightpath-ppdk`；`main` 已关联 GitHub 自动部署。
- 功能开发：M1–M10 全部完成（含 P1 拼图引擎），M11 交付项部分完成。
- 飞书进展已连续更新 11 期（revision 21）。
- 数据库已重新 seed，当前只有 Sunflower Class（SUN2026）与 Rainbow Class（RAIN2026）两个班级；Adi 有两条已验收成绩（Puzzle Time 18/18、Count with Me 4/4，均 `syncedFrom=OFFLINE_SYNC`，两项最好成绩均 3 星）。

### 剩余任务（按可执行性排序）

| 任务 | 状态 | 缺口 / 阻塞 |
| --- | --- | --- |
| T1.4 图库与来源清单 | 完成 | 69 张图（照片/3D/形状/字母/拼图）、`ATTRIBUTION.md` 已建、数据库与离线缓存已切换；证据 `docs/evidence/T1.4-gallery.md` |
| T11.2 提交说明 | 完成 | `docs/SUBMISSION.md`（1–2 页：分工表、凭据说明、部署/仓库 URL、要求逐项对照）；凭据扫描仅命中 `.env.example` 占位符；组员姓名/学号待与 A1 名单合并填写 |
| T9.1 离线测试证据 | 部分完成 | 桌面浏览器冷启动 + 补传已实测；要求 ×10 轮、Android/iPad 真机屏录未做 |
| T9.2 性能采样 | 部分完成 | 桌面 P95 数据已归档；真机采样未做 |
| T1.1 GitHub 私有仓库 | 完成 | 用户选择个人私有仓库以配合免费部署；GitHub CLI 已授权、代码已推送 |
| T1.6 部署 | 完成 | Vercel Hobby HTTPS 已上线，main 已关联 Git 自动部署 |
| T10.2 图片上传（Vercel Blob） | 完成 | Blob 已连接；上传、保存、分配与学生端读取通过线上验收 |
| T11.1 演示视频 | 受阻 | 部署地址已具备，仍需真实平板配合录制 |

**不依赖凭据的下一步建议**：只剩需要真机的 T9.1/T9.2/T11.1；可先把 A1 名单并入 `docs/SUBMISSION.md` 的分工表。

---

## 3. 技术栈与硬约束

- Next.js 15 App Router + React 19、Prisma 6、Neon Postgres、Tailwind v4、Vitest 5、Dexie 4。
- 部署目标：Vercel Hobby（免费）。
- **Neon 只能走 HTTP driver**：`@neondatabase/serverless` + `PrismaNeonHTTP`。本机网络 DPI 阻断 5432 端口的 PostgreSQL TLS。
  - 代价：**不支持交互式事务**。禁用 `$transaction`、`upsert`、嵌套 `create`（会报 `Transactions are not supported in HTTP mode`）、`updateMany`；一律 find + create/update。
  - 迁移不用 `prisma migrate dev`，用 `npm run db:setup`（`scripts/db-apply-migration.mjs`，幂等，遍历 `prisma/migrations`）。
- `DeviceBinding` 有手工 partial unique index `DeviceBinding_active_student_unique (studentId) WHERE status='ACTIVE'`（迁移 0002），schema.prisma 无法表达，**不要**在 schema 漂移中删除。
- 引擎核心三文件 `src/engines/dispatcher.ts`、`registry.ts`、`scoring.ts` 自 `8d49bc3` 起 **零 diff**，这是模块化的核心证据，新增引擎不得改它们。
- Service Worker **绝不缓存 `/api/*`**（v1 缓存优先曾毒化教师端数据），当前缓存名 `brightpath-shell-v3`。
- 解绑语义：服务端判定 unbound → 客户端 `wipeAfterUnbind()` 清会话、设备令牌、IndexedDB 全部离线数据（防共用平板串号）。因此**任何测试都不得删除种子学生的绑定**。

### Windows / PowerShell 5 注意事项

- PowerShell 5 不支持 `&&`，用 `;` 分隔命令。
- npm/npx 需用 `npm.cmd` / `npx.cmd`。
- 多行 git commit 消息用 here-string：`git commit -m @'...'@`。
- Node 直跑脚本用 `node --env-file=.env scripts/xxx.mjs`。

---

## 4. 目录与关键文件

```
src/app/
  bind/                 绑定流程 UI（班级码→头像墙→教师确认）
  api/                  所有路由处理器
  home/                 学生端：主页、进度页、activities/[assignmentId] 播放页
    activities/[assignmentId]/page.tsx     通用播放壳（引擎无关）
    activities/[assignmentId]/puzzle-board.tsx  通用拼图棋盘渲染器
  teacher/(dashboard)/  教师端：班级/学生/教师/内容/分配/报告
src/engines/            引擎契约与实现
  types.ts              契约、EngineView、EngineAnswer
  dispatcher.ts         调度器（禁止出现具体引擎名，零 diff）
  registry.ts           注册表（零 diff）
  scoring.ts            星级规则（零 diff）
  content.ts            活动→题目适配层
  pairing.ts / listen-pick.ts / counting.ts / puzzle.ts
  choice-base.ts        选择题共享状态机
  index.ts              唯一注册点
src/lib/
  db.ts                 Prisma + Neon HTTP 客户端
  jwt.ts / rbac.ts / auth.ts（services）
  services/binding.ts   绑定、会话解析、班级学生列表
  services/content.ts   内容创作/编辑/软删
  services/results.ts   结果提交（UUID 幂等、服务端算星）
  services/reports.ts   三层报告
  offline/cache.ts      Dexie 课程快照与资源
  offline/queue.ts      待上传结果队列
  offline/sync.ts       同步客户端（三触发 + 60s + 锁 + 退避）
  tts.ts                语音朗读层（与反馈音效零共享）
  feedback-audio.ts     答对/答错音效
prisma/schema.prisma    8 张表
prisma/seed.ts          虚构种子数据
public/sw.js            Service Worker
public/gallery/         自绘 SVG（25 张）
tests/unit、tests/integration、tests/helpers/load-env.ts
docs/                   PRD v1–v3、DEV-TASKS、evidence/
```

---

## 5. 数据与演示账号

种子账号（全部虚构，密码统一 `Test1234!`）：

| 角色 | 邮箱 |
| --- | --- |
| 管理员 | `admin@brightpath.test` |
| 教师 | `farah@brightpath.test` |
| 教师 | `tan@brightpath.test` |

班级与孩子：

- `SUN2026` Sunflower Class：Adi（cat）、Maya（fox）、Dani（panda）、Lisa（bunny）
- `RAIN2026` Rainbow Class：Ravi（lion）、Nana（owl）、Ben（frog）、Cinta（koala）

JWT：学生会话 12h（role=student，含 studentId+bindingId）；教师 8h（role=teacher|admin）。密钥 `.env` 的 `JWT_SECRET`。

内容包：配对 5、听音 2、计数 1、拼图 1，共 9 个包；`npm run db:seed` 会重建 64 条分配。

---

## 6. 常用命令

```powershell
npm.cmd run dev          # 开发
npm.cmd run build ; npm.cmd start   # 生产构建与启动
npm.cmd test             # 全量 239 例
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run db:setup     # 应用迁移（幂等）
npm.cmd run db:seed      # 重建种子数据
npx.cmd vitest run tests/integration/binding.test.ts   # 单套
```

环境变量见 `.env.example`：`DATABASE_URL`（pooler，443）、`DIRECT_URL`、`JWT_SECRET`。`.env` 已被 git 忽略，从未进入提交历史。

---

## 7. 已完成里程碑（提交对照）

| 提交 | 内容 |
| --- | --- |
| `054af5d` | M1 脚手架、Schema、迁移、种子、Neon HTTP、PWA spike |
| `684b3d5` | M3 绑定登录、JWT/RBAC、deviceToken 双写、绑定 UI |
| `dc4c05b` | M2 教师端布局、班级、学生档案、教师账户 |
| `8d49bc3` | M4 引擎框架 + 配对引擎（核心契约起点） |
| `22742f9` | M5 星星主页、徽章墙、庆祝反馈 |
| `acbfcf6` | M6 TTS、听音选图、计数、8 个预置包 |
| `0e53914` | M7 离线 PWA、队列、revision 感知同步 |
| `938cd63` | M8 分配、三层报告、双模式解绑、内容 CRUD |
| `f8e5bd8` | M9 安全矩阵、性能采样、可用性、模块化证据 |
| `132a9fd` / `dab8449` | M10 拼图引擎 + 创作测试与证据 |
| `817857b` | README |
| `9c78be7` | 测试隔离修复 + 离线冷启动证据 |

证据文件：`docs/evidence/T10.1-puzzle.md`、`T7-offline-cold-start.md`、`T9.2-performance.md`、`T9.3-usability-checklist.md`、`T9.4-security-matrix.md`、`T9.5-modularity.md`。

---

## 8. 重要教训与已知限制

1. **集成测试必须自建数据**。`binding.test.ts` 曾清理种子学生绑定，跑全量测试会让真实演示平板被判 unbound，触发本地数据清空，离线成绩丢失。现已改为自建班级/学生并在 `afterAll` 清理。新增测试一律遵守。
2. **离线深链不是设计入口**。断网直接打开 `/home/activities/...` 会被导航兜底到 `/`；应用约定始终从 `/` 进入。
3. **浏览器自动化限制**：browser_use 子代理只能点击/输入，不能拖拽，拼图拖拽路径未做自动化实测；点选路径已全量验证。
4. 本地浏览器曾把 Adi 绑定为 ACTIVE 测试设备；如复用该浏览器配置，不要清 localStorage / sessionStorage。
5. 飞书授权已完成（用户 Harry xiao，`ou_9df0d20cba9913e5139ab291cf2660bd`）；本地草稿目录 `draft_6c90a229_folder/` 已 gitignore。

---

## 9. 外部凭据与设备状态

1. **GitHub 已解除阻塞**：GitHub CLI 浏览器授权，无需再索要 PAT。账号 `kxiao800-blip`；个人私有仓库 `brightpath-ppdk`。
2. **Vercel / Blob 已解除阻塞**：Hobby 团队 `xk9`；项目 `brightpath-ppdk`；公开教学图片存储 `brightpath-images`。数据库连接和独立生产 JWT 均为服务端 Secret；Blob 令牌位于 Vercel 环境变量与本机被忽略的 `.env.local`，不要打印或提交。
3. **仍需真实平板**：T11.1 演示视频、T9.1/T9.2 真机证据。

部署与上传验收见 `docs/DEPLOYMENT.md` 和 `docs/evidence/T1.6-deployment-and-T10.2-uploads.md`。没有重新 seed 现有 Neon 数据库，也没有修改本地 `.env` 的 JWT 密钥。

---

## 10. 新窗口启动建议

先读本文件 + `README.md` + `docs/PRD-BrightPath-PPDK-v3.md`（开发基线）+ `docs/DEV-TASKS-BrightPath-PPDK.md`。然后：

1. `git log --oneline -5` 确认仍在 `9c78be7` 之后、工作区干净。
2. `npm.cmd test` 确认 239 例仍全绿（数据库为共享 Neon，测试会读写真实库，务必遵守第 8 节第 1 条）。
3. 从「剩余任务」表中选一项（代码侧已清零，剩余 T9.1/T9.2/T11.1 都需真机），按「测试 → 验收 → 提交 → 飞书追加」流程推进。

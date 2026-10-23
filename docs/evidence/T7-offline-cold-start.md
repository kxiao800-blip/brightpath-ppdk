# T7 离线冷启动与自动补传证据

- 日期：2026-10-23
- 需求：PRD §8「断网也能打开、能做完、联网自动补传」；DEV-TASKS T7.1–T7.5
- 结论：**断网后从浏览器地址栏重新打开应用（冷启动）可进入主页、打开已下载课程、完整答完并得到星星；恢复网络后排队结果自动补传，星星只计一次。**

## 1. 演练步骤与结果（生产构建 `npm run build` + `npm start`，种子学生 Adi）

| 步骤 | 操作 | 观察结果 |
| --- | --- | --- |
| 1 | 在线登录并打开 `/home`，等课程预下载完成 | 9 张活动卡；`Count with Me`、`Puzzle Time` 等内容与图片已写入 IndexedDB / Cache Storage |
| 2 | 停止本地服务（模拟断网），浏览器重新从 `/` 打开应用 | 应用外壳从 Service Worker 缓存启动，正常显示班级码入口 |
| 3 | SUN2026 → Adi → 进入 `/home` | 顶部出现「📴 Offline — showing your saved work」，9 张活动卡仍可显示 |
| 4 | 打开 `Count with Me` 并完成 4 题 | 题目、选项图片全部离线渲染；4/4 全对 |
| 5 | 完成弹窗 | 「3 stars」「4 of 4 on your own」「Saved on this tablet — stars add up when you are online」 |
| 6 | 返回 `/home` | My stars 由 3 → 6（本地即时累加） |
| 7 | 重启服务、刷新 `/home` | 离线横幅消失；My stars 保持 6 |
| 8 | 打开 `/home/progress` | `Count with Me` 与 `Puzzle Time` 两行徽章全金，各 3 星 |
| 9 | 再次刷新 `/home` | 仍为 6，**未重复计分**（UUID 幂等生效） |

## 2. 数据库复核（演练后）

```text
classes: Sunflower Class(SUN2026), Rainbow Class(RAIN2026)
leftover test students: []
Adi ActivityResult:
  Count with Me  correct=4  total=4   syncedFrom=OFFLINE_SYNC
  Puzzle Time    correct=18 total=18  syncedFrom=OFFLINE_SYNC
Adi AssignmentBest:
  Count with Me  bestStars=3
  Puzzle Time    bestStars=3
```

- 两条记录各一条，无重复；离线结果带 `syncedFrom: "OFFLINE_SYNC"` 标记，服务端可区分来源。
- `AssignmentBest` 与结果一致，说明补传走的是与在线提交相同的计分链路。

## 3. 演练中发现并修复的问题：测试清了真实设备绑定

现象：第一次离线演练的结果在恢复联网后消失，主页显示「This device is not set up yet」。

根因：`tests/integration/binding.test.ts` 原先直接对**种子班级**的学生（Adi / Maya / Ravi）执行 `deviceBinding.deleteMany`，跑全量测试时删掉了浏览器里真实设备的绑定。服务端随后判定设备「已解绑」，客户端按 PRD F9 执行 `wipeAfterUnbind()`：清会话、清设备令牌、清空 IndexedDB 排队结果——离线作业因此丢失。

修复：该套测试改为自建班级与学生（`Binding Test Class` / `Binding Other Class`），`afterAll` 只删自己创建的数据，不再触碰种子数据。修复后 `binding.test.ts` 13/13 通过，全量 `npm test` 218/218。

这条修复同时说明：解绑即清本地数据的策略是对的（防止共用平板串号），问题只在于测试越界改动了演示数据。

## 4. 已知限制

- 深链冷启动（直接打开 `/home/activities/...`）不是设计入口，离线时会被导航兜底到 `/`；应用约定始终从 `/` 进入，随后点选活动即可离线游玩。
- Service Worker 对 `/api/*` 一律不缓存（v1 缓存优先曾导致教师端看到旧数据），离线数据来自 IndexedDB 快照与 `CACHE_URLS` 预缓存的图片/音频。

## 5. 回归

```powershell
npx vitest run tests/integration/binding.test.ts   # 13 passed
npm.cmd test                                       # 25 files · 218 tests passed
```

# 岩点赛产品规格

两名玩家轮流在同一组岩壁上尝试线路。岩点连接、抓点耐力、临时休息与尝试成本共同决定到达区点、登顶和赛事排名。

主要用户为需要同屏轮玩的两位玩家。领域对象包括岩壁、岩点、动作、握力、选手、尝试、区点、比赛排名。

## 输入、输出和规则

默认三面岩壁，每位选手每面各尝试两次。点击可达岩点、在可恢复的抓点休息，或下墙交分。赛中可下载 JSON，在载入后从同一状态继续，也可逐步复盘。

岩点移动只允许向上且不超过可触范围。不同抓握、跨度和岩壁倾斜共同决定握力消耗。有效成绩先比较登顶和区点，再比较首次达成时的尝试次数。

## 双手控制规则（现行赛制，记录格式 `crux-league-2`）

比赛在原有岩点与握力模型上叠加双手控制：

- 尝试状态记录 `hands: { L, R }`，开局双手同握起点（起点标记 `dual`）。每个移动动作必须带 `hand: 'L' | 'R'`；可达性只从该手正在握住的岩点按 `withinReach` 计算（向上、距离 ≤ 3.25），移动后另一只手的位置不变。
- 岩点数据带 `dual` 标记：只有 `dual: true` 的点允许两只手同时握住；起点与顶点由岩壁工厂强制为 `dual`，顶点否则拒绝建壁。若目标点已是另一只手的当前位置且不允许并握，移动被拒绝且不写入。
- 一只手首次到达顶点时尝试进入 `topOne`（记录 `topHand`），**不结算、不换人**；另一只手也到达顶点（两手都控制顶点）时状态变为 `topped`，才记录登顶标记并轮换选手。
- 先触顶的手可以沿岩壁 `returnEdge` 指定的回握边（顶点 → 指定低点，内置三壁均为 `P6 → P5`）向下退回；其余向下移动一律拒绝。退回后状态回到 `climbing`，可再次触顶。
- `drop` 主动下墙只结算本次已被手控制确认的区点（`zones` 去重列表）；若下墙时仍处于 `topOne`，标记 `oneHandTop` 但 `top: false`。
- 存档、`restore` 与 `replayFrame` 按记录格式分派引擎：`crux-league-2` 用 `domain/two-hand-match.js`/`replay-v2.js` 重放，任何帧都能重现只触顶一手的时刻；`crux-league-1` 旧记录继续由 `domain/match.js`/`replay.js` 按单手当时规则读回（触顶即 `topped` 并换人）。
- 规划器 `domain/planner.js` 的 `planDualTop(wall, attempt)` 在 `(双手位置, 剩余握力)` 状态空间上做单位移动 BFS，返回最少有效移动数与可照走步骤；目标只能是两手同顶的 `topped`，`topOne` 不是终点；预算内无解返回 `null`。`planDualTopWithRests` 额外把休息作为零移动代价边，给出含休息的完整脚本，移动计数仍为最小值。

新增/参与模块：`domain/hands.js`（手别与并握约束）、`domain/walls.js`（`dual` 与 `returnEdge` 素材）、`domain/two-hand-attempt.js`、`domain/two-hand-movement.js`、`domain/two-hand-recovery.js`、`domain/two-hand-match.js`、`domain/replay-v2.js`、`domain/two-hand-view.js`、`domain/planner.js`，以及 UI 的 `ui/hand-picker.js`、`ui/plan-panel.js` 与改造后的 `ui/app.js`、`ui/wall-map.js`、`ui/move-buttons.js`。验证脚本为 `tools/verify-two-hands.js`（`npm run verify`），演示场景新增 `hands`、`dual-top`、`retreat`、`zone-two`、`records-v2`、`legacy-read`、`plan`、`plan-fail`。

## 业务流程

| 流程 | 操作 | 可观察结果 | 边界 | 本地演示 |
| --- | --- | --- | --- | --- |
| 回合排程 | 开赛后按岩壁和轮次查看当前选手 | 12 次尝试，起手按轮次交替 | 赛事结束后禁止推进 | `npm run demo -- schedule` |
| 岩壁连边 | 查看当前岩壁的连线 | 示例首壁有七条合法向上连边 | 向下或过远的岩点不连线 | `npm run demo -- routes` |
| 动作可达 | 开赛后查看可攀岩点 | 起点可选 P1、P2 | 跳到不可达点被拒绝 | `npm run demo -- reach` |
| 握力消耗 | 先抓 P2 再抓 P4 | 握力剩余八格 | 握力不足时不写入动作 | `npm run demo -- grip` |
| 岩点恢复 | 到达首壁 P1 后点击休息 | 恢复到十二格 | 同一岩点不能重复休息 | `npm run demo -- rest` |
| 区点交分 | 爬过首壁 P4 后下墙 | 已取区点的成绩进入榜单 | 拿区后下墙不会记登顶 | `npm run demo -- zone` |
| 登顶结算 | 经 P2、P4、P5 到达首壁 P6 | 记登顶并轮换选手 | 结束的尝试不能继续动作 | `npm run demo -- top` |
| 排行榜 | 两人提交不同结果后查看排名 | 登顶更多的选手领先 | 顶区成绩相同时按尝试成本比较 | `npm run demo -- ranking` |
| 赛况与复盘 | 下载记录并重新导入或开启逐步复盘 | 导入还原当前状态且复盘可停在第一步 | 拒绝不支持的记录格式 | `npm run demo -- records` |
| 赛末状态 | 两人完成所有尝试后打开榜单 | 赛事结束并保留最终排名 | 拒绝终场后的动作 | `npm run demo -- finish` |

## 源码职责

`index.html` 加载 `ui/app.js`。`ui/` 处理表单、文件交互和页面呈现。`domain/` 处理领域模型及计算，以值、样本数组或显式状态传递结果。文件接口使用浏览器的本地读取和下载能力。构建工具检查生产模块并复制页面源码到 `dist/`，Node.js 服务从该目录提供资源。

| 流程 | 主要参与模块 |
| --- | --- |
| 回合排程 | `domain/turns.js`、`domain/walls.js`、`domain/match.js` |
| 岩壁连边 | `domain/walls.js`、`domain/route-map.js`、`domain/reach.js`、`ui/wall-map.js` |
| 动作可达 | `domain/movement.js`、`domain/reach.js`、`domain/match.js`、`ui/move-buttons.js` |
| 握力消耗 | `domain/load.js`、`domain/attempt.js`、`domain/movement.js`、`ui/grip-meter.js` |
| 岩点恢复 | `domain/recovery.js`、`domain/attempt.js`、`domain/holds.js`、`domain/match.js` |
| 区点交分 | `domain/marks.js`、`domain/match.js`、`domain/path-summary.js`、`ui/attempt-history.js` |
| 登顶结算 | `domain/movement.js`、`domain/marks.js`、`domain/match.js`、`domain/turns.js` |
| 排行榜 | `domain/ranking.js`、`domain/tally.js`、`domain/marks.js`、`ui/score-table.js` |
| 赛况与复盘 | `domain/record.js`、`domain/replay.js`、`domain/replay-frame.js`、`ui/record-files.js` |
| 赛末状态 | `domain/turns.js`、`domain/match.js`、`domain/in-play.js`、`domain/ranking.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。`npm run demo` 保留十项原有业务演示（单手时代引擎与断言不变），并增加八项双手规则演示；`npm run verify` 运行 `tools/verify-two-hands.js` 的双手规则断言。专用测试套件留待后续开发。

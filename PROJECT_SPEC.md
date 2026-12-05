# 岩点赛产品规格

两名玩家轮流在同一组岩壁上尝试线路。岩点连接、抓点耐力、临时休息与尝试成本共同决定到达区点、登顶和赛事排名。

主要用户为需要同屏轮玩的两位玩家。领域对象包括岩壁、岩点、动作、握力、选手、尝试、区点、比赛排名。

## 输入、输出和规则

默认三面岩壁，每位选手每面各尝试两次。点击可达岩点、在可恢复的抓点休息，或下墙交分。赛中可下载 JSON，在载入后从同一状态继续，也可逐步复盘。

岩点移动只允许向上且不超过可触范围。不同抓握、跨度和岩壁倾斜共同决定握力消耗。有效成绩先比较登顶和区点，再比较首次达成时的尝试次数。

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

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。专用测试套件留待后续开发。

## 布线台与发布检查（扩展流程）

布线员在独立的「布线台」模式中编辑一面练习墙（内置分叉练习墙 `fork-practice`，或三面比赛墙的副本）：移动岩点（拖动、坐标输入或方向按钮，坐标限制在 x 0..9、y 0..12）、切换抓姿（jug/edge/pinch）、设置坡度（缓坡 overhang=0 / 转角 1 / 仰角 2）。编辑对象是副本，内置 `walls.js` 比赛素材、排程、榜单与记录格式不受影响。

发布前的 `domain/publish.js` 与实玩共用同一套规则原语：

| 规则 | 实现 |
| --- | --- |
| 向上够点 | `reach.withinReach`：`to.y > from.y` 且 `hypot ≤ 3.25`，连边由 `route-map.connections` 枚举 |
| 动作耗力 | `load.moveCost`：目标抓姿 1/2/3 + 跨度 > 2.8 加 1 + `overhang>0 且目标非 jug` 加 1 |
| 休息单次恢复 | `recovery.restGain/rest`：仅 jug 且非起点、未在本尝试休息过；回复 `min(本次握力上限 - 当前握力, 3 - overhang)`，每个岩点每尝试至多一次 |
| 起攀握力 | 试攀/检查的握力上限为候选整数 G（比赛仍固定默认 12）；`attempt.startAttempt(wall, number, maxStamina)` 向后兼容 |

检查算法对 G=1..12 依次做完整状态搜索（状态含 `(岩点, 剩余握力, 已休息列表, 状态)`，转移直接调用 `movement.options/move` 与 `recovery.restGain/rest`），首个存在登顶序列的 G 即**最低起攀握力**，并回溯出动作序列。返回路线立即用 `auditActions` 经同一实玩引擎逐步重放，断言登顶且每步握力非负；`tools/demo.js` 的 `publish` 场景还对 1..12 每个有解的 G 重放其路线，保证「检查可行 ⇔ 试玩不扣负」。

上限 12 仍无解时 `analyze` 不抛错、不修改稿件：`reachability` 给出上限握力下全部可达岩点及每点最佳剩余握力、最高可达岩点，以及每个缺失岩点的阻断分类：

- `out-of-reach`（够不到）：几何可达集合中无合法向上边，报告最近的下方已可达岩点与距离（对照上限 3.25）；
- `insufficient-grip`（够得着但抓不住）：几何上有合法入边，但所有到达该前驱的状态其最佳握力都小于动作耗力，报告最优前驱、耗力、最佳剩余与缺口。

分叉墙核对素材（`domain/studio.js` 的 `forkWall`，缓坡）固定了验收数字：最少跳数路线 `P0→P1→P2→P3→P4`（4 跳，总耗力 15）在 12 格下于 `P3`（剩 1）后无法抓 `P4`（耗 4）；绕道路线 `P0→P5→P6（jug 休息）→P7→P8→P4` 最低起攀握力 9，重放终点剩 0。把 `P6` 改为 `edge` 后结论翻转为不可发布，`P4` 阻断为 `insufficient-grip`（最佳前驱 `P8` 剩 3，耗 4，差 1）；把 `P4` 移到 `(3,12)` 后 `P4` 阻断为 `out-of-reach`（距 `P8` 4.47）。

UI 入口为 `ui/studio.js` + `ui/studio-wall.js`，由 `ui/app.js` 初始化并与双人比赛模式通过顶部标签切换；试攀面板支持手动点击/按钮、休息、按建议路线单步与定时自动走完。比赛模式的十项演示、`npm run build` 语法校验与静态服务保持可用。

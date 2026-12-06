# 岩点赛产品规格

两名玩家轮流在同一组岩壁上尝试线路。岩点连接、抓点耐力、临时休息与尝试成本共同决定到达区点、登顶和赛事排名。

主要用户为需要同屏轮玩的两位玩家。领域对象包括岩壁、岩点、动作、握力、选手、尝试、区点、比赛排名。

## 输入、输出和规则

默认三面岩壁，每位选手每面各尝试两次。点击可达岩点、在可恢复的抓点休息，或下墙交分。赛中可下载 JSON，在载入后从同一状态继续，也可逐步复盘。

岩点移动只允许向上且不超过可触范围。不同抓握、跨度和岩壁倾斜共同决定握力消耗。有效成绩先比较登顶和区点，再比较首次达成时的尝试次数。

第三面为轮转墙：岩点编号与抓姿固定，各拍位置循环变化，起攀点始终伸出。每次尝试从第零拍起攀，换抓占一拍。出发位置按当前拍的实际握点计算；落点在两拍位置之间匀速移动。布线员可从该拍的第 1 到第 64 个等分时刻中指定允许接触的时刻，未指定时只在拍末可接触。落点还须在拍末伸出，接住后选手随它移到拍末位置。裁决沿用原有的向上、跨距与耗力规则，在可抓到的时刻中按最低耗力执行。等一拍仍握原点，原点在拍末收回即坠落，按已获区点结算。被拒绝的动作不推进拍位或成绩。尝试上限为一到十二拍，最后一拍有效抓顶先记登顶再结束尝试。

墙图区分当前实际握点与可换抓的落点，按钮与提示的接触时刻和耗力与实际执行一致。休息也占一拍，只能在两拍都伸出的原有可休息点恢复，每个点每次尝试仍只能休息一次。记录按当时的岩壁快照与动作重放，接触时刻、拍位和成绩在恢复与回看时保持不变；普通固定墙及其旧格式记录照常使用。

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
| 轮转换抓 | 第三面墙第一拍抓移动中的区点 | 区点移位后仍可抓，按最低耗力扣 1 | 接触时刻不在窗口内时不可抓 | `npm run demo -- rotateGrab` |
| 接触窗口 | 把区点窗口只留第 48 到 49 时刻 | 仍可抓住，改扣 2 点握力 | 窗口外时刻被拒绝 | `npm run demo -- rotateWindow` |
| 原地等一拍 | 第一拍抓区后区点收回时选择等一拍 | 按已取区点坠落结算 | 末拍后不能再动 | `npm run demo -- rotateZoneRetract` |
| 末拍登顶 | 第二拍拍末抓好顶点 | 先记登顶再结束尝试 | 非末拍顶点不可抓 | `npm run demo -- rotateTop` |
| 轮转恢复 | 在拍位收回的抓点点击休息 | 拒绝恢复且不推进拍位 | 同一岩点每次尝试只能休息一次 | `npm run demo -- rotateRest` |
| 轮转记录 | 第一拍抓区后存档，改动墙面再恢复 | 原场分别复验坠落与登顶，保留接触时刻与拍位 | 不支持的记录格式被拒绝 | `npm run demo -- rotateRecord` |

## 源码职责

`index.html` 加载 `ui/app.js`。轮转墙的拍位与时刻定义在 `domain/timing.js`，岩壁含固定墙与轮转墙快照。`ui/` 处理表单、文件交互和页面呈现。`domain/` 处理领域模型及计算，以值、样本数组或显式状态传递结果。文件接口使用浏览器的本地读取和下载能力。构建工具检查生产模块并复制页面源码到 `dist/`，Node.js 服务从该目录提供资源。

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
| 轮转换抓 | `domain/timing.js`、`domain/walls.js`、`domain/movement.js`、`domain/load.js`、`ui/wall-map.js` |
| 接触窗口 | `domain/timing.js`、`domain/movement.js`、`domain/attempt.js`、`domain/match.js` |
| 原地等一拍 | `domain/movement.js`、`domain/marks.js`、`domain/match.js`、`ui/app.js` |
| 末拍登顶 | `domain/timing.js`、`domain/movement.js`、`domain/marks.js`、`domain/turns.js` |
| 轮转恢复 | `domain/timing.js`、`domain/recovery.js`、`domain/attempt.js`、`domain/match.js` |
| 轮转记录 | `domain/walls.js`、`domain/record.js`、`domain/replay.js`、`domain/replay-frame.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。专用测试套件留待后续开发。

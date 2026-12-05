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
| 脚点练习 | 在练习墙 H0=(0,2) 踩上向右借力脚点 F0=(-0.8,0.7) 后选点 | R1=(2,4) 耗力 3→2，L1=(-2,4) 维持 3，R2=(3.2,3.2) 由不可达变可达 | 抓 R2 后 F0 撑不住，R3=(6.5,4.4) 仍不可达；踩抬脚不改握力/区点/顶点 | `npm run demo -- foot` |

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
| 脚点站姿与方向借力 | `domain/footwork.js`、`domain/reach.js`、`domain/load.js`、`domain/movement.js`、`domain/attempt.js`、`domain/practice-wall.js`、`domain/practice.js`、`domain/practice-record.js`、`ui/foot-controls.js`、`ui/wall-map.js`、`ui/move-buttons.js`、`ui/app.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。`npm run demo -- foot` 与 `npm run foot` 用题目给定的练习墙坐标断言脚点方向借力、站姿失效、提示与扣力一致、存档重放和比赛兼容性；`npm test` 运行 `test/` 下的 `node:test` 套件，其中 `ui-smoke.test.js` 以最小 DOM 桩加载真实 `ui/app.js` 走通练习墙点击接线。

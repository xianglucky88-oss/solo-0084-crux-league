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
| 观线标线 | 在观线赛查看蕨脊本场标线 | 七条允许连线，新增 P7 的连线不标、右线保留 | 未标连线在锁定后被判违规 | `npm run demo -- viewlines` |
| 分叉墙裁定 | 第一人抓未标线的 P7，第二人合法休息后登顶 | 第一人保留区点停在 P4，第二人登顶入榜 | 违规后余下动作不计 | `npm run demo -- viewfork` |
| 交接保存恢复 | 第一人交卷后下载并恢复，再锁定第二份 | 恢复后第一份仍锁定，第二人看不到第一人信息 | 不能要求第一人回来重交 | `npm run demo -- viewfork` |
| 重复休息 | 第一人在区点连续休息两次 | 第二次休息处终止，区点保留 | 同一岩点不能重复休息 | `npm run demo -- viewdoublerest` |
| 锁定与用尽 | 锁定后改走法被拒；走法自然用尽 | 按已取得成绩结算 | 锁定后不能补看标线 | `npm run demo -- viewlock` |
| 观线整场 | 三面墙各两人交卷 | 终场并保留六份成绩，记录可往返恢复 | 拒绝不支持的记录格式 | `npm run demo -- viewfull` |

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
| 观线赛标线 | `domain/route-lines.js`、`domain/route-map.js`、`domain/walls.js`、`ui/wall-map.js` |
| 观线赛填报 | `domain/view-plan.js`、`domain/view-match.js`、`ui/plan-buttons.js`、`ui/view-app.js` |
| 观线赛裁定 | `domain/view-judge.js`、`domain/movement.js`、`domain/load.js`、`domain/recovery.js` |
| 观线赛交接与公开 | `domain/view-match.js`、`domain/view-record.js`、`domain/marks.js`、`domain/ranking.js`、`ui/view-results.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。专用测试套件留待后续开发。

# 岩点赛产品规格

两名玩家轮流在同一组岩壁上尝试线路。岩点连接、抓点耐力、临时休息与尝试成本共同决定到达区点、登顶和赛事排名。

主要用户为需要同屏轮玩的两位玩家。领域对象包括岩壁、岩点、动作、握力、选手、尝试、区点、比赛排名。

## 输入、输出和规则

默认三面岩壁，每位选手每面各尝试两次。点击可达岩点、在可恢复的抓点休息，或下墙交分。赛中可下载 JSON，在载入后从同一状态继续，也可逐步复盘。

岩点移动只允许向上且不超过可触范围。不同抓握、跨度和岩壁倾斜共同决定握力消耗。有效成绩先比较登顶和区点，再比较首次达成时的尝试次数。

## 磨损与清刷

启用磨损的岩点各自带有抓握次数门槛和额外握力消耗。成功抓到该点后才累计一次，刚到门槛的这一次仍按原耗力，后续抓握才加收额外耗力。起攀就位、休息和失败动作不累计，换人不归零；不同墙面同编号岩点各自计数。

清刷发生在出场间隙、本出场第一抓之前，每个间隙只能刷当时允许处理的一颗岩点，清零该点累计次数，全场刷洗次数另有上限。教练按出场位交一套试攀动作，规划器在保持出场顺序的前提下枚举可行安排，按「登顶最多 → 刷洗最少 → 间隙从早到晚 → 同间隙岩点编号择先」推荐。一次试攀遇到第一个无法执行的动作即结束，已抓到的磨损保留给后续出场。试攀结果不计入正式成绩；采纳安排后按实际抓握结算磨损和成绩。记录格式升级为 `crux-league-2`，`crux-league-1` 旧赛况仍按原规则读回。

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
| 岩点磨损 | 连续出场中重复抓同一岩点 | 达门槛后每次抓握加收额外握力，抓点选项显示当时耗力 | 起攀就位、休息、失败动作不累计，换人不归零，不同墙面各自计数 | `npm run demo -- wear` |
| 清刷规划 | 按蕨脊四次出场试攀动作生成刷洗安排 | 推荐第四次前刷区点，预计三次登顶 | 每间隙只刷允许的一颗，全场次数有上限，恢复比赛后不能再刷 | `npm run demo -- fern` |
| 间隙清刷 | 出场间隙点击清刷允许的岩点 | 该点累计次数清零并留下清刷记录 | 无窗口间隙、超上限、间隙已过均拒绝 | `npm run demo -- brushing` |
| 旧赛况兼容 | 载入 crux-league-1 旧记录 | 按原规则读回，无磨损无清刷 | 旧记录拒绝清刷动作 | `npm run demo -- legacy` |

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
| 岩点磨损 | `domain/wear.js`、`domain/load.js`、`domain/movement.js`、`ui/move-buttons.js` |
| 间隙清刷 | `domain/brush-policy.js`、`domain/match.js`、`domain/in-play.js`、`ui/wear-panel.js` |
| 清刷规划 | `domain/planner.js`、`domain/trial.js`、`domain/scenarios/fern-trial.js`、`ui/trial-planner.js` |
| 旧赛况兼容 | `domain/record.js`、`domain/replay.js`、`domain/load.js`、`domain/marks.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。专用测试套件留待后续开发。

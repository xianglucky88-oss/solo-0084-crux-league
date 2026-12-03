# 岩点赛

两名玩家轮流在同一组岩壁上尝试线路。岩点连接、抓点耐力、临时休息与尝试成本共同决定到达区点、登顶和赛事排名。

## 启动

需要 Node.js 20 或更高版本及 npm。支持 Linux。使用原生 JavaScript、HTML 和 CSS，无 npm 第三方依赖。

```sh
npm run build
npm start
```

浏览器打开 `http://127.0.0.1:8080`。需要不同端口时可运行 `PORT=8081 npm start`。

## 使用

默认三面岩壁，每位选手每面各尝试两次。点击可达岩点、在可恢复的抓点休息，或下墙交分。赛中可下载 JSON，在载入后从同一状态继续，也可逐步复盘。

## 验证

`npm run demo` 运行内置素材的十项业务演示并打印结果。`npm run demo -- schedule` 只执行一项。专用测试套件留待后续开发。更多业务规则见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。

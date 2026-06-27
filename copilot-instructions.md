# 知乎评论分析器 — 项目编码规范

## 项目定位

Manifest V3 浏览器扩展，采集知乎问题页面的回答正文，通过 LLM 分析观点倾向。兼容 Chrome 和 Edge，通过开发者模式本地加载，不上架商店。

## 技术栈约束

- **不引入 React / Vue / jQuery / 任何 UI 框架** — 侧边栏用原生 HTML + 约 150 行 JS
- **不引入状态管理库** — 配置、进度、缓存全用 `chrome.storage.local`
- **TypeScript** 优先，但类型定义精简 — 只定义 `Answer`、`CollectConfig`、`LLMConfig`、`LogEntry` 四个核心接口
- **构建工具**：Vite + `vite-plugin-web-extension`，不要 Webpack
- **测试工具**：Vitest + jsdom

## 架构原则

```
Content Script（注入知乎页面）
├── collector.ts  — 主流程：滚动+停止+断点续采+图片存量自适应
├── parser.ts     — 解析：作者/正文/时间 + filterByTime
├── sim-human.ts  — 模拟：逐段滚动+随机延迟+回滚
└── selectors.ts  — DOM 选择器常量+降级备用

Service Worker（后台）
├── 消息中继（6 种 action）
├── LLM API 调用（DeepSeek 兼容 OpenAI 格式）
├── 多格式导出（MD / TXT / HTML-DOC）
└── chrome.storage.local 读写

Side Panel（侧边栏）
├── 4 按钮状态机（开始/继续/暂停/清理）
├── 实时进度推送
├── LLM 配置持久化（含自定义 System Prompt）
├── 导出格式选择（md/txt/doc）
└── 日期范围持久化
```

- **Content Script 是采集核心**，随知乎页面生命周期存在，不会被浏览器杀死
- **Service Worker 不能跑长任务**（空闲 30 秒后被终止），仅用于短时 API 调用和文件下载
- **消息通信用 6 种 action**：`startCollect`、`collectDone`、`llmAnalyze`、`llmDone`、`stopCollect`、`collectProgress`

## 编码风格

- **函数组合优于类继承**：每个函数只做一件事
- **配置驱动优于硬编码**：选择器、退出信号等用常量数组
- **错误处理集中化**：顶层 wrap 一次 try-catch
- **日志用事件码**：`COLLECT_START`、`SCROLL_OK`、`SCROLL_FAIL` 等简短标识 + context 对象
- **文件行数控制**：panel.js < 150 行，parser.ts < 80 行，collector.ts < 150 行

## DOM 采集策略

- **只解析 DOM，不调知乎 API**（避免签名校验和反爬）
- **采集回答正文**，不采集评论区
- 滚动自适应：离底部 > 4500px 时取 1/3 距离，近时 1000-1500px，图片多则 2000-2500px
- 加载确认：用 `scrollHeight` 变化做反馈信号
- 图片存量机制：新增图片数累加 → 大滚动消耗，不计入 failure
- 重试策略：加载失败时回滚再下滚，连续 5 轮无新内容则退出
- **用户行为模拟**：每轮间隔 3-5 秒随机延迟，滚动分 10 微步每步 50-120ms

## 测试策略

- **单元测试**（Vitest + jsdom）：parser（8 个）、markdown（4 个）、sim-human（1 个）、logger（2 个）
- **HTML fixture**：`tests/fixtures/zhihu_answers.html` 离线测试 DOM 解析
- **chrome.* mock**：`tests/setup.ts` 模拟 storage / runtime / downloads

## 消息通信

```
侧边栏 ──startCollect/stopCollect──→ Service Worker ──tabs.sendMessage──→ Content Script
Content Script ──collectProgress──→ 侧边栏（实时进度）
Content Script ──collectDone──→ Service Worker（生成文件+下载）
侧边栏 ──llmAnalyze──→ Service Worker ──fetch──→ DeepSeek API
```

## 操作守则

- 操作前先读取相关文件获取上下文，不做无根据的假设
- Manifest V3 的 `host_permissions` 只声明实际用到的域名
- `panel.js` 是纯 JS 文件（无 TS 编译），改完需 `npm run build` 才会复制到 `dist/`
- 所有生成内容仅落在用户本地磁盘，不经过任何服务器
- 代码修改后跑 `npm test` 确认无回归
- 不主动安装不必要的依赖包

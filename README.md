# 知乎评论分析器

> 浏览器扩展 · 本地采集知乎回答 · LLM 观点分析 · 支持 Markdown / TXT / Word 导出

---

## ⚠️ 免责声明

**本工具仅供个人学习研究使用。使用者须自行承担以下风险：**

- 异常采集行为可能导致知乎账号被限制或封禁
- 大规模爬取并公开传播知乎内容可能涉及版权问题
- LLM API 调用按量计费，请在服务商后台设置费用上限

**禁止用于商业用途、大规模数据采集、或任何违反知乎用户协议的行为。**

---

## 功能

- 📡 **DOM 直接解析** — 不调知乎 API，模拟人类浏览节奏，逐段滚动加载回答
- 🔍 **时间过滤** — 按日期范围筛选回答，支持断点续采
- 🧠 **LLM 分析** — 接入 DeepSeek API（兼容 OpenAI 格式），可自定义 System Prompt
- 📄 **多格式导出** — Markdown / 纯文本 / Word (.doc)，自动下载到本地
- ⏯ **状态机面板** — 开始 / 暂停 / 继续 / 清理缓存，实时进度推送
- 🖼 **自适应滚动** — 检测图片密度自动加大滚动步长，离底部远时取 1/3 距离
- 🔒 **纯本地运行** — 无服务器、无数据库，所有数据存在 `chrome.storage.local`

---

## 安装

### 1. 构建

```bash
npm install --registry=https://registry.npmmirror.com
npm run build
```

### 2. 加载到浏览器

1. 打开 Edge → `edge://extensions/`（Chrome → `chrome://extensions/`）
2. 开启「开发人员模式」(按F12开启)
3. 点击「加载解压缩的扩展」→ 选择 `dist/` 文件夹
4. 完成。点击工具栏图标 → 侧边栏弹出

---

## 使用

```
1. 打开知乎问题页面（zhihu.com/question/*）
2. 点击扩展图标 → 侧边栏
3. 设置采集参数（数量、日期范围、导出格式）
4. 展开「LLM 配置」→ 填入 API Key → 保存
5. 点「开始采集」→ 等滚动完成
6. 文件自动下载 → 或点「发送 LLM 分析」
```

---

## 项目结构

```
src/
├── content-script/       ← 注入知乎页面
│   ├── collector.ts      ← 主采集流程（滚动 + 停止 + 断点 + 图片自适应）
│   ├── parser.ts         ← DOM 解析 + 时间过滤
│   ├── sim-human.ts      ← 人类行为模拟
│   └── selectors.ts      ← DOM 选择器常量
├── service-worker/       ← 扩展后台
│   └── index.ts          ← 消息中继 + LLM 调用 + 多格式导出
├── popup/                ← 侧边栏
│   ├── index.html        ← 面板 UI
│   └── panel.js          ← 四按钮状态机 + 持久化逻辑
└── utils/
    ├── types.ts           ← 核心类型定义
    ├── logger.ts          ← 日志系统（环形缓冲区）
    ├── markdown.ts        ← MD/TXT/DOC 生成
    └── storage.ts         ← chrome.storage 封装

tests/
├── setup.ts              ← chrome.* mock
├── fixtures/             ← HTML fixture
└── unit/                 ← 15 个单元测试
```

## 技术栈

| 层 | 技术 |
|----|------|
| 扩展框架 | Manifest V3 |
| 构建 | Vite + vite-plugin-web-extension |
| 语言 | TypeScript + 原生 JS（panel.js） |
| 测试 | Vitest + jsdom |
| UI | 原生 HTML，零框架 |

## 开发

```bash
npm test              # 运行 15 个单元测试
npm run build         # 构建到 dist/
```

修改后需在 `edge://extensions/` 点 🔄 刷新扩展。

## License

MIT

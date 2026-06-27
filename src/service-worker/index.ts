/**
 * Service Worker 入口
 * 消息中继 + LLM API 调用 + 触发文件下载
 */
import type { ExtensionMessage, Answer, LLMConfig } from '../utils/types';
import { generateMarkdown, generateTxt, generateDoc } from '../utils/markdown';

type ExportFormat = 'md' | 'txt' | 'doc';

const FORMAT_MIME: Record<ExportFormat, string> = {
  md: 'text/markdown',
  txt: 'text/plain',
  doc: 'application/msword',
};

const FORMAT_EXT: Record<ExportFormat, string> = {
  md: '.md', txt: '.txt', doc: '.doc',
};

async function getFormat(): Promise<ExportFormat> {
  const r = await chrome.storage.local.get('zhihu_export_format');
  return r.zhihu_export_format || 'md';
}

function generateContent(answers: Answer[], fmt: ExportFormat): string {
  if (fmt === 'txt') return generateTxt(answers);
  if (fmt === 'doc') return generateDoc(answers);
  return generateMarkdown(answers);
}

// 点击扩展图标 → 打开侧边栏
chrome.action.onClicked.addListener(async (tab) => {
  await chrome.sidePanel.open({ windowId: tab.windowId });
});

chrome.runtime.onMessage.addListener(async (message: ExtensionMessage, _sender, sendResponse) => {
  if (message.action === 'collectDone') {
    const payload = message.payload as { answers?: Answer[]; error?: string; url?: string; total?: number };

    if (payload.error) {
      console.error('[SW] 采集失败:', payload.error);
      return;
    }

    const answers = payload.answers ?? [];
    const fmt = await getFormat();
    console.log(`[SW] 采集完成: ${answers.length} 条回答 → ${fmt} 格式导出`);

    const now = new Date();
    const ts = now.toISOString().slice(0, 19).replace(/[-:T]/g, '').replace(/(\d{8})(\d{6})/, '$1_$2');
    const filename = `知乎回答采集_${ts}${FORMAT_EXT[fmt]}`;
    const content = generateContent(answers, fmt);
    const mime = FORMAT_MIME[fmt];

    // 存入 chrome.storage.local
    await chrome.storage.local.set({
      zhihu_last_result: {
        answers,
        markdown: generateMarkdown(answers),
        url: payload.url,
        total: answers.length,
        timestamp: now.toISOString(),
        filename,
      },
    });

    // 触发下载
    chrome.downloads.download({
      url: `data:${mime};charset=utf-8,` + encodeURIComponent(content),
      filename,
      saveAs: false,
    });
  }

  // ── LLM 分析 ──
  if (message.action === 'llmAnalyze') {
    const configResult = await chrome.storage.local.get('zhihu_llm_config');
    const dataResult = await chrome.storage.local.get('zhihu_last_result');
    const cfg = configResult.zhihu_llm_config;
    const data = dataResult.zhihu_last_result;

    if (!cfg?.endpoint || !cfg?.apiKey) {
      chrome.runtime.sendMessage({ action: 'llmDone', payload: { error: '请先配置 LLM API' } });
      return;
    }
    if (!data?.answers?.length) {
      chrome.runtime.sendMessage({ action: 'llmDone', payload: { error: '请先采集回答' } });
      return;
    }

    try {
      const analysis = await callLLM(cfg, data.answers);
      const llmFmt = await getFormat();
      const resultMd = `# 知乎回答 LLM 分析\n> 原回答数：${data.total}\n> 分析时间：${new Date().toISOString()}\n\n---\n\n${analysis}`;

      await chrome.storage.local.set({
        zhihu_llm_result: { analysis, timestamp: new Date().toISOString() },
      });

      const now = new Date();
      const ts = now.toISOString().slice(0, 19).replace(/[-:T]/g, '').replace(/(\d{8})(\d{6})/, '$1_$2');
      chrome.downloads.download({
        url: `data:${FORMAT_MIME[llmFmt]};charset=utf-8,` + encodeURIComponent(resultMd),
        filename: `知乎LLM分析_${ts}${FORMAT_EXT[llmFmt]}`,
        saveAs: false,
      });

      chrome.runtime.sendMessage({ action: 'llmDone', payload: {} });
    } catch (err) {
      chrome.runtime.sendMessage({ action: 'llmDone', payload: { error: String(err) } });
    }
  }

  sendResponse({ status: 'ok' });
});

async function callLLM(cfg: LLMConfig, answers: Answer[]): Promise<string> {
  // 拼接回答为上下文
  const context = answers
    .slice(0, 50)
    .map((a, i) => `[${i + 1}] ${a.author}: ${a.content.slice(0, 500)}`)
    .join('\n\n');

  const res = await fetch(cfg.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: cfg.systemPrompt || '你是一个内容分析师。请根据以下知乎回答，分析整体观点倾向、主要论点和情绪基调。如果可以，你需要展示出不同观点的占比，同时如果时间跨度足够长的话，你还需要分析出随着时间推进而发生的观点演变。如果有独树一帜的回答，你也可以进行说明。用中文回复，控制在1000字以内。' },
        { role: 'user', content: `以下是知乎问题下的回答集：\n\n${context}` },
      ],
    }),
  });

  if (!res.ok) throw new Error(`LLM API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return json.choices?.[0]?.message?.content ?? JSON.stringify(json);
}

console.log('[知乎评论分析器] Service Worker 已启动');

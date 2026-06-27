import type { Answer, CollectConfig } from '../utils/types';
import * as S from './selectors';
import { humanLikeScroll, retryScroll, sleep, randomBetween } from './sim-human';
import { parseAllAnswers, isEndOfPage, filterByTime } from './parser';
import { log } from '../utils/logger';

const DEFAULT_CONFIG: CollectConfig = {
  maxAnswers: 200,
  scrollInterval: [3000, 5000],
  llmBatchSize: 50,
};

/** 停止标志，由 stopCollect 消息设置 */
let stopped = false;
export function stopCollect() { stopped = true; }

/** 断点续采的存储 key */
const SAVED_PROGRESS_KEY = 'zhihu_collect_progress';

/** 发送实时进度给侧边栏 */
function sendProgress(total: number) {
  chrome.runtime.sendMessage({ action: 'collectProgress', payload: { total } }).catch(() => {});
}

/**
 * 主采集流程：
 * 1. 先采集页面上已渲染的回答
 * 2. 再滚动 → 等新内容 → 采集新增回答
 * 3. 滚动距离自适应：离底部远时取1/3距离，近时1000-1500px（图片多则2000-2500px）
 * 4. 连续 5 轮无新内容则退出
 */
export async function collect(config: Partial<CollectConfig> = {}): Promise<Answer[]> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  stopped = false;
  const all: Answer[] = [];
  const seen = new Set<string>();

  // 恢复上次未完成的进度
  const saved = await chrome.storage.local.get(SAVED_PROGRESS_KEY);
  if (saved[SAVED_PROGRESS_KEY]?.answers?.length) {
    const prev = saved[SAVED_PROGRESS_KEY];
    for (const a of prev.answers) { all.push(a); seen.add(a.id); }
    console.log(`[采集] 恢复上次进度: ${all.length} 条`);
  }

  let consecutiveFailures = 0;
  const MAX_FAILURES = 5;
  let picStock = 0;          // 图片存量：需用大滚动的剩余轮数
  let prevImgCount = 0;      // 上一轮页面总图片数

  // ── 第 0 步：采集当前已渲染的回答 ──
  log('collector', 'COLLECT_START', { url: window.location.href, maxAnswers: cfg.maxAnswers, dateFrom: cfg.dateFrom, dateTo: cfg.dateTo });
  collectVisible(all, seen, cfg.maxAnswers);
  console.log(`[采集] 初始: ${all.length} 条`);
    sendProgress(all.length);
    if (all.length >= cfg.maxAnswers) return filterByTime(all, cfg.dateFrom, cfg.dateTo);

  // ── 滚动循环 ──
  let round = 0;
  while (all.length < cfg.maxAnswers) {
    if (stopped) {
      console.log('[采集] 用户停止');
      await chrome.storage.local.set({ [SAVED_PROGRESS_KEY]: { answers: all, url: window.location.href } });
      sendProgress(all.length);
      return all;
    }
    round++;
    const prevHeight = document.body.scrollHeight;
    const prevCount = document.querySelectorAll(S.ANSWER_ITEM).length;

    // 滚动距离：优先按离底部距离的 1/3 滚动（避免离底部太远拖不到），否则用原有逻辑
    const distToBottom = document.body.scrollHeight - window.scrollY - window.innerHeight;
    const isBigScroll = picStock > 0;
    let scrollPx: number;
    if (distToBottom > 0 && distToBottom / 3 > 1500) {
      scrollPx = randomBetween(Math.floor(distToBottom / 3 * 0.8), Math.floor(distToBottom / 3 * 1.2));
    } else {
      scrollPx = isBigScroll ? randomBetween(2000, 2500) : randomBetween(1000, 1500);
    }
    await humanLikeScroll(scrollPx);
    if (picStock > 0) picStock--;
    await sleep(randomBetween(cfg.scrollInterval[0], cfg.scrollInterval[1]));

    const loaded = await waitForContent(prevHeight, 8000);
    const newCount = document.querySelectorAll(S.ANSWER_ITEM).length;

    console.log(`[采集] 第${round}轮 | loaded=${loaded} | 回答数 ${prevCount}→${newCount} | 已采集 ${all.length}${isBigScroll ? ' | 大滚动 picStock=' + picStock : ''}`);

    // 每轮都采集（不管 loaded）
    const before = all.length;
    collectVisible(all, seen, cfg.maxAnswers);

    // 更新图片存量：本轮新增多少张回答正文内的图片
    const curImgCount = document.querySelectorAll(S.ANSWER_CONTENT + ' img').length;
    const newImgs = curImgCount - prevImgCount;
    if (newImgs > 0) picStock += newImgs;
    prevImgCount = curImgCount;

    if (loaded || newCount > prevCount || all.length > before) {
      consecutiveFailures = 0;
      sendProgress(all.length);
      log('collector', 'SCROLL_OK', { round, prevCount, newCount, collected: all.length - before, total: all.length, picStock });
    } else if (isBigScroll) {
      // 大滚动不计入失败
      log('collector', 'SCROLL_BIG', { round, picStock });
    } else {
      consecutiveFailures++;
      log('collector', 'SCROLL_FAIL', { round, attempt: consecutiveFailures });
      if (consecutiveFailures >= MAX_FAILURES) { console.log(`[采集] 连续${MAX_FAILURES}轮无新内容，退出`); break; }
      await retryScroll();
      await sleep(randomBetween(2000, 4000));
    }

    if (isEndOfPage()) { log('collector', 'COLLECT_EXIT', { reason: 'endOfPage', total: all.length }); console.log('[采集] 页面到底，退出'); break; }
  }

  const filtered = filterByTime(all, cfg.dateFrom, cfg.dateTo);
  await chrome.storage.local.remove(SAVED_PROGRESS_KEY);  // 采集完成，清断点
  log('collector', 'COLLECT_DONE', { total: all.length, filtered: filtered.length, url: window.location.href });
  return filtered;
}

/** 把当前可见回答中未采集的加入列表 */
function collectVisible(all: Answer[], seen: Set<string>, maxAnswers: number): void {
  const answers = parseAllAnswers();
  for (const a of answers) {
    if (!seen.has(a.id) && a.content) {
      seen.add(a.id);
      all.push(a);
    }
    if (all.length >= maxAnswers) break;
  }
}

/** 等待页面加载新内容 */
async function waitForContent(prevHeight: number, timeoutMs: number): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (document.body.scrollHeight > prevHeight + 50) {
      await sleep(500);
      return true;
    }
    await sleep(300);
  }
  return false;
}

/** 暴露到 window 供测试调用 */
if (typeof window !== 'undefined') {
  (window as any).__zhihuAnalyzer = { collect, parseAllAnswers, isEndOfPage };
}

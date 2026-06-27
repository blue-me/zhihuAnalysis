import type { Answer } from '../utils/types';
import * as S from './selectors';

function getAuthor(answerEl: Element): string {
  const links = answerEl.querySelectorAll(S.ANSWER_AUTHOR);
  // 跳过只含 <img> 的头像链接，取真正有文字的
  for (const link of links) {
    const text = link.textContent?.trim();
    if (text && !link.querySelector('img')) return text;
  }
  return '未知';
}

/**
 * 从一个回答容器中提取正文数据
 */
function parseAnswer(answerEl: Element): Answer {
  const contentEl = answerEl.querySelector(S.ANSWER_CONTENT);
  const timeEl = answerEl.querySelector(S.ANSWER_TIME) as HTMLAnchorElement | null;

  // 用回答链接作为唯一 ID
  const rawUrl = timeEl?.getAttribute('href') ?? '';
  const answerUrl = rawUrl.startsWith('//') ? 'https:' + rawUrl : rawUrl;

  // 时间：优先用 aria-label，其次用文本
  const ariaTime = timeEl?.getAttribute('aria-label') ?? '';
  const textTime = timeEl?.textContent?.trim() ?? '';
  const rawTime = ariaTime || textTime;
  // "发布于2025-11-24 09:28" → "2025-11-24 09:28"
  const time = rawTime.replace(/^(发布于|编辑于)\s*/, '');

  // 正文：截掉尾部 meta（"发布于/编辑于...赞同 N...条评论...分享...收起"）
  let content = contentEl?.textContent?.trim() ?? '';
  const metaIdx = content.search(/[​\s]*(发布于|编辑于)\s*\d{4}-\d{2}-\d{2}/);
  if (metaIdx > 0) {
    content = content.slice(0, metaIdx).trim();
  }

  return {
    id: answerUrl,
    author: getAuthor(answerEl),
    content,
    time,
    likes: 0,
  };
}

/**
 * 按时间范围过滤回答。时间格式："2025-11-24 09:28"。
 */
export function filterByTime(answers: Answer[], dateFrom?: string, dateTo?: string): Answer[] {
  if (!dateFrom && !dateTo) return answers;
  return answers.filter(a => {
    const date = a.time.slice(0, 10);
    if (dateFrom && date < dateFrom) return false;
    if (dateTo && date > dateTo) return false;
    return true;
  });
}

/**
 * 从页面中提取所有可见回答
 */
export function parseAllAnswers(): Answer[] {
  const items = document.querySelectorAll(S.ANSWER_ITEM);
  return Array.from(items).map(parseAnswer);
}

/**
 * 判断页面是否已到底
 */
export function isEndOfPage(): boolean {
  const text = document.body.innerText;
  return S.END_SIGNALS.some(s => text.includes(s));
}

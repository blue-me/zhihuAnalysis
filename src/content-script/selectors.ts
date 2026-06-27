/**
 * 知乎页面 DOM 选择器常量
 * 
 * 知乎使用 CSS Modules（哈希 class），class 名可能随知乎改版变化。
 * 优先使用稳定的语义化 class 和 data-* 属性。
 */

/** 回答容器 */
export const ANSWER_ITEM = '.ContentItem.AnswerItem';

/** 回答正文 */
export const ANSWER_CONTENT = '.RichContent';

/** 回答作者名 —— 通过用户主页链接定位，比 class 更可靠 */
export const ANSWER_AUTHOR = 'a[href*="/people/"]';

/** 回答时间 —— 在回答底部的链接中，含 aria-label="发布于..." */
export const ANSWER_TIME = 'a[aria-label*="发布于"], a[aria-label*="编辑于"]';

/** 降级选择器 */
export const FALLBACK_SELECTORS = {
  answerItem: ['[class*="AnswerItem"]', '[class*="ContentItem"]'],
  answerContent: ['[class*="RichContent"]', '[class*="content" i]'],
};

/** 页面底部结束提示 */
export const END_SIGNALS = ['没有更多了', '已经到底了', '暂无更多'];

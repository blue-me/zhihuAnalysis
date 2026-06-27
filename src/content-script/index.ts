/**
 * Content Script 入口
 * 注入到知乎问题页面，监听来自 Popup 的采集指令
 */
import type { ExtensionMessage, CollectConfig } from '../utils/types';
import { collect, stopCollect } from './collector';

chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, _sender, sendResponse) => {
    if (message.action === 'stopCollect') {
      stopCollect();
      sendResponse({ status: 'stopping' });
      return true;
    }
    if (message.action === 'startCollect') {
      const config = (message.payload as CollectConfig) ?? {};
      
      collect(config)
        .then(answers => {
          // ── 输出采集结果到 Console ──
          console.log(`\n========== 采集完成 ==========`);
          console.log(`URL: ${window.location.href}`);
          console.log(`总数: ${answers.length} 条回答`);
          console.log(`================================\n`);

          answers.forEach((a, i) => {
            console.log(`[${i + 1}] ${a.author}  —  ${a.time}`);
            console.log(a.content);
            console.log(`  (ID: ${a.id})`);
            console.log('');
          });

          chrome.runtime.sendMessage({
            action: 'collectDone',
            payload: {
              answers,
              url: window.location.href,
              total: answers.length,
            },
          });
        })
        .catch(err => {
          chrome.runtime.sendMessage({
            action: 'collectDone',
            payload: { error: String(err) },
          });
        });

      sendResponse({ status: 'started' });
    }
    return true; // 保持消息通道开放
  },
);

console.log('[知乎评论分析器] Content Script 已注入');

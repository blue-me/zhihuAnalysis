// 知乎评论分析器 — 侧边栏控制逻辑
var statusEl = document.getElementById('status');
var progressEl = document.getElementById('progress');
var btnStart = document.getElementById('btnStart');
var btnResume = document.getElementById('btnResume');
var btnPause = document.getElementById('btnPause');
var btnClear = document.getElementById('btnClear');
var LLM_KEY = 'zhihu_llm_config';
var PROGRESS_KEY = 'zhihu_collect_progress';

// ── 按钮状态机 ──
function showButtons(btns) {
  [btnStart, btnResume, btnPause, btnClear].forEach(function (b) { b.style.display = 'none'; });
  btns.forEach(function (b) { b.style.display = 'block'; });
}

function setStatus(text, cls) { statusEl.textContent = text; statusEl.className = cls; }

function getConfig() {
  var config = {
    maxAnswers: Number(document.getElementById('maxItems').value),
    scrollInterval: [Number(document.getElementById('scrollMin').value) * 1000, Number(document.getElementById('scrollMax').value) * 1000],
  };
  var df = document.getElementById('dateFrom').value;
  var dt = document.getElementById('dateTo').value;
  if (df) config.dateFrom = df;
  if (dt) config.dateTo = dt;
  return config;
}

async function doCollect() {
  var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0] || !tabs[0].id || !(tabs[0].url || '').includes('zhihu.com/question/')) {
    setStatus('⚠️ 请先打开一个知乎问题页面', 'status-error');
    return;
  }
  showButtons([btnPause]);
  progressEl.textContent = '';
  setStatus('🟡 采集中…', 'status-running');
  try {
    await chrome.tabs.sendMessage(tabs[0].id, { action: 'startCollect', payload: getConfig() });
  } catch (err) {
    setStatus('❌ ' + String(err), 'status-error');
    refreshUI();
  }
}

async function refreshUI() {
  var cache = (await chrome.storage.local.get(PROGRESS_KEY))[PROGRESS_KEY];
  var cached = cache && cache.answers && cache.answers.length;
  var last = (await chrome.storage.local.get('zhihu_last_result')).zhihu_last_result;
  var done = last && last.answers && last.answers.length;
  var maxNow = Number(document.getElementById('maxItems').value);

  if (cached) {
    btnResume.textContent = '📋 继续收集（' + cache.answers.length + ' 条）';
    showButtons([btnResume, btnClear]);
    setStatus('⏸ 可继续收集（已保存 ' + cache.answers.length + ' 条）', 'status-ready');
  } else if (done && done < maxNow) {
    btnResume.textContent = '📋 继续收集（已有 ' + done + ' 条）';
    showButtons([btnResume, btnClear]);
    setStatus('✅ 已采集 ' + done + ' 条，可上调数量后继续', 'status-ready');
  } else {
    showButtons([btnStart]);
    setStatus('🟢 就绪', 'status-ready');
  }
}

btnStart.onclick = doCollect;
btnResume.onclick = doCollect;

// 格式 / 日期变更互不干扰地保存
document.getElementById('format').onchange = function () {
  chrome.storage.local.set({ zhihu_export_format: this.value });
};
document.getElementById('dateFrom').onchange = function () {
  chrome.storage.local.set({ zhihu_date_from: this.value });
};
document.getElementById('dateTo').onchange = function () {
  chrome.storage.local.set({ zhihu_date_to: this.value });
};

// 恢复上次的设置
(async function () {
  var r = await chrome.storage.local.get(['zhihu_export_format', 'zhihu_date_from', 'zhihu_date_to']);
  document.getElementById('format').value = r.zhihu_export_format || 'md';
  document.getElementById('dateFrom').value = r.zhihu_date_from || '';
  document.getElementById('dateTo').value = r.zhihu_date_to || '';
})();

btnPause.onclick = async function () {
  btnPause.disabled = true;
  btnPause.textContent = '⏳ 暂停中';
  var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs[0] && tabs[0].id) chrome.tabs.sendMessage(tabs[0].id, { action: 'stopCollect' });
};

btnClear.onclick = async function () {
  await chrome.storage.local.remove(PROGRESS_KEY);
  await chrome.storage.local.remove('zhihu_last_result');
  progressEl.textContent = '';
  refreshUI();
};

chrome.runtime.onMessage.addListener(function (msg) {
  if (msg.action === 'collectProgress') {
    progressEl.textContent = '📊 已采集 ' + (msg.payload ? msg.payload.total : 0) + ' 条';
  }
  if (msg.action === 'collectDone') {
    btnPause.disabled = false;
    btnPause.textContent = '⏸ 暂停收集';
    refreshUI();
    progressEl.textContent = '';
  }
  if (msg.action === 'llmDone') {
    var btn = document.getElementById('btnAnalyze');
    if (btn._llmTimer) { clearInterval(btn._llmTimer); btn._llmTimer = null; }
    btn.disabled = false;
    btn.textContent = '📤 发送 LLM 分析';
    var p = msg.payload || {};
    var elapsed = btn._llmStart ? Math.floor((Date.now() - btn._llmStart) / 1000) : 0;
    document.getElementById('llmStatus').textContent = p.error ? '❌ ' + p.error : '✅ 分析完成，耗时 ' + elapsed + ' 秒';
  }
});

// LLM 配置持久化
(async function () {
  var cfg = (await chrome.storage.local.get(LLM_KEY))[LLM_KEY] || {};
  document.getElementById('llmEndpoint').value = cfg.endpoint || '';
  document.getElementById('llmKey').value = cfg.apiKey || '';
  document.getElementById('llmModel').value = cfg.model || '';
  document.getElementById('llmPrompt').value = cfg.systemPrompt || '';
})();

document.getElementById('btnSaveLLM').onclick = async function () {
  var ep = document.getElementById('llmEndpoint'), mk = document.getElementById('llmModel');
  await chrome.storage.local.set({ [LLM_KEY]: {
    endpoint: ep.value || ep.placeholder,
    apiKey: document.getElementById('llmKey').value,
    model: mk.value || mk.placeholder,
    systemPrompt: document.getElementById('llmPrompt').value,
  }});
  document.getElementById('llmStatus').textContent = '✅ 已保存';
};

document.getElementById('btnAnalyze').onclick = async function () {
  var r = await chrome.storage.local.get('zhihu_last_result');
  if (!r.zhihu_last_result || !r.zhihu_last_result.answers || !r.zhihu_last_result.answers.length) {
    document.getElementById('llmStatus').textContent = '⚠️ 请先采集回答'; return;
  }
  var btn = document.getElementById('btnAnalyze');
  btn.disabled = true;
  btn.textContent = '🟡 分析中…';
  var start = Date.now();
  var el = document.getElementById('llmStatus');
  var timer = setInterval(function () {
    el.textContent = '⏱ 已用时 ' + Math.floor((Date.now() - start) / 1000) + ' 秒';
  }, 1000);
  // 存储 timer 和 start 以便 llmDone 时清理
  btn._llmTimer = timer;
  btn._llmStart = start;
  chrome.runtime.sendMessage({ action: 'llmAnalyze' });
};

refreshUI();

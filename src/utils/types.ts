/** 核心数据类型 */

/** 回答正文 */
export interface Answer {
  /** 回答 ID */
  id: string;
  /** 答主昵称 */
  author: string;
  /** 回答正文内容 */
  content: string;
  /** 发布时间 */
  time: string;
  /** 赞同数 */
  likes: number;
}

export interface CollectConfig {
  /** 单次最大采集回答数，默认 200 */
  maxAnswers: number;
  /** 滚动间隔范围 [min, max] 毫秒 */
  scrollInterval: [number, number];
  /** 发给 LLM 时每批评论数 */
  llmBatchSize: number;
  /** 时间过滤起始日期 "YYYY-MM-DD" */
  dateFrom?: string;
  /** 时间过滤截止日期 "YYYY-MM-DD" */
  dateTo?: string;
}

export interface LLMConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  systemPrompt?: string;
}

export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  module: string;
  message: string;
  context?: Record<string, unknown>;
}

/** 消息通信 action 类型 */
export type MessageAction = 'startCollect' | 'collectDone' | 'llmAnalyze' | 'llmDone' | 'stopCollect' | 'collectProgress';

export interface ExtensionMessage {
  action: MessageAction;
  payload?: unknown;
}

import type { LLMConfig, CollectConfig } from './types';

const KEYS = {
  llmConfig: 'zhihu_analyzer_llm_config',
  collectConfig: 'zhihu_analyzer_collect_config',
} as const;

export async function getLLMConfig(): Promise<LLMConfig | null> {
  const result = await chrome.storage.local.get(KEYS.llmConfig);
  return result[KEYS.llmConfig] ?? null;
}

export async function setLLMConfig(config: LLMConfig): Promise<void> {
  await chrome.storage.local.set({ [KEYS.llmConfig]: config });
}

export async function getCollectConfig(): Promise<Partial<CollectConfig> | null> {
  const result = await chrome.storage.local.get(KEYS.collectConfig);
  return result[KEYS.collectConfig] ?? null;
}

export async function setCollectConfig(config: Partial<CollectConfig>): Promise<void> {
  await chrome.storage.local.set({ [KEYS.collectConfig]: config });
}

import { describe, it, expect } from 'vitest';
import { generateMarkdown, generateTxt, generateDoc } from '../../src/utils/markdown';
import type { Answer } from '../../src/utils/types';

const mockAnswers: Answer[] = [
  { id: 'a1', author: '张三', content: '第一个回答内容。', time: '2025-03-15', likes: 0 },
  { id: 'a2', author: '李四', content: '第二个回答。', time: '2025-06-20', likes: 0 },
];

describe('generateMarkdown', () => {
  it('generates markdown with headers', () => {
    const md = generateMarkdown(mockAnswers);
    expect(md).toContain('# 知乎回答采集');
    expect(md).toContain('### 1. 张三  —  2025-03-15');
    expect(md).toContain('第一个回答内容。');
    expect(md).toContain('回答ID: a1');
  });
});

describe('generateTxt', () => {
  it('generates plain text', () => {
    const txt = generateTxt(mockAnswers);
    expect(txt).toContain('[1] 张三  —  2025-03-15');
    expect(txt).toContain('第一个回答内容。');
    expect(txt).toContain('---');
  });
});

describe('generateDoc', () => {
  it('generates HTML document', () => {
    const doc = generateDoc(mockAnswers);
    expect(doc).toContain('<html>');
    expect(doc).toContain('<h3>1. 张三  —  2025-03-15</h3>');
    expect(doc).toContain('<p>第一个回答内容。</p>');
  });
});

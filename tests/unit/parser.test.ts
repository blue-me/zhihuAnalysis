import { describe, it, expect } from 'vitest';
import { parseAllAnswers, filterByTime } from '../../src/content-script/parser';
import fs from 'fs';
import path from 'path';

const fixture = fs.readFileSync(
  path.join(__dirname, '..', 'fixtures', 'zhihu_answers.html'),
  'utf-8',
);

describe('parseAllAnswers', () => {
  it('extracts all answers from fixture', () => {
    document.body.innerHTML = fixture;
    const answers = parseAllAnswers();
    expect(answers).toHaveLength(3);
  });

  it('extracts author name', () => {
    document.body.innerHTML = fixture;
    const answers = parseAllAnswers();
    expect(answers[0].author).toBe('测试用户一');
    expect(answers[2].author).toBe('测试用户三'); // 跳过头像链接
  });

  it('extracts content', () => {
    document.body.innerHTML = fixture;
    const answers = parseAllAnswers();
    expect(answers[0].content).toContain('第一条回答正文');
    expect(answers[1].content).toBe('这是第二条回答正文，作者提出了不同的观点。'); // meta 被截掉
  });

  it('extracts time', () => {
    document.body.innerHTML = fixture;
    const answers = parseAllAnswers();
    expect(answers[0].time).toBe('2025-03-15 10:30');
    expect(answers[1].time).toBe('2025-06-20 14:00');
  });

  it('extracts unique IDs', () => {
    document.body.innerHTML = fixture;
    const answers = parseAllAnswers();
    const ids = answers.map(a => a.id);
    expect(new Set(ids).size).toBe(3);
  });
});

describe('filterByTime', () => {
  const answers = [
    { id: '1', author: 'a', content: '', time: '2025-03-15 10:30', likes: 0 },
    { id: '2', author: 'b', content: '', time: '2025-06-20 14:00', likes: 0 },
    { id: '3', author: 'c', content: '', time: '2024-12-01 08:00', likes: 0 },
  ];

  it('filters by date range', () => {
    const result = filterByTime(answers, '2025-01-01', '2025-12-31');
    expect(result).toHaveLength(2);
  });

  it('returns all when no filter', () => {
    expect(filterByTime(answers)).toHaveLength(3);
  });

  it('respects dateFrom only', () => {
    const result = filterByTime(answers, '2025-01-01');
    expect(result).toHaveLength(2);
  });

  it('respects dateTo only', () => {
    const result = filterByTime(answers, undefined, '2025-01-01');
    expect(result).toHaveLength(1);
  });
});

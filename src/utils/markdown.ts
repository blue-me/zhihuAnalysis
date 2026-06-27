import type { Answer } from './types';

export function generateMarkdown(answers: Answer[], title?: string): string {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const header = [
    `# ${title ?? '知乎回答采集'}`,
    `> 采集时间：${now}`,
    `> 回答总数：${answers.length}`,
    '',
    '---',
    '',
  ].join('\n');

  const body = answers
    .map((a, i) => [
      `### ${i + 1}. ${a.author}  —  ${a.time}`,
      '',
      a.content,
      '',
      `> 回答ID: ${a.id}`,
      '',
      '---',
      '',
    ].join('\n'))
    .join('\n');

  return header + body;
}

export function generateTxt(answers: Answer[]): string {
  const lines = answers.map((a, i) => {
    return [
      `[${i + 1}] ${a.author}  —  ${a.time}`,
      '',
      a.content,
      '',
      `ID: ${a.id}`,
      '---',
    ].join('\n');
  });
  return lines.join('\n\n');
}

export function generateDoc(answers: Answer[]): string {
  const body = answers.map((a, i) =>
    `<h3>${i + 1}. ${a.author}  —  ${a.time}</h3><p>${a.content.replace(/\n/g, '<br>')}</p><p><small>ID: ${a.id}</small></p><hr>`
  ).join('\n');
  return `<html><head><meta charset="utf-8"><title>知乎回答采集</title></head><body>${body}</body></html>`;
}

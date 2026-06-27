---
name: vitest-setup
description: 'Set up Vitest with jsdom + chrome.* API mocks for browser extension testing. Use when: initializing test infrastructure, writing unit tests, mocking chrome.storage/chrome.runtime/chrome.downloads, configuring jsdom environment, creating vitest.config.ts.'
---

# Vitest Setup for Browser Extension Testing

## When to Use

- Setting up test infrastructure for this zhihu-analyzer extension
- Writing unit tests for any module that touches `chrome.*` APIs
- Configuring jsdom for DOM-dependent tests (parser.ts)
- Mocking browser extension APIs

## Test File Convention

```
tests/
├── setup.ts          ← Global mock setup (chrome.*, jsdom)
├── unit/
│   ├── parser.test.ts
│   ├── sim-human.test.ts
│   ├── markdown.test.ts
│   └── logger.test.ts
├── integration/
│   └── collector.test.ts
└── fixtures/
    └── zhihu_answer_items.html
```

## Step 1: Install Dependencies

```bash
npm install -D vitest jsdom
```

## Step 2: vitest.config.ts

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
  },
});
```

## Step 3: tests/setup.ts — Mock chrome.* APIs

Only mock what the test module actually calls:

```typescript
import { vi } from 'vitest';

// Mock chrome.storage.local
const storageData: Record<string, any> = {};
(globalThis as any).chrome = {
  storage: {
    local: {
      get: vi.fn(async (keys) => {
        const result: Record<string, any> = {};
        const keyList = Array.isArray(keys) ? keys : [keys];
        for (const k of keyList) result[k] = storageData[k];
        return result;
      }),
      set: vi.fn(async (items) => {
        Object.assign(storageData, items);
      }),
      remove: vi.fn(async (keys) => {
        const keyList = Array.isArray(keys) ? keys : [keys];
        for (const k of keyList) delete storageData[k];
      }),
    },
  },
  runtime: {
    sendMessage: vi.fn(() => Promise.resolve()),
    onMessage: {
      addListener: vi.fn(),
    },
  },
  downloads: {
    download: vi.fn(),
  },
};
```

## Step 4: HTML Fixture Usage

```typescript
import { describe, it, expect } from 'vitest';
import { parseAllAnswers } from '../src/content-script/parser';
import fs from 'fs';

const fixture = fs.readFileSync('tests/fixtures/zhihu_answer.html', 'utf-8');

describe('parser', () => {
  it('extracts answers from fixture', () => {
    document.body.innerHTML = fixture;
    const answers = parseAllAnswers();
    expect(answers.length).toBeGreaterThan(0);
    expect(answers[0].author).toBeTruthy();
    expect(answers[0].content).toBeTruthy();
  });
});
```

## What to Test vs Not

| Test | How |
|------|-----|
| `parser.ts` — extract answer data | jsdom + HTML fixture |
| `sim-human.ts` — random delays | Pure function, no mock needed |
| `markdown.ts` — generateMarkdown/generateTxt/generateDoc | Pure function, pass mock answers array |
| `logger.ts` — ring buffer | Mock chrome.storage.local only |
| `collector.ts` — full flow | Not unit-testable; use Playwright integration test with fixture |
| `panel.js` — UI logic | Not unit-testable; manual or Playwright E2E |

## Anti-patterns

- ❌ Don't mock `document` or `window` — use jsdom environment instead
- ❌ Don't import the real `chrome` global — it doesn't exist in Node.js
- ❌ Don't test Vite build output — test source `.ts` files directly

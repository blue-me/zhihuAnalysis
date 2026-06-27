---
name: fixture-generator
description: 'Generate HTML fixtures from zhihu.com pages for offline regression testing. Use when: creating/updating test fixtures, verifying DOM selectors after zhihu UI changes, running selector smoke tests, saving zhihu page snapshots for parser tests.'
---

# HTML Fixture Generator for Zhihu Pages

## When to Use

- Creating initial test fixtures from zhihu question pages
- Updating fixtures after zhihu changes their DOM structure
- Running selector smoke tests to detect DOM changes
- Debugging parser extraction issues

## Setup

Fixtures are saved as HTML files that contain the full DOM structure of a zhihu page at a specific point in time. Tests run against these fixtures offline — no network, no login needed.

```bash
tests/fixtures/
├── zhihu_answers_basic.html       # 5-10 answers with text only
├── zhihu_answers_with_images.html # Answers with embedded images
├── zhihu_answers_date_range.html  # Answers spanning different dates
└── zhihu_empty.html              # Zero answers (edge case)
```

## Procedure: Generate a Fixture

Use Playwright (Python or Node.js) with a logged-in browser context:

```python
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    # Use your existing Chrome profile (already logged into zhihu)
    context = p.chromium.launch_persistent_context(
        user_data_dir=r"C:\Users\15407\AppData\Local\Google\Chrome\User Data",
        channel="chrome",
    )
    page = context.new_page()
    
    # Open target question page
    page.goto("https://www.zhihu.com/question/458786106")
    page.wait_for_timeout(5000)  # wait for lazy loading
    
    # Scroll to load more answers
    for _ in range(5):
        page.evaluate("window.scrollBy(0, 1000)")
        page.wait_for_timeout(2000)
    
    # Save fixture
    html = page.content()
    with open("tests/fixtures/zhihu_answers_basic.html", "w", encoding="utf-8") as f:
        f.write(html)
    
    context.close()
```

## Procedure: Run Selector Smoke Test

After zhihu UI changes, verify selectors still work:

```python
from playwright.sync_api import sync_playwright

SELECTORS = {
    "answer_item": ".ContentItem.AnswerItem",
    "answer_content": ".RichContent",
    "answer_author": 'a[href*="/people/"]',
    "answer_time": 'a[aria-label*="发布于"], a[aria-label*="编辑于"]',
}

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    page.goto("file:///tests/fixtures/zhihu_answers_basic.html")
    
    for name, sel in SELECTORS.items():
        count = page.evaluate(f"document.querySelectorAll(`{sel}`).length")
        status = "✅" if count > 0 else "❌ FAILED"
        print(f"{status} {name}: {count} found")
    
    browser.close()
```

If any selector returns 0 → zhihu changed their DOM → update fixture + selectors.

## Fixture Best Practices

- **One-time capture**: Save the page once, use for months of regression tests
- **Small and focused**: Don't save 10MB pages. 2-3 answers is enough for parser tests
- **Update when selectors change**: If smoke test fails, recapture fixture with new DOM
- **Keep login out of daily tests**: Fixtures mean tests never hit zhihu.com during CI

## Anti-patterns

- ❌ Don't hit zhihu.com during CI — always use fixtures
- ❌ Don't commit user cookies or API keys in fixture files
- ❌ Don't use fixture for integration tests that need real scrolling — use Playwright with fixture for those

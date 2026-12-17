import { act } from "react";
import { KISS_UI_SELECTOR } from "./kissUi";
import {
  RuleHighlights,
  isEditorElement,
  isPageElement,
} from "./ruleEditorDom";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
jest.mock("./msg", () => ({ sendBgMsg: jest.fn() }));

// 图片翻译 UI 根已随删除面移除；本闸保留规则高亮宿主与 notranslate 的独立性断言。
test("rule highlight roots are excluded independently of notranslate", () => {
  const originalObserver = global.IntersectionObserver;
  const originalResizeObserver = global.ResizeObserver;
  global.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  global.ResizeObserver = global.IntersectionObserver;
  let highlights;
  try {
    highlights = new RuleHighlights();
    const roots = [highlights.host];
    for (const root of roots) {
      root.classList.remove("notranslate");
      expect(root.matches(KISS_UI_SELECTOR)).toBe(true);
      const child = document.createElement("span");
      root.append(child);
      expect(isEditorElement(child)).toBe(true);
      expect(isPageElement(child)).toBe(false);
    }
    const page = document.createElement("span");
    page.className =
      "notranslate kiss-translator-original kiss-translator-highlight";
    document.body.append(page);
    expect(page.matches(KISS_UI_SELECTOR)).toBe(false);
    expect(isEditorElement(page)).toBe(false);
    page.remove();
  } finally {
    highlights?.destroy();
    global.IntersectionObserver = originalObserver;
    global.ResizeObserver = originalResizeObserver;
  }
});

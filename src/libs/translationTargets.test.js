import {
  isInInlineHidden,
  isInlineHidden,
  getInlineVisibleText,
  getRenderedVisibleText,
  cloneWithoutInlineHidden,
  visitTranslationTargets,
  getNodeLayout,
  hasBlockLayout,
  consumeScanBudget,
} from "./translationTargets";

test.each([
  ['<span display="block" style="display:inline"></span>', "inline"],
  ['<div display="inline" style="display:block"></div>', "block"],
  ["<unknown-box hidden></unknown-box>", "hidden"],
  ['<span style="display:contents"></span>', "contents"],
  ['<span style="display:math"></span>', "atomic"],
  ['<span style="display:block math"></span>', "block"],
  ['<span style="display:block ruby"></span>', "block"],
])(
  "reads computed layout independently of HTML display attributes: %s",
  (html, layout) => {
    document.body.innerHTML = html;
    expect(getNodeLayout(document.body.firstElementChild)).toBe(layout);
  }
);

test.each([
  "ruby",
  "ruby-base",
  "ruby-text",
  "ruby-base-container",
  "ruby-text-container",
])("keeps internal ruby boxes out of paragraph boundaries: %s", (display) => {
  document.body.innerHTML = `<span style="display:${display}">Annotation</span>`;
  const node = document.body.firstElementChild;
  expect(getNodeLayout(node)).toBe("atomic");
  expect(hasBlockLayout(node)).toBe(false);
  const visit = jest.fn();
  document.body.innerHTML = `<main id="root">Before <span style="display:${display}">annotation</span> after</main>`;
  const root = document.querySelector("main");
  visitTranslationTargets(
    root,
    {
      autoScan: "true",
      ignoreSelector: "script",
      wrapperClass: "kiss-translator-wrapper",
      isBlock: (child) => hasBlockLayout(child),
      hasText: () => true,
    },
    visit
  );
  expect(visit.mock.calls.map(([target]) => target)).toEqual([root]);
});

test("reads iframe styles through the element's own window", () => {
  const frame = document.createElement("iframe");
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  const doc = win.document;
  doc.body.innerHTML =
    '<style>.hidden { display:none }</style><span class="hidden">Source</span>';
  // Keep hiding in the stylesheet so both helpers must consult the right view.
  const source = doc.querySelector("span");
  const ownerStyle = jest.spyOn(win, "getComputedStyle");
  const parentStyle = jest
    .spyOn(window, "getComputedStyle")
    .mockImplementation(() => {
      throw new Error("Must use the owner document's window");
    });
  try {
    expect(getNodeLayout(source)).toBe("hidden");
    expect(isInlineHidden(source)).toBe(true);
    source.className = "";
    source.style.display = "block";
    expect(getNodeLayout(source)).toBe("block");
    expect(isInlineHidden(source)).toBe(false);
    expect(ownerStyle).toHaveBeenCalledTimes(4);
    expect(parentStyle).not.toHaveBeenCalled();
  } finally {
    parentStyle.mockRestore();
    ownerStyle.mockRestore();
    frame.remove();
  }
});

test("falls back to the current window for a document without a view", () => {
  const doc = document.implementation.createHTMLDocument();
  const source = doc.createElement("span");
  expect(doc.defaultView).toBeNull();
  const style = jest
    .spyOn(window, "getComputedStyle")
    .mockReturnValue({ display: "inline" });
  try {
    expect(getNodeLayout(source)).toBe("inline");
    expect(isInlineHidden(source)).toBe(false);
    expect(style).toHaveBeenCalledWith(source);
  } finally {
    style.mockRestore();
  }
});

test.each([
  "inline",
  "contents",
  "inline-block",
  "inline-flex",
  "inline-grid",
  "inline-table",
])(
  "finds structural blocks without entering atomic inline boxes: %s",
  (display) => {
    document.body.innerHTML = `<unknown-box style="display:${display}"><span><div>Block</div></span></unknown-box>`;
    expect(hasBlockLayout(document.body.firstElementChild)).toBe(
      ["inline", "contents"].includes(display)
    );
  }
);

test("explicit boundaries override hidden layout and preserved inline content", () => {
  document.body.innerHTML = '<span class="forced" style="display:none"></span>';
  expect(
    hasBlockLayout(
      document.body.firstElementChild,
      (node) => node.matches?.(".forced"),
      () => true
    )
  ).toBe(true);
});

test.each(["display:none", "display: none !important"])(
  "filters parsed inline display and preserves the live source: %s",
  (style) => {
    document.body.innerHTML = `<p>Visible <span style="${style}"><b>Secret</b></span><code>code<span style="${style}">Secret</span></code></p>`;
    const source = document.querySelector("p");
    expect(getInlineVisibleText(source)).toBe("Visible code");
    const clone = cloneWithoutInlineHidden(source);
    expect(clone.textContent).toBe("Visible code");
    expect(source.textContent).toBe("Visible SecretcodeSecret");
    expect(isInInlineHidden(source.querySelector("b"))).toBe(true);
  }
);

test("checks shadow hosts without caching their display", () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = "<p>Shadow text</p>";
  host.style.display = "none";
  expect(isInInlineHidden(shadow.querySelector("p"))).toBe(true);
  expect(getInlineVisibleText(shadow)).toBe("");
  host.style.display = "block";
  expect(getInlineVisibleText(shadow)).toBe("Shadow text");
});

test.each(["true", "false"])(
  "scan and preview skip hidden targets: autoScan=%s",
  (autoScan) => {
    document.body.innerHTML =
      '<main><section style="display:none"><p>Secret</p></section><p id="visible">Visible</p></main>';
    const visit = jest.fn();
    const options = {
      autoScan,
      selector: "p",
      ignoreSelector: "script",
      isBlock: () => true,
      hasText: (node) =>
        Array.from(node.childNodes).some(
          (child) => child.nodeType === 3 && child.textContent.trim()
        ),
      wrapperClass: "kiss-translator-wrapper",
    };
    visitTranslationTargets(document.querySelector("main"), options, visit);
    expect(visit.mock.calls.map(([node]) => node.id)).toEqual(["visible"]);
  }
);

test("filters stylesheet-hidden source without changing the live DOM", () => {
  document.body.innerHTML =
    '<style>.hidden { display:none }</style><p>Visible<span class="hidden">Secret</span></p>';
  const source = document.querySelector("p");
  expect(getInlineVisibleText(source)).toBe("Visible");
  expect(cloneWithoutInlineHidden(source).textContent).toBe("Visible");
  expect(source.textContent).toBe("VisibleSecret");
  source.firstElementChild.classList.remove("hidden");
  expect(getInlineVisibleText(source)).toBe("VisibleSecret");
});

test("does not infer display:none from ARIA or visibility", () => {
  document.body.innerHTML =
    '<p aria-hidden="true" style="visibility:hidden">Source</p>';
  expect(getInlineVisibleText(document.querySelector("p"))).toBe("Source");
});

test.each([null, undefined])("handles an absent source: %s", (node) => {
  expect(getInlineVisibleText(node)).toBe("");
  expect(cloneWithoutInlineHidden(node)).toBe(node);
});

test("skips entire ignored subtrees without consulting their descendants", () => {
  document.body.innerHTML =
    '<p>Visible<span class="ignored"><b>SECRET</b></span> source</p>';
  const skip = jest.fn((node) => node.matches(".ignored"));
  expect(getInlineVisibleText(document.querySelector("p"), skip)).toBe(
    "Visible source"
  );
  expect(skip.mock.calls.map(([node]) => node.tagName)).toEqual(["P", "SPAN"]);
  expect(document.querySelector("b").textContent).toBe("SECRET");
});

test.each([
  ["open", "normal", "pre-wrap", "First line.\n\nSecond paragraph."],
  ["open", "pre-wrap", "normal", "First line. Second paragraph."],
  ["closed", "normal", "pre-wrap", "First line.\n\nSecond paragraph."],
  ["closed", "pre-wrap", "normal", "First line. Second paragraph."],
])(
  "getRenderedVisibleText uses %s shadow slot white-space over host (%s host, %s slot)",
  (mode, hostWhiteSpace, slotWhiteSpace, expected) => {
    const host = document.createElement("div");
    host.style.whiteSpace = hostWhiteSpace;
    host.textContent = "First line.\n\nSecond paragraph.";
    document.body.replaceChildren(host);
    const shadow = host.attachShadow({ mode });
    shadow.innerHTML = `<div style="white-space: ${slotWhiteSpace}"><slot></slot></div>`;

    const prevChrome = globalThis.chrome;
    if (mode === "closed") {
      globalThis.chrome = {
        ...prevChrome,
        dom: {
          openOrClosedShadowRoot: (el) => (el === host ? shadow : null),
        },
      };
    }

    try {
      expect(getRenderedVisibleText(host)).toBe(expected);
      // getInlineVisibleText 保持源码原样，避免影响长段落长度统计口径
      expect(getInlineVisibleText(host)).toBe(
        "First line.\n\nSecond paragraph."
      );
    } finally {
      if (mode === "closed") {
        globalThis.chrome = prevChrome;
      }
    }
  }
);

test("getRenderedVisibleText preserves explicit <br> breaks while collapsing source newlines", () => {
  document.body.innerHTML =
    "<p>First line\n  wrapped<br>\n  Second line<br style='display:none'>Third</p>";
  const p = document.querySelector("p");
  expect(getRenderedVisibleText(p)).toBe(
    "First line wrapped\nSecond lineThird"
  );
});

test("getRenderedVisibleText preserves visible indentation after <br> in pre-wrap but collapses it in pre-line", () => {
  document.body.innerHTML =
    '<div id="wrap" style="white-space: pre-wrap">First<br>  Second</div><div id="line" style="white-space: pre-line">First<br>  Second</div>';
  expect(getRenderedVisibleText(document.getElementById("wrap"))).toBe(
    "First\n  Second"
  );
  expect(getRenderedVisibleText(document.getElementById("line"))).toBe(
    "First\nSecond"
  );
});

test("normalizeRenderedTextNode preserves lone CR as a break in pre-line and keeps CRLF as LF", () => {
  document.body.innerHTML = '<p style="white-space: pre-line"></p>';
  const p = document.querySelector("p");
  p.textContent = "First\rSecond\r\nThird";
  expect(getRenderedVisibleText(p)).toBe("First\nSecond\nThird");
});

test("normalizeRenderedTextNode folds consecutive spaces and tabs in collapse mode", () => {
  document.body.innerHTML = "<p>a    b</p><p>c\t\td</p>";
  expect(getRenderedVisibleText(document.querySelectorAll("p")[0])).toBe("a b");
  expect(getRenderedVisibleText(document.querySelectorAll("p")[1])).toBe("c d");
});

test("normalizeRenderedTextNode keeps consecutive spaces in pre and pre-wrap", () => {
  document.body.innerHTML =
    '<p style="white-space: pre">a    b</p><p style="white-space: pre-wrap">c\t\td</p>';
  expect(getRenderedVisibleText(document.querySelectorAll("p")[0])).toBe(
    "a    b"
  );
  expect(getRenderedVisibleText(document.querySelectorAll("p")[1])).toBe(
    "c\t\td"
  );
});

test("normalizeRenderedTextNode folds consecutive spaces in pre-line but keeps breaks", () => {
  // pre-line 折叠连续可折叠空白、保留换行（CSS 正确语义）。
  document.body.innerHTML = '<p style="white-space: pre-line"></p>';
  const p = document.querySelector("p");
  p.textContent = "a    b\n  c";
  expect(getRenderedVisibleText(p)).toBe("a b\nc");
});

test("normalizeRenderedTextNode does not fold non-breaking space", () => {
  document.body.innerHTML = "<p>a\u00a0b</p>";
  expect(getRenderedVisibleText(document.querySelector("p"))).toBe("a\u00a0b");
});

test("getRenderedVisibleText strips leading tab after <br> in collapse mode", () => {
  document.body.innerHTML = "<p>First<br>\tSecond</p>";
  expect(getRenderedVisibleText(document.querySelector("p"))).toBe(
    "First\nSecond"
  );
});

test("getRenderedVisibleText keeps leading non-breaking space after <br>", () => {
  // NBSP（U+00A0）非可折叠空白，<br> 后保留（不破坏 &nbsp;）。
  document.body.innerHTML = "<p>First<br>\u00a0Second</p>";
  expect(getRenderedVisibleText(document.querySelector("p"))).toBe(
    "First\n\u00a0Second"
  );
});

test("visitTranslationTargets tolerates a malformed selector without throwing", () => {
  document.body.innerHTML = "<main><p>Visible</p></main>";
  const visit = jest.fn();
  const options = {
    autoScan: "false",
    selector: "[",
    ignoreSelector: "script",
    isBlock: () => true,
    hasText: (node) =>
      Array.from(node.childNodes).some(
        (child) => child.nodeType === 3 && child.textContent.trim()
      ),
    wrapperClass: "kiss-translator-wrapper",
  };
  expect(() =>
    visitTranslationTargets(document.querySelector("main"), options, visit)
  ).not.toThrow();
  expect(visit).not.toHaveBeenCalled();
});

test("visitTranslationTargets still honors a legal selector after a malformed one", () => {
  document.body.innerHTML = "<main><p>Visible</p><span>Other</span></main>";
  const visit = jest.fn();
  const base = {
    autoScan: "false",
    ignoreSelector: "script",
    isBlock: () => true,
    hasText: (node) =>
      Array.from(node.childNodes).some(
        (child) => child.nodeType === 3 && child.textContent.trim()
      ),
    wrapperClass: "kiss-translator-wrapper",
  };
  expect(() =>
    visitTranslationTargets(
      document.querySelector("main"),
      { ...base, selector: "[" },
      visit
    )
  ).not.toThrow();
  expect(visit).not.toHaveBeenCalled();
  visitTranslationTargets(
    document.querySelector("main"),
    { ...base, selector: "p" },
    visit
  );
  expect(visit.mock.calls.map(([node]) => node.tagName)).toEqual(["P"]);
});

test("reuses layout cache in visitTranslationTargets for deeply nested inline DOM", () => {
  // 40-level inline nested DOM: each span is a single-child wrapper.
  // Each node should be read at most once via the cached getLayout path.
  let html = "text";
  for (let i = 0; i < 40; i++) html = `<span>${html}</span>`;
  document.body.innerHTML = html;

  const realGetComputedStyle = window.getComputedStyle.bind(window);
  let callCount = 0;
  const spy = jest
    .spyOn(window, "getComputedStyle")
    .mockImplementation((...args) => {
      callCount++;
      return realGetComputedStyle(...args);
    });

  try {
    const root = document.body.firstElementChild;
    const visit = jest.fn();
    // Mirror the production wiring: one scan owns a cached layout snapshot
    // and a per-scan block cache injected into the traversal.
    const layouts = new WeakMap();
    const blockCache = new WeakMap();
    const readLayout = (node) => {
      if (!layouts.has(node)) layouts.set(node, getNodeLayout(node));
      return layouts.get(node);
    };
    visitTranslationTargets(
      root,
      {
        autoScan: "true",
        ignoreSelector: "script",
        wrapperClass: "kiss-translator-wrapper",
        getLayout: readLayout,
        isBlock: (child) =>
          hasBlockLayout(child, undefined, undefined, readLayout, blockCache),
        hasText: (node) =>
          Array.from(node.childNodes).some(
            (c) => c.nodeType === 3 && c.textContent.trim()
          ),
      },
      visit
    );

    // One cached layout read per element: 40 spans + body + html ancestors
    // walked by isInInlineHidden(root). Without readLayout reuse in the
    // hidden-ancestor walk, each ancestor re-reads live styles (~+42).
    expect(callCount).toBeLessThanOrEqual(42);
    // Positive activity lock: deepest text node must be visited.
    expect(visit.mock.calls.length).toBeGreaterThan(0);
  } finally {
    spy.mockRestore();
  }
});

test("hasBlockLayout blockCache prevents redundant getComputedStyle on repeated calls", () => {
  // hasBlockLayout with blockCache must not increase the getComputedStyle
  // count on repeated calls for the same node.
  let html = "text";
  for (let i = 0; i < 10; i++) html = `<span>${html}</span>`;
  document.body.innerHTML = html;

  const realGetComputedStyle = window.getComputedStyle.bind(window);
  let callCount = 0;
  const spy = jest
    .spyOn(window, "getComputedStyle")
    .mockImplementation((...args) => {
      callCount++;
      return realGetComputedStyle(...args);
    });

  try {
    const root = document.body.firstElementChild;
    const blockCache = new WeakMap();

    // First call: populates cache via readLayout (uses getComputedStyle).
    hasBlockLayout(root, undefined, undefined, undefined, blockCache);
    const firstCallCount = callCount;

    // Second call: should hit cache and not call getComputedStyle again.
    hasBlockLayout(root, undefined, undefined, undefined, blockCache);
    expect(callCount).toBe(firstCallCount);
  } finally {
    spy.mockRestore();
  }
});

test("hasBlockLayout caches ancestors when a block descendant triggers early exit", () => {
  // inline span wrapping a block div: hasBlockLayout(outer) is true via the
  // block child. The early-exit path must still complete the ancestors'
  // cache entries, so a repeated call reads no layout again.
  document.body.innerHTML =
    '<span id="outer"><div id="inner">text</div></span>';
  const outer = document.getElementById("outer");

  const realGetComputedStyle = window.getComputedStyle.bind(window);
  let callCount = 0;
  const spy = jest
    .spyOn(window, "getComputedStyle")
    .mockImplementation((...args) => {
      callCount++;
      return realGetComputedStyle(...args);
    });

  try {
    const blockCache = new WeakMap();
    // First call: block child triggers early exit with true.
    expect(
      hasBlockLayout(outer, undefined, undefined, undefined, blockCache)
    ).toBe(true);
    const firstCallCount = callCount;
    expect(firstCallCount).toBeGreaterThan(0);

    // Second call: ancestors must be cache-complete; zero new layout reads.
    expect(
      hasBlockLayout(outer, undefined, undefined, undefined, blockCache)
    ).toBe(true);
    expect(callCount).toBe(firstCallCount);
  } finally {
    spy.mockRestore();
  }
});

function buildTextBlockDom(paragraphCount) {
  const container = document.createElement("div");
  for (let i = 0; i < paragraphCount; i++) {
    const p = document.createElement("p");
    p.textContent = `Text ${i}`;
    container.appendChild(p);
  }
  document.body.replaceChildren(container);
  return container;
}

const defaultScanOptions = {
  autoScan: "true",
  ignoreSelector: "script",
  wrapperClass: "kiss-translator-wrapper",
  isBlock: () => true,
  hasText: (node) =>
    Array.from(node.childNodes).some(
      (c) => c.nodeType === 3 && c.textContent.trim()
    ),
};

test("malformed ignoreSelector is judged invalid once per batch without per-node matching", () => {
  const container = buildTextBlockDom(2000);

  const realMatches = Element.prototype.matches;
  const realClosest = Element.prototype.closest;
  let matchesCalls = 0;
  let closestCalls = 0;
  Element.prototype.matches = function (selector, ...rest) {
    if (selector === "[") matchesCalls++;
    return realMatches.call(this, selector, ...rest);
  };
  Element.prototype.closest = function (selector, ...rest) {
    if (selector === "[") closestCalls++;
    return realClosest.call(this, selector, ...rest);
  };

  try {
    const visit = jest.fn();
    // 畸形串不得在逐节点 matches/closest 上反复抛出。
    expect(() =>
      visitTranslationTargets(
        container,
        { ...defaultScanOptions, ignoreSelector: "[" },
        visit
      )
    ).not.toThrow();
    // 每批至多一次有效性探针；逐节点匹配为零。
    expect(matchesCalls).toBeLessThanOrEqual(1);
    expect(closestCalls).toBe(0);
    // 正常节点仍被访问（守卫不得吞掉整批扫描）。
    expect(visit.mock.calls.length).toBeGreaterThan(0);
  } finally {
    Element.prototype.matches = realMatches;
    Element.prototype.closest = realClosest;
  }
});

test("legal ignoreSelector keeps existing skip behavior", () => {
  const container = buildTextBlockDom(3);
  container.firstElementChild.classList.add("skip");
  const visit = jest.fn();
  visitTranslationTargets(
    container,
    { ...defaultScanOptions, ignoreSelector: ".skip" },
    visit
  );
  expect(visit.mock.calls.map(([node]) => node.textContent)).toEqual([
    "Text 1",
    "Text 2",
  ]);
});

test("layout budget charges only real reads; cache hits are free", () => {
  buildTextBlockDom(30);
  const container = document.body.firstElementChild;

  const onBudgetExceeded = jest.fn();
  const budget = {
    remaining: 10000,
    selectorRemaining: 10000,
    visitedRemaining: 10000,
    exhausted: false,
  };
  const layouts = new WeakMap();
  let realReads = 0;
  // 镜像生产读取器：仅缓存未命中扣布局预算并真实读取。
  const readLayout = (node) => {
    if (!layouts.has(node)) {
      if (!consumeScanBudget(budget, 1, "layout", onBudgetExceeded))
        return "hidden";
      layouts.set(node, getNodeLayout(node));
      realReads += 1;
    }
    return layouts.get(node);
  };

  visitTranslationTargets(
    container,
    {
      ...defaultScanOptions,
      getLayout: readLayout,
      budget,
      onBudgetExceeded,
    },
    jest.fn()
  );

  // 计费诚实化锁：扣费数 == 真实读取数；任何缓存命中扣费都会打破等式。
  expect(10000 - budget.remaining).toBe(realReads);
  expect(realReads).toBeGreaterThan(0);
});

test("layout exhaustion stops discovery conservatively", () => {
  buildTextBlockDom(300);
  const container = document.body.firstElementChild;

  const onBudgetExceeded = jest.fn();
  const budget = {
    remaining: 50,
    selectorRemaining: 10000,
    visitedRemaining: 10000,
    exhausted: false,
  };
  const layouts = new WeakMap();
  const readLayout = (node) => {
    if (!layouts.has(node)) {
      if (!consumeScanBudget(budget, 1, "layout", onBudgetExceeded))
        return "hidden";
      layouts.set(node, getNodeLayout(node));
    }
    return layouts.get(node);
  };
  const visit = jest.fn();
  visitTranslationTargets(
    container,
    {
      ...defaultScanOptions,
      getLayout: readLayout,
      budget,
      onBudgetExceeded,
    },
    visit
  );

  // 耗尽只诊断一次。
  expect(onBudgetExceeded).toHaveBeenCalledTimes(1);
  expect(budget.exhausted).toBe(true);
  // 保守停止：扁平块 DOM 中子节点过滤先于访问，耗尽后不再发现任何目标。
  expect(visit).not.toHaveBeenCalled();
});

test("scan budget truncates traversal and reports exhaustion once", () => {
  buildTextBlockDom(300);
  const container = document.body.firstElementChild;

  const onBudgetExceeded = jest.fn();
  const budget = {
    remaining: 10000,
    selectorRemaining: 10000,
    visitedRemaining: 100,
    exhausted: false,
  };
  const layouts = new WeakMap();
  const readLayout = (node) => {
    if (!layouts.has(node)) {
      if (!consumeScanBudget(budget, 1, "layout", onBudgetExceeded))
        return "hidden";
      layouts.set(node, getNodeLayout(node));
    }
    return layouts.get(node);
  };
  const visit = jest.fn();
  visitTranslationTargets(
    container,
    {
      ...defaultScanOptions,
      getLayout: readLayout,
      budget,
      onBudgetExceeded,
    },
    visit
  );

  // 预算耗尽只诊断一次。
  expect(onBudgetExceeded).toHaveBeenCalledTimes(1);
  // 截断生效：访问数远小于全量 300。
  expect(visit.mock.calls.length).toBeLessThan(300);
  // 正向活性锁：预算触顶前已发现的目标非空。
  expect(visit.mock.calls.length).toBeGreaterThan(0);
});

test("budget exactly equal to actual reads does not degrade", () => {
  buildTextBlockDom(3);
  const container = document.body.firstElementChild;

  const onBudgetExceeded = jest.fn();
  const budget = {
    remaining: 6,
    selectorRemaining: 100,
    visitedRemaining: 100,
    exhausted: false,
  };
  const layouts = new WeakMap();
  const readLayout = (node) => {
    if (!layouts.has(node)) {
      if (!consumeScanBudget(budget, 1, "layout", onBudgetExceeded))
        return "hidden";
      layouts.set(node, getNodeLayout(node));
    }
    return layouts.get(node);
  };
  const visit = jest.fn();
  visitTranslationTargets(
    container,
    {
      ...defaultScanOptions,
      getLayout: readLayout,
      budget,
      onBudgetExceeded,
    },
    visit
  );

  // 唯一读取数 = 祖先walk(3: container/body/html) + 子节点(3) = 6；
  // 恰等于上限不降级（弹出阶段的重复隐藏判定为缓存命中，零扣费）。
  expect(onBudgetExceeded).not.toHaveBeenCalled();
  expect(visit).toHaveBeenCalledTimes(3);
});

test("non-finite budget degrades immediately without visiting nodes", () => {
  buildTextBlockDom(3);
  const container = document.body.firstElementChild;

  const onBudgetExceeded = jest.fn();
  const budget = {
    remaining: NaN,
    selectorRemaining: 100,
    visitedRemaining: 100,
    exhausted: false,
  };
  const layouts = new WeakMap();
  const readLayout = (node) => {
    if (!layouts.has(node)) {
      if (!consumeScanBudget(budget, 1, "layout", onBudgetExceeded))
        return "hidden";
      layouts.set(node, getNodeLayout(node));
    }
    return layouts.get(node);
  };
  const visit = jest.fn();
  visitTranslationTargets(
    container,
    {
      ...defaultScanOptions,
      getLayout: readLayout,
      budget,
      onBudgetExceeded,
    },
    visit
  );

  expect(onBudgetExceeded).toHaveBeenCalledTimes(1);
  expect(visit).not.toHaveBeenCalled();
});

// Large-DOM profiler gate: a homepage-shaped DOM scanned twice with
// identical traversal parameters — once with no caching (baseline) and once
// with the production caching contract (per-scan layout WeakMap + block
// cache, exactly what Translator#targetOptions builds). Caching must not
// change results, must stay within the per-scan budget ceilings, and must
// cut layout reads to at most half of the uncached baseline.
function buildHomepageDom(articleCount) {
  const parts = [
    '<header id="site-header"><nav id="nav"><a href="/">Home</a>' +
      '<a href="/wiki">Wiki</a><a href="/login">Log in</a></nav></header>',
    '<main id="content">',
  ];
  for (let i = 0; i < articleCount; i++) {
    parts.push(
      `<article class="post" data-kiss-post-id="${i}">` +
        `<h2 class="title">Post title number ${i}</h2>` +
        '<div class="body"><p>Post body paragraph with content to translate.</p>' +
        "<ul><li>First point</li><li>Second point</li></ul></div>" +
        '<footer><span class="meta">Posted by user</span></footer>' +
        "</article>"
    );
  }
  parts.push("</main>");
  document.body.innerHTML = parts.join("");
  return document.body;
}

function measureHomepageScan({ cacheLayouts, useBlockCache }) {
  const root = document.body;
  const realGetComputedStyle = window.getComputedStyle.bind(window);
  const realMatches = Element.prototype.matches;
  const realClosest = Element.prototype.closest;
  let layoutReads = 0;
  let selectorMatches = 0;
  const gcsSpy = jest
    .spyOn(window, "getComputedStyle")
    .mockImplementation((...args) => {
      layoutReads++;
      return realGetComputedStyle(...args);
    });
  const matchesSpy = jest
    .spyOn(Element.prototype, "matches")
    .mockImplementation(function (...args) {
      selectorMatches++;
      return realMatches.apply(this, args);
    });
  const closestSpy = jest
    .spyOn(Element.prototype, "closest")
    .mockImplementation(function (...args) {
      selectorMatches++;
      return realClosest.apply(this, args);
    });

  const layouts = cacheLayouts ? new WeakMap() : null;
  const readLayout = (node) => {
    if (layouts) {
      if (!layouts.has(node)) layouts.set(node, getNodeLayout(node));
      return layouts.get(node);
    }
    return getNodeLayout(node);
  };
  const blockCache = useBlockCache ? new WeakMap() : undefined;
  const targets = [];
  const started = Date.now();
  visitTranslationTargets(
    root,
    {
      autoScan: "true",
      ignoreSelector: "script",
      wrapperClass: "kiss-translator-wrapper",
      getLayout: readLayout,
      isBlock: (child) =>
        hasBlockLayout(child, undefined, undefined, readLayout, blockCache),
      hasText: (node) =>
        Array.from(node.childNodes).some(
          (c) => c.nodeType === 3 && c.textContent.trim()
        ),
    },
    (node) => targets.push(node)
  );
  const duration = Date.now() - started;
  gcsSpy.mockRestore();
  matchesSpy.mockRestore();
  closestSpy.mockRestore();
  return {
    layoutReads,
    selectorMatches,
    targetCount: targets.length,
    duration,
  };
}

test("homepage-shaped large DOM: cached scan halves layout reads and stays within budget ceilings", () => {
  buildHomepageDom(220); // ~2000 element nodes.

  // Baseline: no layout cache, no block cache (uncached traversal).
  const before = measureHomepageScan({
    cacheLayouts: false,
    useBlockCache: false,
  });
  // Production contract: per-scan layout WeakMap + block cache.
  const after = measureHomepageScan({
    cacheLayouts: true,
    useBlockCache: true,
  });

  // Caching is result-preserving: identical target set.
  expect(after.targetCount).toBe(before.targetCount);
  expect(after.targetCount).toBeGreaterThan(0); // activity lock
  // Relative gate: cached layout reads at most half of the baseline.
  expect(after.layoutReads).toBeLessThanOrEqual(
    Math.floor(before.layoutReads / 2)
  );
  // Absolute ceilings (default per-scan budget constants).
  expect(after.layoutReads).toBeLessThanOrEqual(4096); // MAX_LAYOUT_READS_PER_SCAN
  expect(after.selectorMatches).toBeLessThanOrEqual(4096); // MAX_SELECTOR_MATCHES_PER_SCAN
  // Sanity: both scans complete in bounded time.
  expect(before.duration).toBeLessThan(30000);
  expect(after.duration).toBeLessThan(30000);
}, 30000);

// --- Scan-cursor continuation contract ---

// Mirror the production readLayout: a per-segment WeakMap cache that charges
// the layout pool only on a real miss and reports "hidden" once exhausted.
function mirrorScan(limits) {
  const layouts = new WeakMap();
  const budget = {
    remaining: limits.remaining,
    selectorRemaining: limits.selectorRemaining ?? 100000,
    visitedRemaining: limits.visitedRemaining ?? 100000,
    exhausted: false,
  };
  const onBudgetExceeded = jest.fn();
  const getLayout = (node) => {
    if (!layouts.has(node)) {
      if (!consumeScanBudget(budget, 1, "layout", onBudgetExceeded))
        return "hidden";
      layouts.set(node, getNodeLayout(node));
    }
    return layouts.get(node);
  };
  return { budget, onBudgetExceeded, getLayout };
}

const scanOpts = (m, extra) => ({
  ...defaultScanOptions,
  budget: m.budget,
  onBudgetExceeded: m.onBudgetExceeded,
  getLayout: m.getLayout,
  ...extra,
});

function buildMixedBlockDom() {
  document.body.innerHTML = "";
  const container = document.createElement("div");
  // Single-child fold chain: div > div > p.
  const outer = document.createElement("div");
  const mid = document.createElement("div");
  const inner = document.createElement("p");
  inner.textContent = "Folded inner text.";
  mid.appendChild(inner);
  outer.appendChild(mid);
  container.appendChild(outer);
  // Multi-child section: many block paragraphs.
  const section = document.createElement("section");
  for (let i = 0; i < 40; i++) {
    const p = document.createElement("p");
    p.textContent = `Section text ${i}.`;
    section.appendChild(p);
  }
  container.appendChild(section);
  document.body.appendChild(container);
  return container;
}

test("cursor resumes an exhausted layout/visited scan and discovers the full set", () => {
  buildTextBlockDom(300);
  const container = document.body.firstElementChild;

  // Reference: full scan with an unbudgeted reader.
  const reference = [];
  visitTranslationTargets(
    container,
    { ...defaultScanOptions, getLayout: (n) => getNodeLayout(n) },
    (n) => reference.push(n)
  );
  expect(reference.length).toBe(300);

  const discovered = [];
  const first = mirrorScan({ remaining: 50 });
  let token = visitTranslationTargets(container, scanOpts(first), (n) =>
    discovered.push(n)
  );
  // A tight budget must yield a breakpoint token, not a silent tail drop.
  expect(Array.isArray(token?.pending)).toBe(true);
  expect(token.pending.length).toBeGreaterThan(0);
  expect(token.pushedBack).toBeTruthy();

  let segments = 1;
  while (token?.pending?.length) {
    segments += 1;
    expect(segments).toBeLessThanOrEqual(20); // termination guard
    const seg = mirrorScan({ remaining: 100 });
    token = visitTranslationTargets(
      container,
      scanOpts(seg, { cursor: token.pending }),
      (n) => discovered.push(n)
    );
  }

  expect(segments).toBeGreaterThanOrEqual(2);
  expect(segments).toBeLessThanOrEqual(10);
  // Eventual coverage equals the unbudgeted full scan, with no duplicates.
  expect(new Set(discovered).size).toBe(discovered.length);
  expect(new Set(discovered)).toEqual(new Set(reference));
});

test("checkpoint cursor preserves fold/block phases without losing or duplicating targets", () => {
  const container = buildMixedBlockDom();

  const reference = [];
  visitTranslationTargets(
    container,
    { ...defaultScanOptions, getLayout: (n) => getNodeLayout(n) },
    (n) => reference.push(n)
  );
  expect(reference.length).toBeGreaterThan(0);

  const discovered = [];
  const first = mirrorScan({ remaining: 3 });
  let token = visitTranslationTargets(container, scanOpts(first), (n) =>
    discovered.push(n)
  );
  expect(Array.isArray(token?.pending)).toBe(true);
  // At least one in-node checkpoint (non-DOM entry) is preserved on the stack.
  const cp = token.pending.find((e) => e && e.nodeType === undefined);
  expect(cp).toBeTruthy();
  expect(["filter", "fold", "block", "emit", "selector"]).toContain(cp.phase);
  expect(Number.isInteger(cp.childIndex)).toBe(true);

  let segments = 1;
  while (token?.pending?.length) {
    segments += 1;
    expect(segments).toBeLessThanOrEqual(20);
    const seg = mirrorScan({ remaining: 1000 });
    token = visitTranslationTargets(
      container,
      scanOpts(seg, { cursor: token.pending }),
      (n) => discovered.push(n)
    );
  }
  expect(segments).toBeGreaterThanOrEqual(2);
  expect(new Set(discovered).size).toBe(discovered.length);
  expect(new Set(discovered)).toEqual(new Set(reference));
});

test("no token returned when budget suffices or strategy skips", () => {
  buildTextBlockDom(10);
  const container = document.body.firstElementChild;

  // Sufficient budget drains the stack naturally → no token.
  expect(
    visitTranslationTargets(
      container,
      scanOpts(mirrorScan({ remaining: 100000 })),
      jest.fn()
    )
  ).toBeUndefined();

  // Hidden root is a strategy skip → no token.
  const hiddenRoot = document.createElement("div");
  hiddenRoot.style.display = "none";
  hiddenRoot.innerHTML = "<p>Hidden text.</p>";
  document.body.appendChild(hiddenRoot);
  expect(
    visitTranslationTargets(
      hiddenRoot,
      scanOpts(mirrorScan({ remaining: 100000 })),
      jest.fn()
    )
  ).toBeUndefined();

  // Root hit by ignoreSelector is a strategy skip → no token.
  const ignored = document.createElement("div");
  ignored.className = "skip";
  ignored.innerHTML = "<p>Skip text.</p>";
  document.body.appendChild(ignored);
  expect(
    visitTranslationTargets(
      ignored,
      scanOpts(mirrorScan({ remaining: 100000 }), { ignoreSelector: ".skip" }),
      jest.fn()
    )
  ).toBeUndefined();

  // Selector mode with sufficient budget → no token.
  expect(
    visitTranslationTargets(
      container,
      scanOpts(mirrorScan({ remaining: 100000 }), {
        autoScan: "false",
        selector: "p",
      }),
      jest.fn()
    )
  ).toBeUndefined();
});

test("same checkpoint signature on consecutive segments signals a stall", () => {
  buildTextBlockDom(300);
  const container = document.body.firstElementChild;

  const first = mirrorScan({ remaining: 50 });
  const token = visitTranslationTargets(container, scanOpts(first), jest.fn());
  expect(token?.pushedBack).toBeTruthy();
  // The pushed-back entry is the top of pending (single source of truth).
  expect(token.pending[token.pending.length - 1]).toBe(token.pushedBack);
  // A checkpoint carries phase/childIndex so the consumer can sign it.
  expect(typeof token.pushedBack.phase).toBe("string");
  expect(Number.isInteger(token.pushedBack.childIndex)).toBe(true);

  const cp = token.pushedBack;
  const sameSignature = (a, b) =>
    Boolean(
      a &&
        b &&
        a.node === b.node &&
        a.phase === b.phase &&
        a.childIndex === b.childIndex
    );

  // Zero-progress replay re-pushes an identical-signature entry (stall signal).
  const stall = mirrorScan({ remaining: 0 });
  const tokenStall = visitTranslationTargets(
    container,
    scanOpts(stall, { cursor: [cp] }),
    jest.fn()
  );
  expect(sameSignature(cp, tokenStall?.pushedBack)).toBe(true);

  // A larger budget advances childIndex, so the signature differs (no stall).
  const progress = mirrorScan({ remaining: 100 });
  const tokenProgress = visitTranslationTargets(
    container,
    scanOpts(progress, { cursor: [cp] }),
    jest.fn()
  );
  expect(sameSignature(cp, tokenProgress?.pushedBack)).toBe(false);
});

test("malformed cursor and cross-mode cursor degrade without panic", () => {
  buildTextBlockDom(20);
  const container = document.body.firstElementChild;

  const reference = [];
  visitTranslationTargets(
    container,
    { ...defaultScanOptions, getLayout: (n) => getNodeLayout(n) },
    (n) => reference.push(n)
  );
  const refSet = new Set(reference);

  // Non-array cursor degrades to a fresh full scan.
  const nonArr = [];
  expect(() =>
    visitTranslationTargets(
      container,
      scanOpts(mirrorScan({ remaining: 100000 }), { cursor: "not-an-array" }),
      (n) => nonArr.push(n)
    )
  ).not.toThrow();
  expect(new Set(nonArr)).toEqual(refSet);

  // A checkpoint missing node is skipped by the entry guard, no throw.
  const noNode = [];
  expect(() =>
    visitTranslationTargets(
      container,
      scanOpts(mirrorScan({ remaining: 100000 }), {
        cursor: [{ phase: "filter", childIndex: 0, children: [] }],
      }),
      (n) => noNode.push(n)
    )
  ).not.toThrow();
  expect(noNode.length).toBe(0);

  // Cross-mode: an autoScan cursor holding a selector checkpoint is ignored,
  // the tree is rescanned (no silent swallow, no degraded judgment).
  const cross = [];
  const selCp = {
    node: container,
    phase: "selector",
    childIndex: 0,
    children: [],
  };
  visitTranslationTargets(
    container,
    scanOpts(mirrorScan({ remaining: 100000 }), { cursor: [selCp] }),
    (n) => cross.push(n)
  );
  expect(new Set(cross)).toEqual(refSet);

  // Selector mode meeting a non-selector checkpoint is ignored, rescanned.
  const selRef = [];
  visitTranslationTargets(
    container,
    {
      ...defaultScanOptions,
      autoScan: "false",
      selector: "p",
      getLayout: (n) => getNodeLayout(n),
    },
    (n) => selRef.push(n)
  );
  const selRefSet = new Set(selRef);
  const selMode = [];
  const filterCp = {
    node: container,
    phase: "filter",
    childIndex: 0,
    children: [],
  };
  visitTranslationTargets(
    container,
    scanOpts(mirrorScan({ remaining: 100000 }), {
      autoScan: "false",
      selector: "p",
      cursor: [filterCp],
    }),
    (n) => selMode.push(n)
  );
  expect(new Set(selMode)).toEqual(selRefSet);
});

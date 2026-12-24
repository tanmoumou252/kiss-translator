// Shared, read-only traversal. The runtime attaches observers in `visit`;
// the editor only collects nodes. Neither traversal creates translation DOM.

// Not page prose. Kept even when the built-in ignore list is omitted
// (manual selectors, scan-all, and plain-text mode).
export const NON_CONTENT_SELECTOR =
  "script, style, noscript, template, textarea, iframe";

// Only used when the DOM implementation supplies no computed display value.
export const BLOCK_LAYOUT_TAGS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "CANVAS",
  "DD",
  "DIV",
  "DL",
  "DT",
  "FIELDSET",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "FORM",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "NOSCRIPT",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "TABLE",
  "TFOOT",
  "UL",
  "VIDEO",
]);

// Layout and content policy are independent: an ignored inline node is not a
// paragraph boundary, and an atomic inline box does not expose internal blocks.
export function getNodeLayout(node) {
  if (node?.nodeType === 11) return "contents";
  if (node?.nodeType !== 1) return "inline";
  const win = node.ownerDocument?.defaultView || window;
  const display = win.getComputedStyle(node).display;
  if (display === "none") return "hidden";
  if (display === "contents") return "contents";
  if (!display)
    return BLOCK_LAYOUT_TAGS.has(node.tagName.toUpperCase())
      ? "block"
      : "inline";
  if (display === "inline" || display === "inline flow") return "inline";
  if (
    display.startsWith("inline") ||
    display.startsWith("ruby") ||
    display === "math"
  )
    return "atomic";
  return "block";
}

// Inline flow and display:contents can contain real block boundaries. Walk
// either kind of wrapper, stopping at kept/ignored content and atomic boxes.
export function hasBlockLayout(
  node,
  isForcedBlock,
  isPreservedInline,
  readLayout = getNodeLayout,
  blockCache
) {
  // Post-order stack frames [node, expanded]: a parent writes its cache
  // entry only after all of its children are resolved.
  const stack = [[node, false]];
  // On a truthy early exit every [node, true] frame still on the stack is an
  // ancestor awaiting its children's verdicts; a block found below makes each
  // of them a block container as well. Completing their entries keeps repeat
  // calls cache-consistent instead of re-reading live styles.
  const completePendingAncestors = () => {
    if (!blockCache) return;
    for (let i = 0; i < stack.length; i++) {
      if (stack[i][1]) blockCache.set(stack[i][0], true);
    }
  };
  while (stack.length) {
    const [current, expanded] = stack.pop();
    if (blockCache?.has(current)) {
      if (blockCache.get(current)) {
        completePendingAncestors();
        return true;
      }
      continue;
    }
    if (isForcedBlock?.(current)) {
      blockCache?.set(current, true);
      completePendingAncestors();
      return true;
    }
    const layout = readLayout(current);
    if (layout === "block") {
      blockCache?.set(current, true);
      completePendingAncestors();
      return true;
    }
    if (layout === "hidden" || layout === "atomic") {
      blockCache?.set(current, false);
      continue;
    }
    const children = current.children;
    if (!children?.length || isPreservedInline?.(current)) {
      blockCache?.set(current, false);
      continue;
    }
    if (!expanded) {
      stack.push([current, true]);
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push([children[i], false]);
      }
      continue;
    }
    let result = false;
    for (let i = 0; i < children.length; i++) {
      if (blockCache?.get(children[i])) {
        result = true;
        break;
      }
    }
    blockCache?.set(current, result);
    if (result) {
      completePendingAncestors();
      return true;
    }
  }
  return false;
}

export function isInNonContent(node) {
  const element = node?.nodeType === 3 ? node.parentElement : node;
  return Boolean(element?.closest?.(NON_CONTENT_SELECTOR));
}

export function isInlineHidden(node, readLayout = getNodeLayout) {
  if (node?.nodeType !== 1) return false;
  return readLayout(node) === "hidden";
}

export function isInInlineHidden(node, readLayout = getNodeLayout) {
  let current = node?.nodeType === 3 ? node.parentNode : node;
  while (current) {
    if (current.nodeType === 1 && isInlineHidden(current, readLayout))
      return true;
    current = current.parentNode || current.host;
  }
  return false;
}

// CSS white-space / white-space-collapse 中保留换行且保留普通空格的取值
const PRESERVE_ALL_WHITE_SPACE = new Set([
  "pre",
  "pre-wrap",
  "break-spaces",
  "preserve",
]);

// CSS white-space / white-space-collapse 中仅保留换行但折叠普通空格的取值
const PRESERVE_BREAKS_WHITE_SPACE = new Set(["pre-line", "preserve-breaks"]);

// 获取元素的 shadowRoot（支持 Firefox / Chrome 扩展 API 的 closed 模式）
export function getOpenOrClosedShadowRoot(element) {
  if (!element || element.nodeType !== 1) return null;
  if (element.openOrClosedShadowRoot) {
    return element.openOrClosedShadowRoot;
  }
  if (
    typeof globalThis !== "undefined" &&
    globalThis.chrome?.dom?.openOrClosedShadowRoot &&
    element instanceof HTMLElement
  ) {
    try {
      return globalThis.chrome.dom.openOrClosedShadowRoot(element);
    } catch {
      return element.shadowRoot || null;
    }
  }
  return element.shadowRoot || null;
}

// 查找节点在 Shadow DOM 中实际分配到的 <slot>（兼容 open 与 closed 模式）
function findAssignedSlot(node) {
  if (!node) return null;
  if (node.assignedSlot) return node.assignedSlot;
  const host = node.parentElement;
  if (!host) return null;
  const shadowRoot = getOpenOrClosedShadowRoot(host);
  if (!shadowRoot) return null;
  const slots = shadowRoot.querySelectorAll?.("slot");
  if (!slots?.length) return null;
  for (const slot of slots) {
    if (
      typeof slot.assignedNodes === "function" &&
      slot.assignedNodes().includes(node)
    ) {
      return slot;
    }
  }
  return null;
}

// 获取节点在扁平渲染树（flat tree）中的父元素：
// 文本或元素被分配到 Shadow DOM <slot>（含 closed 模式）时，样式继承来自实际插槽而非宿主元素。
function getFlatTreeParentElement(node) {
  if (!node) return null;
  const slot = findAssignedSlot(node);
  if (slot) return slot;
  if (node.parentElement) return node.parentElement;
  const host = node.parentNode?.host;
  return host?.nodeType === 1 ? host : null;
}

function resolveWhiteSpaceModeFromValue(value) {
  const normalized = (value || "").trim().toLowerCase();
  if (!normalized) return "";
  const tokens = normalized.split(/\s+/);
  if (tokens.some((token) => PRESERVE_ALL_WHITE_SPACE.has(token))) {
    return "preserve";
  }
  if (tokens.some((token) => PRESERVE_BREAKS_WHITE_SPACE.has(token))) {
    return "preserve-breaks";
  }
  return "collapse";
}

/**
 * 获取元素在页面渲染时的空白折叠模式：
 * - "preserve"：保留换行与普通空格（pre / pre-wrap / break-spaces）；
 * - "preserve-breaks"：保留换行但折叠普通空格（pre-line）；
 * - "collapse"：折叠换行与普通空格（normal / nowrap）。
 * @param {Element|null} el
 * @returns {"preserve" | "preserve-breaks" | "collapse"}
 */
function getWhiteSpaceCollapseMode(el) {
  let current = el;
  while (current && current.nodeType === 1) {
    const win = current.ownerDocument?.defaultView || window;
    const style = win?.getComputedStyle?.(current);
    if (style) {
      const collapseMode = resolveWhiteSpaceModeFromValue(
        style.whiteSpaceCollapse ||
          style.getPropertyValue?.("white-space-collapse")
      );
      if (collapseMode) {
        return collapseMode;
      }

      const whiteSpaceMode = resolveWhiteSpaceModeFromValue(style.whiteSpace);
      if (whiteSpaceMode) {
        return whiteSpaceMode;
      }
    }

    // 计算样式为空时（如测试环境缺少 UA 默认样式表或未做 CSS 继承），
    // 先按原生保留换行标签兜底，再沿 flat tree 向上查找祖先元素样式。
    if (
      ["PRE", "TEXTAREA", "XMP", "PLAINTEXT"].includes(
        current.tagName?.toUpperCase()
      )
    ) {
      return "preserve";
    }
    current = getFlatTreeParentElement(current);
  }

  return "collapse";
}

function getCachedWhiteSpaceMode(container, cache) {
  if (!container) return "collapse";
  if (cache?.has(container)) {
    return cache.get(container);
  }
  const mode = getWhiteSpaceCollapseMode(container);
  cache?.set(container, mode);
  return mode;
}

/**
 * 按页面实际渲染效果规范化文本节点中的换行符：
 * - preserve（pre / pre-wrap / break-spaces）：保留 \n 与 \r\n，剥离不会换行的孤立 \r；
 * - preserve-breaks（pre-line）：保留 \n 与 \r\n（孤立 \r 作为段分隔符渲染为换行），
 *   折叠连续可折叠空白为单个空格；
 * - collapse（normal / nowrap）：将源码换行、相邻缩进空白及连续空格/tab 折叠为单个空格
 *   （不破坏 &nbsp;）。
 * @param {Text} textNode
 * @param {Map<Element, string>} [cache]
 * @returns {string}
 */
export function normalizeRenderedTextNode(textNode, cache) {
  const text = textNode?.textContent || "";
  const container = getFlatTreeParentElement(textNode);
  const mode = getCachedWhiteSpaceMode(container, cache);

  if (mode === "preserve") {
    // preserve（pre / pre-wrap / break-spaces）保留所有空白，仅归一 CRLF、剥离不换行的孤立 \r。
    if (!/[\r\n]/.test(text)) return text;
    return text.replace(/\r\n/g, "\n").replace(/\r/g, "");
  }
  if (mode === "preserve-breaks") {
    // pre-line：换行保留、孤立 \r 作为段分隔符渲染为换行、连续可折叠空白折叠为单空格。
    return text
      .replace(/\r\n/g, "\n")
      .replace(/[ \t\f]*\r+[ \t\f]*/g, "\n")
      .replace(/[ \t\f]*\n[ \t\f]*/g, "\n")
      .replace(/[ \t\f]+/g, " ");
  }
  // collapse（normal / nowrap）：连续可折叠空白与源码换行统一折叠为单空格（不破坏 &nbsp;）。
  return text
    .replace(/[ \t\f]*[\r\n][ \t\f\r\n]*/g, " ")
    .replace(/[ \t\f]+/g, " ");
}

// Read the live source before translation-only mode moves it into a backup.
export function getInlineVisibleText(node, shouldSkipElement) {
  if (!node || isInInlineHidden(node)) return "";
  const parts = [];
  const stack = [node];
  while (stack.length) {
    const current = stack.pop();
    if (isInlineHidden(current)) continue;
    if (current.nodeType === 1 && shouldSkipElement?.(current)) continue;
    if (current.nodeType === 3) parts.push(current.textContent);
    else {
      const children = current.childNodes;
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
    }
  }
  return parts.join("");
}

// 构造纯文本翻译请求（如悬停气泡）使用的可见文本：
// 按页面实际渲染效果折叠非保留换行，同时将显式 <br> 保留为换行符。
export function getRenderedVisibleText(node, shouldSkipElement) {
  if (!node || isInInlineHidden(node)) return "";
  const parts = [];
  const stack = [node];
  const newlinePreserveCache = new Map();
  let afterBr = false;

  while (stack.length) {
    const current = stack.pop();
    if (isInlineHidden(current)) continue;
    if (current.nodeType === 1 && current.tagName?.toUpperCase() === "BR") {
      parts.push("\n");
      afterBr = true;
      continue;
    }
    if (current.nodeType === 1 && shouldSkipElement?.(current)) continue;
    if (current.nodeType === 3) {
      let text = normalizeRenderedTextNode(current, newlinePreserveCache);
      // 显式 <br> 后紧跟的前导可折叠空白（空格/tab/换页符）在 collapse / preserve-breaks
      // （如 normal / pre-line）下会被浏览器折叠；仅在 preserve（如 pre / pre-wrap /
      // break-spaces）下保留可见缩进。NBSP（U+00A0）非可折叠空白，始终保留。
      if (afterBr && /^[ \t\f]/.test(text)) {
        const container = getFlatTreeParentElement(current);
        if (
          getCachedWhiteSpaceMode(container, newlinePreserveCache) !==
          "preserve"
        ) {
          text = text.replace(/^[ \t\f]+/, "");
        }
      }
      if (text) {
        parts.push(text);
        afterBr = false;
      }
    } else {
      const children = current.childNodes;
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
    }
  }
  return parts.join("");
}

export function cloneWithoutInlineHidden(node) {
  if (!node) return node;
  const clone = node.cloneNode(true);
  const stack = [[node, clone]];
  while (stack.length) {
    const [source, target] = stack.pop();
    if (source !== node && isInlineHidden(source)) {
      target.remove();
      continue;
    }
    Array.from(source.childNodes).forEach((child, index) => {
      const copy = target.childNodes[index];
      stack.push([child, copy]);
    });
  }
  return clone;
}

export function getPreservedInlineAncestor(node, isPreservedInline) {
  if (!isPreservedInline) return null;
  let preserved = null;
  for (let current = node; current; current = current.parentElement) {
    if (current.nodeType === 1 && isPreservedInline(current))
      preserved = current;
  }
  return preserved;
}

// One-shot selector validity gate for a traversal batch: empty/blank and
// malformed selectors short-circuit to constant-false without touching
// per-node matches/closest, so a bad rule string cannot storm the DOM API.
export function createSelectorMatchGuard(selector) {
  const raw = typeof selector === "string" ? selector.trim() : "";
  if (!raw) return { closest: () => false, matches: () => false, valid: false };
  let valid = true;
  try {
    const probe = document?.documentElement ?? document?.createElement?.("div");
    probe?.matches(raw);
  } catch (err) {
    valid = false;
  }
  if (!valid)
    return { closest: () => false, matches: () => false, valid: false };
  return {
    valid: true,
    closest: (node) => Boolean(node?.closest?.(raw)),
    matches: (node) => Boolean(node?.matches?.(raw)),
  };
}

// Per-scan consumption counter. Reason pools: "layout" -> remaining,
// "selector" -> selectorRemaining, "visited" -> visitedRemaining. Exact
// equality with the limit is not exhaustion; non-finite or negative pools
// are treated as 0 and exhaust immediately. The callback fires at most once
// per budget object. The layout pool is charged by the injected getLayout
// reader on cache miss; the hidden checks in this module never charge it.
export function consumeScanBudget(budget, cost, reason, onBudgetExceeded) {
  if (!budget) return true;
  const amount = Number.isFinite(cost) && cost > 0 ? cost : 1;
  const pool =
    reason === "selector"
      ? "selectorRemaining"
      : reason === "visited"
        ? "visitedRemaining"
        : "remaining";
  if (!Number.isFinite(budget[pool]) || budget[pool] < 0) budget[pool] = 0;
  if (budget[pool] < amount) {
    if (!budget.exhausted) {
      budget.exhausted = true;
      onBudgetExceeded?.(reason);
    }
    return false;
  }
  budget[pool] -= amount;
  return true;
}

// 断点检查点携带节点、阶段、进度与已过滤前缀；检查点与 DOM 节点共用栈，
// 以 nodeType === undefined 区分（DOM 节点与 ShadowRoot 均有 nodeType）。
function makeScanCheckpoint(node, phase, childIndex, children, text) {
  return { node, phase, childIndex, children, text };
}

export function visitTranslationTargets(root, options, visit) {
  const {
    autoScan,
    selector,
    ignoreSelector,
    isBlock,
    hasText,
    wrapperClass,
    isPreservedInline,
    getLayout = getNodeLayout,
    budget,
    onBudgetExceeded,
    cursor,
  } = options;
  // 布局计费由注入的 getLayout 读取器负责（生产注入按扫描缓存、
  // 未命中扣费的 readLayout）；本层隐藏判定不再扣费，只执行下方的
  // 预算耗尽守卫。
  const isHidden = (node) => getLayout(node) === "hidden";
  // 统一本层守卫：空串/空白串短路；非 Element 短路；畸形串由本层一次性判定为无效，
  // 不依赖调用方预清洗，也不在每节点重复 try/catch 与告警。
  const matchGuard = createSelectorMatchGuard(ignoreSelector);
  const consumeMatch = () =>
    consumeScanBudget(budget, 1, "selector", onBudgetExceeded);
  // 把中断条目回挂到未扫栈顶并返回断点令牌；pending 与栈为同一引用，单一事实源。
  const pause = (entry, stack) => {
    stack.push(entry);
    return { pending: stack, pushedBack: entry };
  };
  const rootGate = () =>
    !root ||
    ![1, 11].includes(root.nodeType) ||
    isInInlineHidden(root, getLayout) ||
    (root.nodeType === 1 &&
      matchGuard.valid &&
      consumeMatch() &&
      matchGuard.closest(root)) ||
    getPreservedInlineAncestor(root, isPreservedInline);

  if (autoScan === "false") {
    let matchedRoot = false;
    let selected = [];
    let startIndex = 0;
    // 仅当 cursor 为首条 selector 检查点时才续扫；autoScan 检查点或畸形条目
    // 与本模式不匹配，忽略 cursor 走全新全量扫描（querySelectorAll 重物化，
    // 经 #observedNodes 幂等），避免静默吞栈。
    if (
      cursor?.[0]?.phase === "selector" &&
      Array.isArray(cursor[0].children)
    ) {
      selected = cursor[0].children;
      startIndex = cursor[0].childIndex;
    } else {
      if (rootGate()) return;
      if (!selector?.trim()) return;
      // 外部调用方可直接传入原始 selector；畸形串在此降级为不扫描，不中断遍历。
      try {
        if (!consumeMatch()) return;
        matchedRoot = Boolean(root.matches?.(selector));
        if (!consumeMatch()) return;
        selected = Array.from(root.querySelectorAll(selector));
      } catch (err) {
        return;
      }
      if (matchedRoot) visit(root);
    }
    for (let i = startIndex; i < selected.length; i++) {
      if (!consumeMatch())
        return pause(makeScanCheckpoint(root, "selector", i, selected), []);
      const node = selected[i];
      const hidden = isInInlineHidden(node, getLayout);
      // 判定后、推进索引前检查耗尽，停在当前 i：哨兵判定须在续段以真实预算重判。
      if (budget?.exhausted)
        return pause(makeScanCheckpoint(root, "selector", i, selected), []);
      if (
        !hidden &&
        (!matchGuard.valid || !matchGuard.closest(node)) &&
        !getPreservedInlineAncestor(node, isPreservedInline)
      )
        visit(node);
    }
    return;
  }

  // 显式栈兼容深层动态页面；续段消费上一段保存的未扫栈（含节点内检查点）。
  // 畸形 cursor 或跨模式（selector 检查点）cursor 退化为全新全量扫描，
  // 避免非数组 .slice() 抛异常或判定口径降级。
  const crossMode = Array.isArray(cursor) && cursor[0]?.phase === "selector";
  const resumable = Array.isArray(cursor) && !crossMode;
  const stack = resumable ? cursor.slice() : [root];
  if (!resumable && rootGate()) return;

  const runCheckpoint = (checkpoint) => {
    // 条目形态守卫：缺 node 的畸形检查点直接跳过，不抛异常污染熔断计数。
    if (!checkpoint?.node) return;
    const { node, children, text } = checkpoint;
    let { phase, childIndex } = checkpoint;
    if (phase === "filter") {
      while (childIndex < node.children.length) {
        const child = node.children[childIndex];
        const hidden = isHidden(child);
        // 判定后、推进索引前检查耗尽，停在当前 childIndex 以便续段重判哨兵。
        if (budget?.exhausted)
          return pause(
            makeScanCheckpoint(node, "filter", childIndex, children, text),
            stack
          );
        if (!hidden) children.push(child);
        childIndex++;
      }
      // fold/block/emit 遍历的是过滤后的 children 数组，索引从 0 重新计。
      childIndex = 0;
      phase = "fold";
    }
    if (phase === "fold") {
      if (
        !text &&
        children.length === 1 &&
        !isPreservedInline?.(children[0]) &&
        !children[0].classList.contains(wrapperClass)
      ) {
        if (budget?.exhausted)
          return pause(
            makeScanCheckpoint(node, "fold", childIndex, children, text),
            stack
          );
        stack.push(children[0]);
        return;
      }
      phase = "block";
    }
    if (phase === "block") {
      let block = false;
      while (childIndex < children.length) {
        const childBlock = isBlock(children[childIndex]);
        // 判定后、推进索引前检查耗尽，停在当前 childIndex 以便续段重判哨兵。
        if (budget?.exhausted)
          return pause(
            makeScanCheckpoint(node, "block", childIndex, children, text),
            stack
          );
        if (childBlock) {
          block = true;
          break;
        }
        childIndex++;
      }
      if (text || !block) visit(node);
      if (block) {
        for (let i = children.length - 1; i >= 0; i--) {
          const childBlock = !text || isBlock(children[i]);
          // 判定后、推进前检查耗尽，停在当前 i（而非 i-1）以便续段重判哨兵。
          if (budget?.exhausted)
            return pause(
              makeScanCheckpoint(node, "emit", i, children, text),
              stack
            );
          if (childBlock) stack.push(children[i]);
        }
      }
      return;
    }
    if (phase === "emit") {
      for (let i = childIndex; i >= 0; i--) {
        const childBlock = !text || isBlock(children[i]);
        if (budget?.exhausted)
          return pause(
            makeScanCheckpoint(node, "emit", i, children, text),
            stack
          );
        if (childBlock) stack.push(children[i]);
      }
    }
  };

  while (stack.length) {
    if (budget?.exhausted) return { pending: stack, pushedBack: null };
    const entry = stack.pop();
    if (entry?.nodeType === undefined) {
      const token = runCheckpoint(entry);
      if (token) return token;
      continue;
    }
    const node = entry;
    if (!consumeScanBudget(budget, 1, "visited", onBudgetExceeded))
      return pause(node, stack);
    const skipped =
      isHidden(node) ||
      (matchGuard.valid && consumeMatch() && matchGuard.matches(node)) ||
      isPreservedInline?.(node);
    // 耗尽哨兵可能把本节点误判为 hidden/kept：耗尽时一律回挂，续段用真实预算重判。
    if (budget?.exhausted) return pause(node, stack);
    if (skipped) continue;
    const token = runCheckpoint(
      makeScanCheckpoint(node, "filter", 0, [], hasText(node))
    );
    if (token) return token;
  }
}

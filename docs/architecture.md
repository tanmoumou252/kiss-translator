# KISS Translator 核心系统架构

本文档面向深入参与开发的工程师与 AI 编程助手，梳理本仓库的多端运行拓扑、核心子系统职责边界与关键源码入口。

> 本地环境搭建、构建与测试命令请参阅 [DEVELOPER.md](DEVELOPER.md)；模块级协议细则请参阅 [prompt-template-contract.md](contracts/prompt-template-contract.md) 与 [image-parse-results.md](contracts/image-parse-results.md)。

---

## 1. 多端运行拓扑

本项目共用核心 React UI 与翻译调度逻辑，通过 `REACT_APP_CLIENT` 与 `config-overrides.js` 编译为三类运行形态：

```mermaid
flowchart LR
    subgraph Page["网页进程（Untrusted Page World）"]
        DOM["页面 DOM / Shadow DOM"]
        InjShadow["injector-shadowroot.js<br/>（ShadowRoot 监听）"]
    end

    subgraph Content["扩展内容脚本（Isolated World）"]
        CS["content.js<br/>网页翻译 / 划词 / 悬停 / 规则编辑器"]
    end

    subgraph ExtPages["扩展页面"]
        Popup["popup.js"]
        Options["options.js"]
    end

    subgraph BG["后台服务（MV3 Service Worker）"]
        SW["background.js<br/>消息路由 / 网络代理 / 插件宿主 / 缓存"]
    end

    DOM <--> CS
    InjShadow <--> CS
    CS <--> SW
    Popup <--> SW
    Options <--> SW
```

### 运行形态边界对比

| 形态 | 主入口 | 网络与权限机制 | 能力范围 |
| :--- | :--- | :--- | :--- |
| **浏览器扩展（Chrome/Edge/Firefox/Thunderbird）** | `src/background.js`、`src/content.js`、`src/popup.js`、`src/options.js` | MV3 Service Worker + `webextension-polyfill` | 全量能力：网页/输入/划词/独立窗、海量内置服务、规则与同步 |
| **油猴脚本（桌面 / iOS Safari）** | `src/userscript.js` + `src/libs/gm.js` | `GM_xmlhttpRequest`（受脚本管理器跨域弹窗约束） | 核心网页翻译、划词与规则同步 |
| **Web / 首页与在线设置页** | `src/index.js`、`src/homepage/` | 浏览器标准 `fetch` | 项目首页与油猴在线设置页 |

---

## 2. 统一服务架构

所有云端服务通过 `src/providers/` 统一抽象为**按能力（Capability）注册与调用**的运行时：

```mermaid
flowchart TD
    Scene["业务场景<br/>网页 / 词典 / 视觉 / 摘要"]
    Invoke["src/providers/sceneInvocation.js<br/>场景参数组装与提示词解析"]
    Registry["src/providers/registry.js & capabilities.js<br/>服务发现与能力匹配"]

    Scene --> Invoke --> Registry

    Registry --> Builtin["内置服务插件<br/>src/builtin-plugins/"]
```

- **核心模块与职责**：
  - `src/providers/registry.js` / `capabilities.js` / `sceneInvocation.js`：统一注册表、能力声明（翻译、词典、视觉解析、TTS 等）与场景调用入口。
  - `src/providers/defaultPrompts.js` / `sdk/template.js`：提示词占位符展开与空模板回退（契约见 [prompt-template-contract.md](contracts/prompt-template-contract.md)）。
  - `src/builtin-plugins/`：内置云端服务（OpenAI、Gemini、Claude、DeepSeek、Google、Microsoft、DeepL、Ollama、Qwen-MT 等）的标准适配器。

---

## 3. 存储、规则引擎与多端同步

- **网页翻译与规则引擎**：
  - `src/libs/translatorManager.js` / `translator.js` / `domManager.js`：负责 DOM 扫描、批量聚合队列（`batchQueue.js`）、视口交叉观察与富文本/Shadow DOM 渲染。
  - `src/libs/rules.js` & `src/libs/subRules.js`：实现三层规则覆盖优先级 **个人规则 > 订阅规则 > 全局规则**。
  - `src/libs/ruleEditor*.js`：可视化元素选择器，所有编辑在草稿态完成，保存后才落盘并触发同步。
- **存储协调与多端同步**：
  - `src/libs/storage.js` / `storageCoordination.js` / `storageSyncController.js`：统一封装扩展存储与状态一致性协调。
  - `src/libs/sync.js` & `src/libs/syncCrypto.js`：支持通过 `KISS-Worker` 或 WebDAV 进行全量配置同步与可选端到端加密。
- **诊断与隐私保护**：
  - `src/libs/diagnostics/`：统一日志采集与导出，`privacy.js` 负责对敏感凭据与令牌进行脱敏处理。

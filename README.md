# KISS Translator

简约的双语对照翻译浏览器扩展与油猴脚本：网页双语翻译、划词查词与悬停翻译、输入框即时翻译、Tranbox 多服务对比、术语库与多端同步。

## Fork 说明

本仓库是源自上游 [fishjar/kiss-translator](https://github.com/fishjar/kiss-translator) 的独立 fork：已与上游割裂，不再跟随上游更新；代码只选择性追踪上游的部分 issue，按需挑选修复合入。文中指向上游的链接仅作出处指向。

archive 分支的历史存档说明见 [docs/archive/README-archive.md](docs/archive/README-archive.md)。

## 获取

本 fork 未上架任何扩展商店，也不发布 release 安装包与油猴脚本托管——唯一获取方式是下载源码自行编译：

```bash
git clone https://github.com/tanmoumou252/kiss-translator.git
cd kiss-translator
pnpm install
pnpm build:chrome # 产物 build/chrome，浏览器开发者模式「加载已解压的扩展程序」
```

其他端同理：`pnpm build:edge` / `pnpm build:firefox` / `pnpm build:thunderbird` / `pnpm build:web`。

## 架构导航

- `src/apis/`：内置翻译与 AI 服务适配层
- `src/providers/`：统一能力调度与视觉解析契约
- `src/libs/`：翻译调度、存储、同步与 DOM 核心
- `src/views/`：设置页、弹窗与 Tranbox 视图
- `docs/`：工程文档与模块契约（入口 [docs/README.md](docs/README.md)）

## 核心入口

- 扩展后台 `src/background.js` · 页面注入 `src/content.js` · 构建配置 `config-overrides.js`

## 全局约束

- Node.js >= 20、pnpm >= 9；提交前必过 `pnpm check:pr`。
- 快捷键、限制与常见用法见 [docs/faq.md](docs/faq.md)。
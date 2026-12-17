> 本文件自仓库根 README.md 迁入（原根入口为 archive 分支说明）；当前项目 README 见仓库根 README.md。

## 存档说明

本分支 `archive` 为个人贡献的冻结快照：不再维护、不再跟进上游。内容 = 上游 v2.2.8 基线（`6e4f588c`）＋ 本人合入 `dev` 的功能合并 − `#1473`。

> 下列 PR / issue 编号均指向上游仓库 `fishjar/kiss-translator`（非本人 fork）。存档基线 commit：`d939df12caa0f101a4b6d15371d508d9006294c0`。

### 在存档中的本人合并（一张表；均在 `d939df12` 可达，已逐一 `--is-ancestor` 核验）

以下功能合并经本人本地 `dev` 集成后进入本存档；上游对应 PR 状态为 `closed`、`merged=false`（非由上游直接合并）。每格图片由维护者自行填充；表内文字为已核验事实。

| 分支 | 现树（固定 hash） | 现树样式 | archive |
|:---:|:---:|:---:|:---:|
| [#1458 · feat(fab): 悬浮球菜单手势翻译改为同容器下钻切页](https://github.com/fishjar/kiss-translator/pull/1458)| `49f3c692` | <img width="250" height="173" alt="图片_b0ccb3124944f08b" src="https://github.com/user-attachments/assets/b7fe32be-f89e-4668-849d-dec20dce16a8" /> | <img width="250" alt="图片_ed0be12a99bf3bdf" src="https://github.com/user-attachments/assets/60a54418-a96d-413e-8d1f-1c4abcf7e817" /> |
| [#1460 · refactor(tranbox): 划词面板阅读字号控件补前置图标、分体式胶囊、长按连发](https://github.com/fishjar/kiss-translator/pull/1460) | `e604e29e` | <img width="200" alt="图片_a5bc8d3ea4fa1c30" src="https://github.com/user-attachments/assets/70c08b58-09d3-4e8f-a8d0-02c2dbf20af1" />|<img width="200" alt="图片_ea9880c2298cad1d" src="https://github.com/user-attachments/assets/0b092ca1-2ddb-4386-a4ba-d0d94f7c964d" />
| [#1468 · refactor(selection): AiDictCont 操作区改 ResizeObserver 实测布局、修复跨请求尺寸复用](https://github.com/fishjar/kiss-translator/pull/1468)| `fc92a1ba` | <img height="200" alt="图片_9a85e9cdd1c67a2a" src="https://github.com/user-attachments/assets/0c6059b8-8fe6-4cd1-ba97-7e76bd2f1547" />|<img height="200" alt="图片_0658da7264d71ccc" src="https://github.com/user-attachments/assets/1e75de0d-b3a5-40f3-89c4-f3c77c631d48" /> |
| [#1293 · feat(options,popup): 译文样式编辑器重构 + 规则页/悬浮球实时预览](https://github.com/fishjar/kiss-translator/pull/1293)| `3c158abd` | <img height="300" alt="图片_49a5e8dfc92632e4" src="https://github.com/user-attachments/assets/4f3d7a3c-d4f3-4d35-9ede-1958c458226b" /> |<img height="300" alt="图片_81e9fb164bece783" src="https://github.com/user-attachments/assets/7a5a2e53-732b-4535-8deb-53d152b44509" />  |
| 图像高亮 / 截图遮罩语义绿 token tripwire（无独立上游 PR）<br>`test/image-semantic-green-tripwire` · `style(image)` 优化图像高亮与截图遮罩，新增 `--kt-hl` 语义绿 token 并加回归 tripwire | `21c3f333` |  |  |

### 关联 issue 处置

| Issue | 主题 | 存档处置 | 出处 |
|---|---|---|---|
| [#1280](https://github.com/fishjar/kiss-translator/issues/1280) | 译文样式（自定义 CSS）编辑器重构 | 经 [#1293](https://github.com/fishjar/kiss-translator/pull/1293) 覆盖 ✓ ||
| [#1466](https://github.com/fishjar/kiss-translator/issues/1466) | 统一交互选型裁决树与软锁机器闸（目标：[hub 分支下的 m3 规范](https://github.com/tanmoumou252/kiss-translator/tree/hub/docs/specs/m3) ） | 已关闭 ||
| [#1474](https://github.com/fishjar/kiss-translator/issues/1474) | 图片翻译面板「翻译」按钮组溢出错位、结果区右侧宽度截断 | 已关闭 |<img width="175" height="158" alt="图片_8ab10396ee2d4564" src="https://github.com/user-attachments/assets/f9a7bf26-57ac-4b94-988c-acf3d8cf7588" />|
| [#1470](https://github.com/fishjar/kiss-translator/issues/1470) | 畸形 `ignoreSelector` 抛未捕获 `SyntaxError` | 未修：其守卫唯一搭载于 [#1473](https://github.com/fishjar/kiss-translator/pull/1473)；#1473 被剔 → 本快照不含该修复 ||

### 关于 #1473 为何不入存档、沿用 #1469 —— 尽责说明

- [#1465](https://github.com/fishjar/kiss-translator/issues/1465) 被两条方案各自声称关闭。先落地的是 [#1469](https://github.com/fishjar/kiss-translator/pull/1469)（治标）：从 `DEFAULT_KEEP_SELECTOR` 移除 `a:has(code)`，并附带一条改写存量用户 `keepSelector` 的迁移；已随 v2.2.8 进入上游基线。后起草的是 [#1473](https://github.com/fishjar/kiss-translator/pull/1473)（治本）：序列化/keep 递归（`MEDIA`/`TEXT_ATOM` 单一权威、`tagName` 归一、锚点 keep 递归）+ `ignoreSelector` 守卫（Closes #1465 #1470）；#1473 是在 #1469 之前的状态上写的。
- 两者对同一 `<a><code>` 场景是**互斥契约**：把 #1473 叠加到已含 #1469 的基线上，#1473 自带的回归锁必然转红（期望 `See {{1}} out.` 实得 `See Now {{1}} off out.`；锚点 `querySelector("a")` 为 null）。要在单一分支内一致调和，需回退一条已发布、且改写过用户存量设置的修补，代价与不一致风险高。
- 因此本存档**不引入 #1473**，沿用 #1469 的既有口径。连带后果如实声明：#1470 的 `ignoreSelector` 守卫（原本搭载在 #1473 上）也不在本快照内。
- 这是取舍，非遗漏：治本分支 #1473 已按能力完成并交付评审；在无法一致调和 #1469/#1473 的前提下，选择"干净地保留 #1469"，而非"推送半调和、且自带红锁的树"。

### #1473 已知遗留（范围外，交后续 / 另立 issue；摘自 #1473 评论区）

- **E4 · 同族 `rootsSelector` / `selector` 仍未守卫**：`translator.js` 的 `#init`、`previewRule`、`ruleRangeContext` 处 `querySelectorAll(rootsSelector || "body")` 无 try/catch，畸形 `rootsSelector` 仍会抛 `SyntaxError` 中断初始化/预览；同一函数内 `ignoreSelector` 已守卫而 `rootsSelector` 未守卫，存在内部不一致。修法牵涉"畸形 `rootsSelector` 回退整页 body＝扩大翻译范围"的产品语义裁决，本分支有意不改，建议另立 issue。
- 两项 **Minor**（非缺陷、不阻断）：`ignoreSelector` 校验采用单槽缓存 `#ignoreSelectorCheck = {selector, valid}`；在 #1470 落纸口径（每扫描周期至多一条、仅变更为合法时复位）下已满足，并非"每个不同串各一条"的全史 memo。

### 快照状态（如实）

- record-only，不作为可长期维护的构建。
- 基线继承的若干测试套件在本快照处于红态（非本存档新引入）；#1473 相关的红测试随 #1473 一并移出。
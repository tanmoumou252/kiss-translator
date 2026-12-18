# pnpm 版本纪律（CRITICAL）

- 本仓库一切 pnpm 命令必须走 `corepack pnpm`（实际解析 9.14.4），严禁裸 `pnpm`。
- 裸 `pnpm` 是全局 11.24.0，每次运行都会重写 `pnpm-lock.yaml`（删 overrides 段）并向 `pnpm-workspace.yaml` 写入 `set this to true or false` 占位符，造成无法收敛的工作区污染。
- 常用命令形态：
  - 测试（代理受控终端，cmd 语义）：`corepack pnpm test -- --watchAll=false src/libs/translator.test.js`
  - 测试（人类 PowerShell 终端）：`--` 分隔符在 pwsh→corepack.cmd 链路会丢失，`-- --watchAll=false` 形态必报 `Unknown option: 'watchAll'`，严禁对人类使用。改用 CI 环境变量（react-app-rewired 对 `CI=true` 即单次运行、无 watch）：
    1. `$env:CI = "true"`（每个 PowerShell 会话设一次即可，之后所有测试命令都不再需要任何 watch 参数）
    2. `corepack pnpm test src/libs/translator.test.js`（多套件直接并列追加路径）
- 若 `git status` 再次出现 `M pnpm-lock.yaml` / `M pnpm-workspace.yaml`，先查看这两个文件的差异与修改来源（`git diff -- pnpm-lock.yaml pnpm-workspace.yaml`），保留已有的合法工作区修改，只撤销确认由裸 pnpm 引入的改动；不要对这两个文件直接整体 `git restore`。

# jest 单次运行纪律（CRITICAL：`--watch=false` 超时根因）

- **根因（实证）**：`--watch=false` 不是本仓 jest 认可的旗标。误用后 jest 静默进入 watch 模式——同一进程内反复重跑同一套件（实测 40s 窗口内连跑 4 次）且进程永不退出；代理受控终端通道的 MCP 响应等待窗口有上限（实测 >170s），于是必然报 `MCP error -32001 Request timed out`。**这是旗标写错，不是通道故障、更不是测试失败**；「jest 跑完因 open handle 不退出」是错误诊断，勿沿用。
- **唯一正确形态（代理通道）**：`--watchAll=false`，jest 单次运行并正常退出：
  1. `corepack pnpm test -- --watchAll=false src/libs/translator.test.js src/libs/storage.test.js`（多套件并列追加路径；`--` 分隔符不可省，否则 pnpm 自吞旗标报 `Unknown option`）；
  2. 实证基准：双套件合跑 `Test Suites: 2 passed`、`Tests: 563 passed, 563 total`、35.9s、**Exit 0**——无需任何 timeout 包裹，`--forceExit` 亦无必要。
- **判定口径**：
  1. 正常形态以退出码 0 ＋ 输出 `PASS` / `Tests: N passed` 汇总为结论依据；
  2. `exit 124` ＝ 被 `timeout` 包裹击杀；`MCP error -32001` ＝ 响应窗口耗尽（jest 未退出）。两者出现时**先检查 watch 旗标与 `--` 穿透**，严禁改换测试命令变体盲试重试；
  3. 确需兜底包裹不退出的进程时，用 GNU `timeout <N>`（N 略大于预期运行时长，如 `timeout 150 corepack pnpm test -- --watchAll=false <路径>`）。成功判定：仅当退出码为 0 且所有请求的测试套件均在输出 `PASS` / `Tests: N passed` 汇总中通过时，才可判定成功；超时（如 `exit 124`）或其他非零退出码一律视为未完成或失败，不得仅凭部分 `PASS` 输出判定成功。
- **禁止（实证无效路径）**：`--watch=false`（进入 watch 模式反复重跑）；遇 `-32001` 后换变体重试；输出重定向 `>` / `2>`（受控通道结构闸拦截）。
- **不适用**：`pnpm test:removal-audit` 等 `node --test` 套件自身正常退出，不受本纪律影响。

# 命令交付纪律（CRITICAL：终端一致性验证）

- 给人类执行的命令，必须先在**与人类相同的终端类别**上验证过语义；只在代理受控通道验证过的形态不得发给人类执行（实证教训：`corepack pnpm test -- --watchAll=false` 在代理通道多次 Exit 0，在用户 PowerShell 必报 `Unknown option: 'watchAll'`——两个通道对 `--` 的穿透语义不同）。
- 无法在目标终端类别验证时：如实声明"未在你的终端类别验证"，给出机制最简的替代形态，并要求回贴实际报错再迭代；严禁把同一失败形态改头换面后反复发放。
- 代理需要跑测试时，在代理自己的通道里跑自己的形态；产物与结论可以交付，未经验证的命令行不许交付。

# 工作树纪律（CRITICAL）

建立新的工作树时，必须创建以下三个软链接，指向主工作区（worktree root）：

- `node_modules`：软链接至主工作区的 `node_modules` 文件夹；
- `AGENTS.md`：软链接至主工作区的 `AGENTS.md` 单文件；
- `build`：软链接至主工作区的 `build` 文件夹。

禁止在新工作树中独立安装依赖或独立构建产物，必须全部通过上述软链接复用主工作区资源。

# 探针先行

- **针对一切难以描述、难以复现的 Web UI 顽疾，用控制台代码探针替代口头沟通**
- **数据取证（让事实说话）**：不问“看起来怎样”，写脚本一键抓取目标的几何尺寸、计算样式或运行时状态，用客观数据取代主观描述。
- **边界透视（让隐形可见）**：对看不出的排版或交互问题，用探针给节点批量注入辅助线、轮廓色或高亮遮罩，把溢出、遮挡和层级直接画出来。
- **原位验效（让修复闭环）**：先别急着盲改代码发版，用探针在现场动态修改 DOM/CSS 注入候选解，确认用户端问题消失后再正式落盘。

# 代码干净准则
- 代码注释禁止混进“台账注记”（本轮/在册/负向锁/规范 §/v5 T\d/证据日志……）需清成中性技术口径
- 清除"§N.N 章节号 / 定谳 / 不该触发域 / Fact-Supremacy / 计划 Task N / 见证据日志 / 计划 :N / R 定稿 / D2/D3 / 本轮变更 / 在册 / 事实回执 / v3.N" 等过程台账；保留技术描述与合法领域词汇
- 代码注释禁止混进任何存在于ignore,不被git跟踪的文件,如 .kilo/plans
- pr标题 描述撰写时不得描述任何存在于ignore,不被git跟踪的文件,如 .kilo/plans

# 样式组件规范审计（CRITICAL：规范源唯一）

- **规范唯一源**：`docs/specs/m3/规范.md`（下称"规范"）。`docs/specs/m3/规范_不参考颜色_颜色体系已定型.html` 为其无颜色版式本，仅供颜色项结构核查时避免误读已定型色值。本清单是规范在本仓的审计落地登记，不复述条文；与规范冲突时一律以规范为准并回改本清单。
- **审计入口**：PR 审查按规范「七、代码审查对照检视清单（PR Checklist v3.4）」逐项过闸；夹具与测试锁按规范「八、附录 A：夹具逼红映射表（Fixture-First Lock Map）」核对。规范覆盖而本清单未列的面向（宿主隔离 §一、胶囊按钮组 §5.5、Shadow 弹层焦点契约 §6.5、窄屏基线 §4.7、框架复用闸等），直接按规范全文执行。
- **判定总则**：必检项缺失、对应夹具或测试锁缺失，均判未通过；不得因既有实现、下游合规或范围排除而豁免。

## 审计分组（条目锚定规范章节）

### 控件选型排他性（规范 §3 决策树、§3.1.A/B/C）
- 逐项核对 Switch／Segmented／Dropdown／Listbox／Radio Group 的选型判据：二元布尔用 Switch（§3.1.A）；`2≤N≤5` 具名互斥且文案 ≤4 字用 Segmented（§3.1.B）；`N>5` 或空间极受限用 Dropdown；动作触发与数据选定严格分流（§3.1.C）。「2 选 1 做下拉」、两个具名实体间用 Switch 即红。
- 边界场景逐项核实选项数量、互斥性、文案长度与使用频率；Segmented 与页签 Tab 分属不同控件类别，分别审计，不得互替。
- 验收证据：每控件登记选型判据命中项与夹具锁。

### 图标切换状态（规范 §3.1.C 成对状态图标判例）
- 凡以图标表达状态切换的控件：Lucide 与 MUI 双包成对、随 `iconStyle` 配置同步切换；逐字对比切换前后的 SVG 路径与图标配置，仅颜色或不明显细节变化不足以表达状态切换。
- 按组件×状态×图标风格盘点：漏改、前后状态用错、单一图标风格未同步，均判未通过。
- 验收证据：控件、状态组合、图标风格与对应图标的可复核对照，每个切换状态均有对照。

### 菜单与列表语义分流（规范 §3.1.C、§4.5、§5.2、§5.4、§6.1）
- **先判语义再查实现**，不得凭组件名或外观推断；语义不明或实现与声明不符即红：
  - 动作菜单（`menu`＋`menuitem`）：无持久选中态；Escape 关闭后焦点回退触发源；键盘/点击事件不外传宿主。
  - 数据单选（`listbox`＋`option`）：`aria-selected` ＋ `secondary-container` 底色；不额外绘制勾选标记。
  - 数据多选（`menuitemcheckbox`）：`aria-checked` 多值独立；勾选染色只作用于 Checkbox 本体（或按 §3.1.C 插件判例用成对状态图标），菜单行禁整行持久染色。
- 几何按 §4.5 核查（行高 48、padding 16、间距 12、容器圆角 4dp、宽度约束、长文本 ellipsis、视口边缘翻转与 `max-height` 预算锁）；容器焦点按 §6.1 核查（Roving Tabindex，容器本身零焦点停靠）。
- 染色禁令只约束持久选中态：hover／active／focusVisible 的 State Layer 瞬时反馈（§4.2，`currentColor` 半透明叠加）必须保留；以实底色替代 State Layer 或删除悬停反馈，均判违规。
- 验收证据：每种语义分支均有夹具与测试锁（角色、选中表达、焦点行为、几何约束），缺锁即红。

### 下拉入口（触发框）本体（规范 §4.6）
- 真下拉（MUI Select／combobox）与伪下拉（自绘菜单触发钮）一律纳入审计与锁；下游菜单内部合规不得替代或豁免入口本体检查。
- 入口高度、padding、圆角、字号、字重、行高、文本溢出（ellipsis）逐项夹具锁，缺锁即红。
- 入口选型同受 §3 决策树约束；`aria-haspopup`／`aria-expanded` 声明并与下游菜单语义类型（动作／单选／多选）配对登记，不匹配即红；hover／active／focusVisible 按 §4.2 保留，焦点环按 §6.4 配对，Escape 后焦点回退入口本体（§6.3）。

### 切换类开关与分段按钮（规范 §3.1.B、§4.4、§5.1）
- 选中段用 `secondary-container`；激活段 Checkmark 按 M3 形态呈现，出现/消失零布局突变（恒渲染＋`max-width` 插值，严禁 `display` 直接切换）。
- 宽度受限且选项 ≤4 字的微型面板可豁免 Checkmark，但代码必须注释为插件微型化裁剪（§3.1.B 特别豁免条款），且选中状态仍清晰可辨。
- Switch 滑块动力学居中对齐按 §4.4 核查（未激活与 `:active` 按压态轴心对齐轨道圆心）。
- 验收证据：选型边界、选中态样式、豁免注释、Checkmark 布局稳定性均须有锁；关键条件无锁即判未通过。

### 颜色分级与明暗主题覆盖结构（规范 §2.1、§2.2）
- 每个 `--kt-*` 角色 token（含选中态容器色 `secondary-container`／`--kt-secc`）在深色与浅色两套主题均有覆盖定义。
- 只查结构与漏改，不比对具体色值、不据此调整已定型颜色体系；任一应覆盖位置缺失即判未通过。
- 验收证据：按颜色角色×主题模式登记检查结果。

### 无障碍焦点环配对（规范 §6.4）
- 无语义必无环：未接入键盘导航与 ARIA 语义（无 roving tabindex、无 menu/listbox/option/combobox 角色、无键盘事件接线）的组件，严禁渲染任何形态焦点环（`:focus-visible` 样式、`.Mui-focusVisible` 覆盖、outline/box-shadow 环均在内）。
- 有语义必有环：环挂键盘语境伪类 `:focus-visible`（严禁挂输入方式无关的 `.Mui-focusVisible` 类）；`forced-colors` 提供 outline 兜底且兜底块置于同选择器 `:focus-visible` 规则之后（顺序闸）。
- 静默作用域一致：指针静默机制（focusModality 标记＋抑制 CSS）注入域必须与焦点环样式作用域一致，任一单侧存在判配对断裂。
- 夹具双向钉死：有语义处断言环形态，无语义处负向锁断言环样式键不存在。此项历史夹具曾完全缺失（缺陷靠用户报告才发现、多轮才收敛），列为最高优先盲区，缺失即红。

### 载体盘点（非穷尽，以 grep 为准）
- 已知载体：悬浮球菜单、划词翻译菜单、Options、TranslationPanel、ContentFab、FileTranslate 域 SettingsSelect／ScenePromptSelect。新增或遗漏载体自动纳入检查。
- 验收证据：按载体、语义类型、选中状态表达与图标风格登记结果，每类状态表达均须由夹具与测试锁定。

### 独立验收域（不在本清单重复，排除不等于免验）
- 触控垫片（§4.3）、TextField（§5.3）、键盘导航算法细节（§6.2／§6.3）由各自专项验收清单覆盖；相关问题按对应清单验收。

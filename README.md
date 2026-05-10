# Plume

> 在本地跑的浏览器 LaTeX IDE，把 Codex / Claude Code 接进了写论文的流程里。

[English](README.en.md) | 简体中文

Plume 是一个本地运行的 LaTeX 写作环境，界面跑在浏览器里，编译和 agent 都跑在
你自己的机器上。它把 Codex CLI、Claude Code CLI 接进编辑器，让 agent 可以跨
文件改章节、修编译错误、查引用、生成插图；所有改动先落到一个隔离的工作副本，
你按 hunk 决定要不要合进正式项目。

写论文常会遇到几个具体的麻烦：插图画到一半 Tikz 写不动；让 agent 重写一段，
原文已经被覆盖；让它查 bib，结果顺手把图表说明也改了。Plume 的设计就是为了
绕开这几件事。

---

## 主要特性

### Agent 改的是副本，不是源文件

- Agent 在 `.plume/sessions/<session>/workspace` 下的副本里改东西，正式文件
  始终不动。
- 改完之后展示成 diff。可以按文件接受、按 hunk 接受、或者整个拒绝。觉得改坏
  了就 reject，不需要 ctrl-Z 回滚。
- 顶部 Tab 像浏览器一样，可以同时开几个会话：一个 Codex 在润色，一个 Claude
  在修编译错误，一个 Fallback 在查引用，互不干扰。
- Agent 卡住时可以 `Stop`，自己改两行再让它继续。

### 直接生成插图

内置 `generate-image` skill，调用 GPT Image 2。可以让 agent 直接把 PNG 写进
项目的 `figures/` 目录，比如：

> "画一张系统架构图，左边数据预处理，中间 transformer，右边三个分类头。"

生成的图作为新文件出现在 patch review 里，确认后再进项目。LaTeX 里直接：

```latex
\includegraphics[width=\linewidth]{figures/overview-01.png}
```

鉴权和模型配置从 `~/.codex/auth.json` 和 `~/.codex/config.toml` 读，不需要
另外设环境变量。复杂的实验图建议先把坐标轴、模块、箭头描述清楚，让 agent 出
草稿，再自己微调。

### 本地运行

- 编译在本机跑，源码、PDF、`.bib`、未发表的实验数据不会上传任何地方。
- 支持 `latexmk`、`xelatex`、`pdflatex`、`lualatex`、`tectonic`，SyncTeX 双向
  跳转可用。
- API key 和 CLI 配置只在后端读取，前端拿不到。

### 编辑器

- 三栏 Overleaf 风格：左边文件树和大纲，中间编辑器，右边 PDF 预览。
- 浅色低饱和度主题。
- 命令面板、快捷键、模糊文件查找。
- 编译错误直接标在编辑器对应行上。

---

## 环境要求

- Node.js 22+
- pnpm（通过 Corepack 管理）
- 本地 LaTeX 工具链：TeX Live / MacTeX / MiKTeX / Tectonic 任一
- *(可选)* [Codex CLI](https://github.com/openai/codex)
- *(可选)* [Claude Code CLI](https://docs.claude.com/en/docs/claude-code/overview)

没装 CLI 也能用，在 AI 面板选 **Fallback**，填一个兼容 OpenAI 或 Anthropic
协议的 endpoint 就行。

## 启动

```bash
git clone <你的仓库地址> plume
cd plume
./start.sh
```

第一次会自动用 Corepack + pnpm 装依赖，启动后：

- Web UI：`http://127.0.0.1:5173`
- 后端：`http://127.0.0.1:43210`

`./start.sh` 也支持 `stop` / `restart` / `status`。

### 手动启动

```bash
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install
pnpm dev:all
```

---

## 使用流程

1. 在欢迎页打开或新建一个 LaTeX 项目。Plume 只读取你显式指定的目录。
2. 在中间编辑器写正文。`⌘S` / `Ctrl+S` 保存，`⌘B` / `Ctrl+B` 编译。
3. 右边 AI 面板点 `+`，选 runtime（Codex / Claude / Fallback），开一个会话。
4. 输入需求，比如：
   - "把第 2 节改紧凑一点，去掉冗余过渡句，保留所有 \cite。"
   - "main.tex 编译报错，定位原因并最小化修改。"
   - "生成一张 logo 命名 plumelogo，放 figures/ 下。"
5. Agent 跑完后右边出现 diff。按文件展开，✓ 接受 / × 拒绝。
6. 想并行跑别的任务，点 `+` 再开一个 Tab。

---

## 配置

### Codex / Claude Code

按 CLI 自己的方式配置就行（`~/.codex/`、`~/.claude/`）。Plume 后端只检测
"是否安装、是否有配置"，配置内容不会回传到前端。

### Fallback API

没装本地 CLI 时，在 runtime 选 **Fallback**：

| 字段 | 说明 |
| --- | --- |
| Provider type | `openai-compatible` 或 `anthropic-compatible` |
| Base URL | 比如 `https://api.openai.com/v1` |
| Model | 比如 `gpt-4o-mini` |
| API key | 你的 key |

Fallback 配置每个会话独立，只存在浏览器内存里，不写磁盘。

---

## Skills

`skills/` 下提供两份对称的 skill（Codex 一份，Claude 一份）。软链一次就能
让对应 CLI 自动发现：

```bash
# Codex
mkdir -p ~/.codex/skills
for s in skills/codex/*; do
  ln -sfn "$PWD/$s" "$HOME/.codex/skills/$(basename "$s")"
done

# Claude Code
mkdir -p ~/.claude/skills
for s in skills/claude/*; do
  ln -sfn "$PWD/$s" "$HOME/.claude/skills/$(basename "$s")"
done
```

内置 skills：

| Skill | 作用 |
| --- | --- |
| `paper-polish` | 润色学术写作，保留 LaTeX 结构、引用 key 和事实性陈述 |
| `citation-audit` | 对照 `.bib` 校验 `\cite{}`，标出缺失或孤儿条目 |
| `latex-compile-fix` | 读编译报错，给最小化修复 patch |
| `generate-image` | 调用 GPT Image 2 生成 PNG 到 `figures/` |

---

## 项目结构

```
apps/
  server/       Fastify 后端：文件、编译、SyncTeX、agent 会话
  web/          React + Vite 前端
packages/
  shared/       前后端共享类型与协议
skills/
  codex/        Codex CLI 的 skill
  claude/       Claude Code CLI 的 skill
docs/
  architecture.md, agent-runtime.md, latex-compile.md, ui-design.md
examples/
  simple-paper, ctex-paper
```

## 开发

```bash
pnpm -r typecheck   # 类型检查
pnpm -r test        # 单元测试
pnpm -r build       # 生产构建
```

设计文档：

- [docs/architecture.md](docs/architecture.md)：进程与数据流
- [docs/agent-runtime.md](docs/agent-runtime.md)：Agent 会话机制
- [docs/latex-compile.md](docs/latex-compile.md)：编译 profile 与 root 探测
- [docs/ui-design.md](docs/ui-design.md)：主题 token 与布局

## 安全模型

- 路径用 `realpath` 校验，符号链接逃逸和 `..` 越界都会被拒绝。
- 浏览器看不到任何它没主动指向过的绝对路径。
- API key 和 CLI 配置文件只在后端读，不会进 HTTP 响应体。

## 贡献

欢迎 PR，见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 协议

[Apache License 2.0](LICENSE)。

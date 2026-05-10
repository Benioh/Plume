# Plume

[English](README.md) · 简体中文

> 面向学术 LaTeX 写作的本地优先 AI IDE。

Plume 是一个浏览器界面 + 本地 Node.js 后端的 LaTeX 论文 IDE。它直接在你的磁盘上
编辑项目,用本地 TeX 工具链编译,并把 Codex / Claude Code 当作"长任期 AI
合写人"——它们的修改先以 patch 形式提交,你逐 hunk 评审通过后才会真正落到
正式项目里。

## 亮点

- **本地优先。** 不依赖云编译,不托管项目源文件。源代码不会离开你的电脑;
  浏览器只与你本地的后端通信。
- **真·LaTeX 工具链。** 支持 `latexmk`、`xelatex`、`pdflatex`、`lualatex`、
  `tectonic`,自带 SyncTeX 源↔PDF 双向跳转。
- **AI 是合写人,不是补全。** Agent 在 `.plume/sessions/` 下的影子工作区里
  改文件,产出一个可评审的 diff;你确认后正式项目才会被改动。
- **多 agent 并行。** 类标签页的会话设计,可以同时跑多个 Codex / Claude /
  Fallback API 会话,互不串扰。
- **可插拔 Skill。** Codex 与 Claude 各有一份现成的 skill 目录(润色、引用
  审计、编译错误修复、生图)。
- **护眼界面。** 三栏 Overleaf 风格布局,低饱和度浅色主题。

## 环境要求

- Node.js 22+
- pnpm(通过 Corepack;较新 Node 自带)
- 本地 LaTeX 工具链:TeX Live / MacTeX / MiKTeX / Tectonic 任一即可
- 可选:[Codex CLI](https://github.com/openai/codex)
- 可选:[Claude Code CLI](https://docs.claude.com/en/docs/claude-code/overview)

如果两个 CLI 都没装,可在设置里启用 Fallback,接 OpenAI 兼容或 Anthropic
兼容的 HTTP API。

## 安装 LaTeX 工具链

Plume 只调度编译,不内置 TeX 发行版。按你的操作系统选一个装上,装完后跑
`latexmk --version`(或 `tectonic --version`)确认已加入 `PATH`。

### macOS

```bash
# 完整版(约 5 GB,基本写论文需要的都有)
brew install --cask mactex-no-gui

# 或者 BasicTeX(约 100 MB)按需装包
brew install --cask basictex
sudo tlmgr update --self
sudo tlmgr install latexmk collection-fontsrecommended
```

### Ubuntu / Debian

```bash
# 精简版,适合大多数论文
sudo apt install texlive-latex-extra texlive-xetex texlive-fonts-recommended \
                 texlive-bibtex-extra biber latexmk

# 或完整版(约 4 GB)
sudo apt install texlive-full
```

### Arch / Manjaro

```bash
sudo pacman -S texlive-most texlive-lang biber
```

### Windows

- [TeX Live](https://tug.org/texlive/) — 官方版,跨平台,推荐。
- [MiKTeX](https://miktex.org/download) — 按需联网下载缺失宏包。

装完后重新打开终端,确保 `latexmk.exe` 在 `PATH` 里。

### Tectonic(跨平台,无需完整 TeX 发行版)

[Tectonic](https://tectonic-typesetting.github.io) 是一个自包含引擎,首次
编译时按需拉宏包 —— 不想装几个 GB 的 TeX 发行版时很合适:

```bash
# macOS
brew install tectonic
# Linux / WSL
cargo install tectonic
# 或者去 https://github.com/tectonic-typesetting/tectonic/releases 下二进制
```

然后在 Plume 项目设置里把编译 profile 切到 **Tectonic**。

### 中文论文

写中文论文(`ctexart`、`xeCJK` 等)需要装中文宏包:

```bash
# Debian / Ubuntu
sudo apt install texlive-lang-chinese
# Arch
sudo pacman -S texlive-lang-chinese
# TeX Live(任意系统)
tlmgr install ctex xeCJK fandol
```

中文文档要用 **XeLaTeX** profile 编译(Plume 检测到 `\documentclass{ctexart}`
之类时会自动切换)。

## 快速开始

```bash
git clone <你的仓库地址> plume
cd plume
./start.sh
```

首次运行会通过 Corepack + pnpm 自动装依赖并启动两个进程:

- Web UI:    http://127.0.0.1:5173
- 后端:      http://127.0.0.1:43210

`./start.sh stop` / `./start.sh restart` / `./start.sh status` 也可用。

### 手动启动

```bash
corepack enable
corepack prepare pnpm@9.15.4 --activate
pnpm install
pnpm dev:all
```

## 怎么用

1. 在欢迎页打开或新建一个项目。Plume 只注册你给它的那条路径,磁盘上其他
   文件不会被读到。
2. 在中间编辑区里改 `.tex` / `.bib` / 资源文件。`⌘S` / `Ctrl+S` 保存,
   `⌘B` / `Ctrl+B` 编译。
3. 点开右侧 AI 抽屉,按 `+` 新建会话,选 runtime(Codex / Claude / Fallback),
   开始对话。
4. Agent 在沙箱化的影子工作区里跑,完成后给出 diff。可以按文件或按 hunk 评审,
   只有你 accept 的部分才会写回正式项目。
5. 想同时让 agent 处理论文不同部分?直接开多个 Tab,互不影响。

## 配置

### Codex / Claude Code

Plume 会调用你已经装好的 CLI,沿用你既有的 `~/.codex/` 或 `~/.claude/` 配置即可。
Plume 只读取这些位置的"是否存在/是否可用"信息,**绝不**会把 API key 或配置
内容回传给浏览器。

### Fallback API

如果不想装原生 CLI,可以在 runtime 选择器里切到 **Fallback**,填写:

- Provider 类型 — `openai-compatible` 或 `anthropic-compatible`
- Base URL(例如 `https://api.openai.com/v1`)
- 模型名
- API Key

Fallback 配置是按会话存的,只活在当前浏览器标签页里,不会落盘。

## Skills

`skills/` 目录里附带了 Codex 与 Claude 两套 skill 定义。每个 skill 是自包含的
目录,**软链一次**就能被 agent 发现:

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

内置 skill 一览:

| Skill                | 作用                                                                 |
| -------------------- | -------------------------------------------------------------------- |
| `paper-polish`       | 改写润色,严格保留 LaTeX 结构、引用与论点。                          |
| `citation-audit`     | 比对 `\cite{}` 与 `.bib`,标出缺失或不一致的条目。                   |
| `latex-compile-fix`  | 诊断编译错误,给出最小化修复 patch。                                 |
| `generate-image`     | 调用 GPT 图像 API 生成 logo / 架构图,保存到项目的 `figures/` 下。   |

`generate-image` 自动从 `~/.codex/auth.json` 读 API key、从 `~/.codex/config.toml`
读 base URL,无需额外环境变量。

## 仓库结构

```
apps/
  server/   Fastify 后端:文件系统 / 编译 / SyncTeX / agent 会话管理
  web/      React + Vite 前端
packages/
  shared/   跨包共享的类型与协议定义
skills/
  codex/    Codex CLI 用的 skill 目录
  claude/   Claude Code CLI 用的 skill 目录
docs/
  architecture.md, agent-runtime.md, latex-compile.md, ui-design.md
examples/
  simple-paper, ctex-paper
```

## 开发

```bash
pnpm -r typecheck     # 全部包做类型检查
pnpm -r test          # 单元测试
pnpm -r build         # 生产构建
```

Web UI 跑在 `5173` 端口,通过 Vite 把 `/api` 与 `/ws` 代理到后端的 `43210`。
编译产物始终在本地,落到 `.plume/build/`;agent 会话工作区在
`.plume/sessions/<session>/workspace`,只有 patch 被接受后才会触碰正式项目。

更多细节看:

- [docs/architecture.md](docs/architecture.md) — 进程与数据流概览
- [docs/agent-runtime.md](docs/agent-runtime.md) — AI 会话工作机制
- [docs/latex-compile.md](docs/latex-compile.md) — 编译 profile 与根文件检测
- [docs/ui-design.md](docs/ui-design.md) — 主题 token 与布局

## 安全模型

- 所有路径经 `realpath` 校验,后端会拒绝软链 / `..` 越权。
- 浏览器看不到后端拼接出来的绝对路径(除非用户自己提供过)。
- API key 与 CLI 配置只在服务端读取,绝不会写进 HTTP 响应里。

## 贡献

欢迎 PR。流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 协议

Apache License 2.0,详见 [LICENSE](LICENSE)。

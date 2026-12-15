# InferRSI Design

**2026-12-15 · 推理优化与 vLLM‑Omni 联合设计**　[阅读全文](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all#p1) · [七页主讲](https://dong1017.github.io/inferrsi-design/review-20261215.html#p1) · [架构调研](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all#p5) · [新旧架构](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all#p13)

页面右上角可以复制当前页链接。选择「反馈本页」会打开带页码和链接的 GitHub 议题草稿，由评阅人确认提交。

[架构全景](https://dong1017.github.io/inferrsi-design/) · [接口契约](https://dong1017.github.io/inferrsi-design/interfaces.html) · [架构评审](https://dong1017.github.io/inferrsi-design/problems.html) · [架构决策](https://dong1017.github.io/inferrsi-design/decision.html) · [RSI 对照](https://dong1017.github.io/inferrsi-design/rsi.html) · [社区进展](https://dong1017.github.io/inferrsi-design/community.html)

## 版本与证据

- 12 月 15 日的[联合设计评审](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all#p13)是技术提案，引用 [798d20fe](https://github.com/InferMatrixLab/InferRSI/commit/798d20fe3dc70b98a1a2ce840349723cdb8aa3b9) 的实现快照。全文含 20 页正文与 8 页附录，可用 [Knowledge](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all&view=knowledge#p5)、[Harness](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all&view=harness#p5)、[Trace](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all&view=trace#p5)、[Benchmark](https://dong1017.github.io/inferrsi-design/review-20261215.html?route=all&view=benchmark#p5) 分享指定对照视角。
- 架构全景、接口及问题清单于 2026-12-15 按 [InferRSI e503e494](https://github.com/InferMatrixLab/InferRSI/commit/e503e49421f52ae1022655e05d3a081c416bebe1) 复核。24 张图包括[异步轮次](https://dong1017.github.io/inferrsi-design/#interfaces-07-async-round)、[带适用条件的知识](https://dong1017.github.io/inferrsi-design/#modules-04-knowledge)、[跨卡剖析](https://dong1017.github.io/inferrsi-design/#components-07-profiler)和[Box 热更新](https://dong1017.github.io/inferrsi-design/interfaces.html#box-update)。
- 12 月 12 日的 14 个仓库专题、适配决策和 P9–P12 的 CPU 实验保留原取证版本 [47c8b60d](https://github.com/InferMatrixLab/InferRSI/commit/47c8b60dabfa6557fb170a2a4ce0e9d6c632a7e5)。最新评审、静态复核和历史实验分别标注，设备侧效果仍需在对应负载上验证。
- 社区统计按[协作指南](https://github.com/InferMatrixLab/InferRSI/blob/e503e49421f52ae1022655e05d3a081c416bebe1/docs/agent-collaboration.md#L128-L135)中的 7 个维护账号归组，包含这些账号的人工和自动操作。名单变更时同步更新脚本和页面说明。

## 维护图集

顶栏的「系统架构」包含架构全景、接口契约、架构问题、联合设计评审和适配决策。「RSI 对照」和「社区进展」分别展示项目对照与社区统计。架构图集和社区页左上角复用 [InferRSI 浅色 Logo](https://github.com/InferMatrixLab/InferRSI/blob/e503e49421f52ae1022655e05d3a081c416bebe1/docs/assets/logo/inferrsi-logo-light.svg)，直接内嵌 SVG，离线打开时也能显示。

- 更新单张图时，编辑 `sources/` 下对应图稿并保留文件名，已发布的图表锚点由文件名生成。图稿开头的 `%% source:` 标明源码路径。如果单张图基于不同的 InferRSI 提交，用 `%% revision:` 记录完整提交 SHA。
- 在仓库根目录运行 `node scripts/refresh-design-atlas.cjs`，把新图稿写入自包含的 `index.html`。用 `node scripts/refresh-design-atlas.cjs --check` 校验图稿和页面一致。图表与对应生成页面放在同一次提交中。
- 接口契约和架构评审分别维护在 `interfaces.html` 和 `problems.html`。接口流程统一链接到架构全景中的时序图。
- `decision.html` 是独立的架构决策讨论稿，内含 RedRSI-Serve 与 CO-RSI 的适配边界、历史数据复算和目标架构。页面不依赖在线脚本。

## 维护 RSI 对照

直接用浏览器打开 `rsi.html`。项目卡片、对照路径和实验方案均内嵌，站内图与说明可离线阅读，访问上游仓库和议题需要网络。14 个上游仓库均有专题入口。CO-RSI、GEAK、OpenEvolve、InfraRSI、RedRSI-Serve、FlashRSI 另有全景和关键时序。后两者分别使用 `#map-redrsi`、`#seq-redrsi`、`#map-flashrsi`、`#seq-flashrsi`，原有 `#redrsi`、`#flashrsi` 保留为专题图。用 `#knowledge`、`#lineage`、`#noise` 或 `#transfer` 分享对应问题。

更新时按问题选一条上游执行路径，核验各节点的完整提交 SHA 与行号，记录研读日期、对应的 InferRSI 基线和不适用条件。先核对实现，再更新复现实验和 `problems.html` 的状态。CPU 反例与尚未执行的真机实验分开标记。变更后检查窄屏、直接访问锚点及返回导航。

## 发布

`main` 的 GitHub Actions 发布七个页面。社区数据每天北京时间 08:17 自动刷新，滚动展示最近 14 天。

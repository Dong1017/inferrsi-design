# [InferRSI Design](https://dong1017.github.io/inferrsi-design/)

[架构全景](./index.html) · [系统全景 · 提案](./system.html) · [接口契约](./interfaces.html) · [架构评审](./problems.html) · [RSI 对照](./rsi.html) · [社区进展](./community.html)

下载仓库后，可直接打开 index.html 离线浏览。[MindIE 诊断样例](./examples/mindie.html)使用内置合成数据。

## 版本与证据

- [系统全景](./system.html)采用 [2026-12-25 的六份 RFC 全景图](https://github.com/InferMatrixLab/InferRSI/issues/1805#issuecomment-8061754198)。图中组件与连线指向相应的提案。页面内嵌 SVG 和 Mermaid 源码，可单独下载、离线浏览。
- 2026-12-25 的实现图和接口说明按 [InferRSI 9e47d396](https://github.com/InferMatrixLab/InferRSI/commit/9e47d396bdf45557ec5d005473236b8696b3cb38) 核对。架构全景共 27 张图，接口契约与架构评审使用相同的实现基线。
- P9–P12 的 CPU 反例来自 [47c8b60d](https://github.com/InferMatrixLab/InferRSI/commit/47c8b60dabfa6557fb170a2a4ce0e9d6c632a7e5)。复核源码与复现实验分开记录，设备效果仍需在对应负载上验证。
- 社区统计滚动展示最近 14 个完整自然日，按[协作指南](https://github.com/InferMatrixLab/InferRSI/blob/9e47d396bdf45557ec5d005473236b8696b3cb38/docs/agent-collaboration.md#L132-L135)中的 7 个账号归组。结果包含这些账号的人工和自动操作。

## 维护图集

「系统架构」下保留架构全景、系统全景、接口契约和架构评审。按 Ctrl+K 可以搜索，输入 P1 至 P14 可跳到对应问题。更新页面时同步核对搜索建议、问答、快捷跳转和正文。归档页面保留原地址。

- 更新单张图时，编辑 `sources/` 下对应图稿并保留文件名，已发布的图表锚点由文件名生成。图稿开头的 `%% source:` 标明源码路径。如果单张图基于不同的 InferRSI 提交，用 `%% revision:` 记录完整提交 SHA。
- 在仓库根目录运行 `node scripts/refresh-design-atlas.cjs`，把新图稿写入自包含的 `index.html`。用 `node scripts/refresh-design-atlas.cjs --check` 校验图稿和页面一致。图表与对应生成页面放在同一次提交中。
- 接口契约和架构评审分别维护在 `interfaces.html` 和 `problems.html`。接口流程统一链接到架构全景中的时序图。

## 维护 RSI 对照

按经验检索、候选生成、运行验收、跨任务复用比较 14 个上游项目。项目名指向调研时的固定提交。旧书签仍可打开原始图表和实验记录。更新时分别检查上游代码版本、InferRSI 对应契约和验证条件。

## 发布

推送到 `main` 后，GitHub Actions 校验 27 张图的源文件、刷新社区数据并发布到 GitHub Pages。发布清单包含五个主页面、系统全景、两个归档页面和 MindIE 诊断样例。

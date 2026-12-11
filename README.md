# InferRSI Design

[架构全景](https://dong1017.github.io/inferrsi-design/) · [接口契约](https://dong1017.github.io/inferrsi-design/interfaces.html) · [评审问题](https://dong1017.github.io/inferrsi-design/problems.html) · [社区进展](https://dong1017.github.io/inferrsi-design/community.html)

## 维护图集

- 更新单张图时，编辑 `sources/` 下对应图稿并保留文件名，已发布的图表锚点由文件名生成。图稿开头的 `%% source:` 标明源码路径。如果单张图基于不同的 InferRSI 提交，用 `%% revision:` 记录完整提交 SHA。
- 在仓库根目录运行 `node scripts/refresh-design-atlas.cjs`，把新图稿写入自包含的 `index.html`。用 `node scripts/refresh-design-atlas.cjs --check` 校验图稿和页面一致。图表与对应生成页面放在同一次提交中。
- 接口契约和评审问题分别维护在 `interfaces.html` 和 `problems.html`。接口流程统一链接到架构全景中的时序图。

## 发布

`main` 的 GitHub Actions 发布四个页面。社区数据每天北京时间 08:17 自动刷新，滚动展示最近 14 天。

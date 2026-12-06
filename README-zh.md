# AIoScout Document Studio

[English README](README.md)

本地优先的报价单、发票和收据生成工具。采用 AIoScout 品牌配色与标志，无需账号、后端或第三方运行时依赖。

**在线使用：** https://aioscout.github.io/document-studio/

## 功能

- Quotation、Invoice、Receipt 三种单据，实时 A4 预览
- 中英文界面切换，单据字段和生成的 PDF 保持英文
- 明细、折扣、税项、已收金额和余额自动计算
- 报价单复制为发票，发票复制为收据
- 公司资料、客户资料、付款账户和条款均可编辑
- 公司标志上传、货币选择和预览缩放
- 草稿自动保存在当前浏览器
- JSON 备份与恢复
- 适配桌面和手机编辑、预览
- 通过浏览器打印对话框的“另存为 PDF”导出

默认单据为空白模板，不包含真实客户或交易资料。

## 本地启动

无需安装依赖，直接运行：

```bash
npm run dev
```

打开 http://127.0.0.1:5173。也可以直接启动静态服务器：

```bash
python3 -m http.server 5173 --bind 127.0.0.1
```

## 数据说明

单据数据只保存在当前浏览器的 `localStorage`，应用不会上传草稿、客户资料或生成的文件。草稿不会在团队成员之间共享，也不会跨设备同步。

清除此网站的浏览器数据会删除草稿，重要资料请定期导出 JSON 备份。请避免在公用电脑中填写敏感信息。

界面语言同样保存在当前浏览器。切换界面语言不会翻译或修改单据内容。

## GitHub Pages 部署

在线地址：https://aioscout.github.io/document-studio/

部署配置位于 `.github/workflows/pages.yml`。每次推送到 `main` 都会自动发布，也可以在 Actions 页面手动触发。发布包只包含 `index.html`、`assets/` 和 `src/`，不会包含测试或文档。

仓库的 Pages 设置需要选择 **GitHub Actions** 作为发布来源。仓库需要设为 public，GitHub Free plan 下的 private repository 不能使用 Pages。

## 测试

运行单元测试：

```bash
npm test
```

启动开发服务器后，可运行浏览器冒烟测试，需要本机 Chrome：

```bash
npm run test:browser
```

测试覆盖计算、翻译字典、编辑、单据转换、草稿保存、语言切换、预览滚动、公司资料、手机布局和 PDF 生成。截图与测试 PDF 位于 `/tmp/aioscout-document-visual/`。

## 品牌资源

`assets/logo.svg` 来自 AIoScout design guideline。默认品牌色为橙色 `#f58331`，技术标签使用紫色 `#5b5ba8`。

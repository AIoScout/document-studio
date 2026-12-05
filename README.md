# AIoScout Document Studio

本地报价单、发票和收据生成工具。采用 AIoScout 品牌配色与标志，无需账号、后端或第三方依赖。默认单据为空白模板，不包含真实客户或交易资料。

## 启动

```bash
npm run dev
```

打开 http://127.0.0.1:5173 。也可以直接运行：

```bash
python3 -m http.server 5173 --bind 127.0.0.1
```

## 功能

- Quotation / Invoice / Receipt 三种单据，实时 A4 预览
- 明细、折扣、税项、已收金额和余额自动计算
- 报价转发票、发票转收据，保留客户和费用明细
- 公司资料、客户资料、付款账户、条款均可编辑
- 公司标志上传、货币选择、预览缩放
- 草稿自动保存在当前浏览器的 localStorage
- JSON 备份与恢复
- 打印或通过浏览器“另存为 PDF”导出

## 数据说明

所有数据只保存在当前浏览器，不会上传。清除浏览器网站数据会删除草稿，重要资料请定期用“备份”导出 JSON。

默认客户、联系人、项目描述、银行账户和金额均为空白。测试仅使用虚构名称与通用数值。

## 品牌资源

`assets/logo.svg` 来自 AIoScout design guideline。默认品牌色为橙色 `#f58331`，技术标签使用紫色 `#5b5ba8`。

## 测试

```bash
npm test
```

启动开发服务器后，可运行浏览器端冒烟测试（需要本机 Chrome）：

```bash
npm run test:browser
```

测试覆盖编辑、计算、单据转换、草稿持久化、公司资料、手机预览和 PDF 生成。截图与测试 PDF 位于 `/tmp/aioscout-document-visual/`。

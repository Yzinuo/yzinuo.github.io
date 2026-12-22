# Zane Blog

公开站点为 https://yzinuo.github.io/ 。主分支更新 front 后，Zane Pages 工作流在 GitHub Actions 上构建并发布。Pages 只收到 front/dist，不读取旧站、数据库或部署环境文件。浏览器使用本地文章、图片、字体、KaTeX 和 3D 履历资源。

## 使用在线写作后台

打开 https://yzinuo.github.io/admin/ ，或从博客页脚进入「写作后台」。界面公开可见，发布需要仓库所有者授权。未连接时也能写作、预览和保存本地草稿。

1. 点击「连接 GitHub」，通过弹窗中的链接创建细粒度个人访问令牌。资源所有者选 Yzinuo，仓库范围选 Only select repositories，只选择 yzinuo.github.io。仓库权限只需 Contents 的 Read and write 及自动附带的 Metadata 读取权。建议选较短有效期。
2. 将令牌填入自己博客 HTTPS 地址下的连接框。令牌只保留在当前标签页内存，刷新或断开后需重新输入。不要将令牌放进文章、聊天、代码或 Actions 日志。在 GitHub 设置中可以撤销令牌。
3. 新建或点选已有文章，填写标题、分类和日期，标签用逗号隔开。日期用于排序，不会定时发布。在 Markdown 正文中按 Ctrl+V 或 ⌘V 粘贴截图，也可点「＋ 图片」选择文件。支持 JPG、PNG、GIF、WebP 和 AVIF，单张不超过 10 MB。编辑器会插入 `![配图](notes/文件名.png)`，立即保存本机草稿并显示预览。预览仅允许站内插图。
4. 连接 GitHub 后，默认将新粘贴或选择的图片直接提交到 main 的 `front/public/notes/`，每批一次。**图片会立即公开，正文仍保存在本机。** 删除草稿或移除图片引用不会删除仓库中的图片。Pages 部署完成后可通过 `https://yzinuo.github.io/notes/文件名.png` 访问，也可在其他文章中复用原来的 Markdown 图片引用。
5. 未连接或在连接框取消勾选立即上传时，新增图片只存入本机草稿。连接不会自动上传此前的图片。点击「一键发布」时会复用已上传的插图，把正文和仍需上传的插图一起提交，包括之前上传失败、正文仍在引用的图片。GitHub Actions 随后部署。「已提交」表示 GitHub 已接收，「已上线」表示已验证 Pages 中的文章版本。部署失败可通过 [Actions](https://github.com/Yzinuo/yzinuo.github.io/actions/workflows/pages.yml) 检查并重跑。

本机草稿使用浏览器 IndexedDB。刷新页面后可从「本地草稿」继续编辑，清理站点数据或换设备后无法取回草稿，重要草稿请下载 Markdown 备份。已发布文章保留在 Git 历史中。仓库中的文章有较新版本时会阻止覆盖，请先下载草稿再刷新核对。旧 Gin 后台仍在完整部署中可用，与 Pages 不自动同步。

分类可以直接输入新名称，标签可留空。文章上线后，首页和归档页会自动列出已发布文章的分类。选择分类后可以按该分类下的标签继续筛选。点击文章日期旁的分类名，也能查看同一分类的文章。

## 在 IDE 中写作

只需在 front/src/journal/posts 下创建唯一的正整数文件名，如 25.md，按以下格式填写。无需另改索引。

```markdown
---
title: 我的健身与编程生活
date: 2026-12-16
category: 生活
tags: [健身, 日常]
---
正文从这里开始。
```

插图放在 front/public/notes，文件名用英文、数字和短横线，引用方式为 `![说明](notes/example.png)`。推送到 main 后会自动构建。不同设备开始写作前先拉取 main，避免重复使用相同编号。

本地使用 Node 22 和 pnpm 9.15.4。在 front 和 admin 分别执行 pnpm install --frozen-lockfile。在 front 执行 pnpm build:pages，接着在 admin 执行 node --test studio/*.test.js 和 pnpm build:studio，最后回到 front 执行 pnpm preview --mode pages。后台构建输出在 front/dist/admin。请勿将 front/dist 上传到仓库。

## 迁移范围

2026-12-16 的 zanecode.top 公开文章快照含 22 篇正文、标题、日期、分类、标签及 47 个去重图片文件。文章 ID 与原站一致。摘要列表与每篇详情的正文已经逐项比较。封面文件保留在索引中。22 号文章原图“图片和附件/image%206.png”无法从原站读取，正文中注明了替代说明。八条履历描述与仓库内容一致。

原数据库、账号、草稿、浏览计数、评论和留言未包含在公开快照中。关停旧服务前应另行备份 MySQL、上传目录、对象存储及部署配置，保存在私有位置。原站用户登录、评论写入、数据库管理和实时接口只在完整部署中启用。

## 保留 Gin 服务的部署

Web image 工作流在 GitHub 托管的 Linux x86-64 运行器上构建前台和管理端，输出已打包的 Nginx 镜像，保留 30 天。可手动触发重建。服务器无需安装 Node 或运行前端打包。请先配置 deploy/start/.env 以及证书。

- 安装并登录 gh 后执行 bash deploy/bootstrap.sh，自动下载主分支最近一次成功的 Web image 构建，校验、导入并部署。完整部署仍可构建 Go 和 MySQL 镜像。
- 也可提前下载 Actions 中的 gvb-web-linux-amd64，解压后执行 bash deploy/bootstrap.sh /绝对路径/解压目录。
- 只更新前端时用 WEB_ONLY=1 bash deploy/bootstrap.sh。回滚可指定旧版本的解压目录。若直接使用 Compose，先导入镜像并将 WEB_IMAGE 指向已有的 gvb-web:<提交哈希>。
- GitHub Pages 部署与 Web image 工作流互相独立。Pages 不依赖镜像、gh 或自有服务器。

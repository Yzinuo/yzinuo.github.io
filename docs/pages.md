# Zane Blog

公开站点为 https://yzinuo.github.io/Gin_Gorm_Blog/ 。主分支更新 front 后，Zane Pages 工作流在 GitHub Actions 上构建并发布。Pages 只收到 front/dist，不读取旧站、数据库或部署环境文件。浏览器使用本地文章、图片、字体、KaTeX 和 3D 履历资源。

## 写文章

1. 在 front/src/journal/posts 添加一篇以唯一正整数命名的 Markdown 文件，例如 25.md。
2. 在 front/src/journal/index.json 追加一项。字段 id 对应文件名，title 是标题，date 用 YYYY-MM-DD，category 是分类，tags 是字符串数组，cover 可为空字符串。
3. 将插图放进 front/public/notes，在正文引用 ![说明](notes/example.png)。使用 Markdown 的行内公式或独立公式时，用美元符号包住公式。
4. 提交到 main，查看 Actions 中的 Zane Pages。回滚时还原对应提交后再推送。原后台改动不会自动同步到 Pages。

本机使用 Node 22 和 pnpm 9.15.4。在 front 下执行 pnpm install --frozen-lockfile、pnpm build:pages、pnpm preview --mode pages。开发模式可用 pnpm dev --mode pages。更改项目路径时同步修改 front/.env.pages。构建会生成归档、履历和各篇文章的入口 HTML，支持直接打开和刷新。

## 迁移范围

2026-12-16 的 zanecode.top 公开文章快照含 22 篇正文、标题、日期、分类、标签及 47 个去重图片文件。文章 ID 与原站一致。摘要列表与每篇详情的正文已经逐项比较。封面文件保留在索引中。22 号文章原图“图片和附件/image%206.png”无法从原站读取，正文中注明了替代说明。八条履历描述与仓库内容一致。

原数据库、账号、草稿、浏览计数、评论和留言未包含在公开快照中。关停旧服务前应另行备份 MySQL、上传目录、对象存储及部署配置，保存在私有位置。登录、评论写入、管理后台和实时接口只在完整部署中启用。

## 保留 Gin 服务的部署

Web image 工作流在 GitHub 托管的 Linux x86-64 运行器上构建前台和管理端，输出已打包的 Nginx 镜像，保留 30 天。可手动触发重建。服务器无需安装 Node 或运行前端打包。请先配置 deploy/start/.env 以及证书。

- 安装并登录 gh 后执行 bash deploy/bootstrap.sh，自动下载主分支最近一次成功的 Web image 构建，校验、导入并部署。完整部署仍可构建 Go 和 MySQL 镜像。
- 也可提前下载 Actions 中的 gvb-web-linux-amd64，解压后执行 bash deploy/bootstrap.sh /绝对路径/解压目录。
- 只更新前端时用 WEB_ONLY=1 bash deploy/bootstrap.sh。回滚可指定旧版本的解压目录。若直接使用 Compose，先导入镜像并将 WEB_IMAGE 指向已有的 gvb-web:<提交哈希>。
- GitHub Pages 部署与 Web image 工作流互相独立。Pages 不依赖镜像、gh 或自有服务器。

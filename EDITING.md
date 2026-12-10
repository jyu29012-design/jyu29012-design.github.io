# 作品集编辑说明

## 可视化编辑窗口（推荐）

在项目文件夹打开两个终端，分别运行 `npm run dev` 和 `npm run editor`。
打开 http://localhost:3001/ 。左侧修改布局、项目、图片和视频，右侧实时预览。
点击“保存到项目”后，内容写入 `public/portfolio-content.json`，上传素材写入 `public/uploads`。
上一版内容自动备份在 `.local-editor/backups`，移除项目或图片不会删除原素材。
保存不会发布线上网站。现在应优先通过窗口修改内容，下面的源码方式仅为备用；JSON 内容会覆盖源码默认值。

这是代码网站，不是 Cargo 编辑器；编辑窗口只在本机运行，不是在线后台。

## 调整尺寸

打开 app/globals.css，修改文件开头的变量：

- --portfolio-left-width: 50%：左栏宽度（右栏自动分配剩余宽度）。
- --portfolio-text-size: 14px：作品集字号。
- --portfolio-gap: 10px：左右留白。
- --portfolio-media-ratio: 16 / 10：图片和视频容器宽高比。改成 4 / 3 会更高。

图片使用 contain，保留完整画面；如希望铺满并允许裁切，修改文件末尾的 object-fit: contain 为 cover。

## 修改文字

打开 app/portfolio-showcase.tsx，在 projects 数组中修改 title、type、indexType、year、description。不要删除字符串外的引号、逗号或 JSX 标签。

## 添加图片

把图片复制到 public/images，建议使用英文文件名。随后在相应项目的 images 数组中添加：

```tsx
{ src: "/images/new-photo.jpg", alt: "图片说明", width: 1920, height: 1080 },
```

路径中不要写 public。数组的顺序就是浏览顺序。

## 添加视频

把 MP4（H.264）视频复制到 public/videos，在项目 images 数组中添加：

```tsx
{ kind: "video", src: "/videos/installation.mp4", alt: "装置视频", width: 1920, height: 1080 },
```

视频有播放控制，不会自动出声。大视频建议先压缩，不要将原始 MOV 直接放入网页。

## 预览与发布

在项目目录终端运行 npm run dev，打开终端显示的本地地址，再进入 /portfolio。保存文件后预览自动刷新。

本地文件修改不会自动更新线上网站；确认后请让 Codex 检查并发布。上传后台、拖拽编辑和自动保存尚未实现。

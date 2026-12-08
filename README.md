# @printine/pod-editor 最小接入示例

用 Next.js 演示 `@printine/pod-editor` 的两种接入方式：

- **全定制**：`PrintineDesigner` 完整编辑器。传入 Model ID 就打开，编辑器用到的宿主接口都已实现（上传、我的图片、素材库代理、预设色板、2D 预览渲染）。演示不保存设计：未传 `adapters.templates`，编辑器里不显示“保存为设计”；未传 `onSave`，预览页不显示 Done。
- **半定制**：`PrintineSemiRenderer` + `PrintineSemiInteractEditor`。传入一个已审核的设计作品 ID，顾客只能修改设计师允许的文字、图片、颜色、位置和背景色，右侧表单由宿主自己根据设计数据生成，左侧实时预览。

刻意不包含：登录、数据库、购物车、下单、支付。数据以文件形式存在 `./data`，只用于演示。

## 运行

需要 Node.js 22+ 和 npm。

```bash
npm install
cp .env.example .env   # 填入 PRINTINE_APP_KEY
npm run dev
```

打开 http://localhost:3000，首页有全定制和半定制两个入口，演示用的 Model ID 和作品 ID 写在 `app/page.tsx` 顶部，换成你自己的即可。也可以直接访问：

```
/design/<modelId>                      全定制，使用 Model 的第一个变体
/design/<modelId>?variant=<variantId>  全定制，指定变体
/easy/<workId>                         半定制（作品必须是 easy_customize 模式）
...?design=<designId>                  重新打开已保存的设计（两种都支持）
```

App Key 只在服务端使用，需要的权限：

| 权限 | 用途 |
| --- | --- |
| `models:read` | 全定制：读取 Model 和底板素材 |
| `assets:read` | 全定制：字体、图形、剪贴画 |
| `designs:read` | 半定制：读取设计作品及其素材 |

## 全定制的数据流

```
浏览器                                   本应用（服务端）                       Printine Gateway
──────                                   ──────────────                        ────────────────
Designer.tsx ── GET /api/base-plate/{id} ─▶ 读取 Model + manifest ───────────▶ /v1/models/{id}[/manifest]
             ◀─ { basePlate, variantId } ── manifest → basePlate (lib/model.ts)
PrintineDesigner
  ├─ 底板 SVG / 效果图图层 ─ GET /api/model-assets/... ─▶ 仅限 manifest 内的文件 ─▶ /v1/models/{id}/assets/...
  ├─ 字体 / 图形 / 剪贴画 ── GET /api/v1/editor/* ────▶ 转发并改写文件 URL ───▶ /api/v1/editor/*
  ├─ adapters.uploadImage ─ POST /api/uploads
  ├─ adapters.assets ────── GET /api/uploads、DELETE /api/uploads/{id}
  ├─ adapters.library.colors  前端常量 PRESET_COLORS
  └─ onRenderPreview ────── 浏览器内用 PrintineSemiRenderer 逐个视角渲染
```

## 半定制的数据流

```
浏览器                                   本应用（服务端）                       Printine Gateway
──────                                   ──────────────                        ────────────────
EasyCustomizer.tsx ─ GET /api/easy-context/{workId} ─▶ 读取作品 + customization-context ─▶ /v1/design-products/{id}[/customization-context]
                   ◀─ { basePlate, designData, backgroundCustomized }
                        资源路径改写为 /api/easy-assets/...，manifest 转成 basePlate
  ├─ 图片 / 字体 ───────── GET /api/easy-assets/... ─────────────────────▶ /v1/design-products/{id}/customization-assets/...
  ├─ 表单 ──────────────── 根据 designData 里各对象的 customConfig 生成（lib/easy.ts）
  ├─ 改文字 ────────────── rendererRef.updateText() 重新排版，再写回 designData
  ├─ 换照片 ────────────── POST /api/uploads，按原图片框等比裁切
  ├─ 移动 ──────────────── PrintineSemiInteractEditor，只能拖动 moveable 的对象
  └─ 预览 ──────────────── PrintineSemiRenderer（designData 变化后 250ms 重新渲染）
```

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `components/Designer.tsx` | **全定制主要看这个**：加载底板、实现全部 adapters 和回调、挂载 `PrintineDesigner` |
| `components/EasyCustomizer.tsx` | **半定制主要看这个**：加载作品、生成表单、改文字/图片/颜色/背景、移动、预览 |
| `lib/easy.ts` | 半定制规则：从 `customConfig` 找出可编辑元素、同步修改、图片裁切、合并移动结果 |
| `lib/design-product.ts` | 读取设计作品和 customization-context，改写资源地址，生成 `basePlate` |
| `app/api/easy-context/[workId]`、`easy-assets/...` | 半定制上下文、作品资源代理 |
| `components/useLocalRenderer.tsx` | 用 `PrintineSemiRenderer` 在浏览器里把设计渲染到商品视角，供全定制的 2D 全屏预览使用 |
| `lib/model.ts` | 读取 Model / manifest，并把 manifest 转成 SDK 需要的 `basePlate` |
| `lib/printine.ts` | 服务端 Gateway 请求，带 App Key |
| `lib/storage.ts` | 演示用的文件存储 |
| `app/page.tsx`、`public/screens/` | 首页（示例站点介绍和两个入口）及其配图，配图是本示例的实际截图 |
| `app/api/base-plate/[modelId]` | 返回 `basePlate`、变体 ID、商品展示信息 |
| `app/api/model-assets/...` | Model 图片代理（底板 SVG、效果图图层） |
| `app/api/v1/editor/[...path]` | SDK 默认请求的素材库代理（路径固定，不能改） |
| `app/api/uploads`、`templates`、`designs`、`files` | 上传 / 我的图片、我的设计、最终设计保存、文件读取 |

## 全定制接入要点

- **只在浏览器加载**：Next.js 中用 `next/dynamic(..., { ssr: false })`，单写 `'use client'` 不够。
- **`productId` 是变体 ID**，保存时作为 `variant_id` 原样返回。
- **保持引用稳定**：`basePlate`、`adapters` 和各个回调要用 `useMemo` / `useCallback`，引用变化会让编辑器重新初始化。切换 Model、变体或设计记录时改 `key`。
- **URL 必须完整**：上传、我的图片返回的 URL 要能被浏览器直接加载，示例在前端用 `new URL(url, origin)` 补全。
- **宿主错误先提示再抛出**：adapter 和 `onSave` 失败时，先显示错误，再 throw/reject，SDK 会恢复 loading 状态，但不会再提示。`onSave` 只有在真正保存成功后才 resolve。
- **原样保存 `design_data`**：重新打开时传给 `initialDesignData`，同时固定当时的 Model 版本（示例保存了 `model_version`，加载时带 `?version=`）。
- **`previewBlob` 不一定有**：没有时示例用 `PrintineSemiRenderer` 自己渲染第一个视角。
- **素材库代理**：SDK 会从页面同源请求 `/api/v1/editor/fonts`、`/shapes`、`/clipart-categories`，文件 URL 也必须指向本站代理。`APP_ORIGIN` 要设置成浏览器实际访问的地址。

## 半定制接入要点

- **表单由宿主生成**：SDK 不提供半定制表单。哪些元素可改、怎么改，读设计数据里每个对象的 `customConfig`（字段说明见 `lib/easy.ts` 开头）。表单要从作品原始数据生成，不要从顾客改过的数据生成。
- **改文字要用 `updateText()`**：只改 `text` 会被裁进旧宽度。`updateText()` 返回排版后的几何字段，整份合并回对象；字体也要一起传，排版才按正确字体测量。
- **`syncKey` 相同的对象一起改**，例如正反面的同一个名字。
- **换图片不移动版面**：新图按原图片框等比铺满并居中裁切。
- **资源地址要完整**：渲染器在 Worker 里加载图片和字体，示例服务端直接返回带 `APP_ORIGIN` 的绝对地址。
- **固定版本**：保存的设计记下作品 `revision`，重新打开时按这个版本读取，作品之后再更新也不影响。
- **轻量入口**：半定制从 `@printine/pod-editor/semi-renderer` 导入，不会加载完整编辑器、Pixi 或 Babylon。

## 用到生产环境之前

这个示例省略了以下内容，正式接入时需要补上：

- 用户身份和数据归属：上传、我的图片、我的设计、已保存设计都应按用户隔离。
- 素材库代理的访问控制和限流：只允许有编辑会话的用户访问。
- 真正的存储：数据库和对象存储；如需缩略图，由上传接口生成并返回 `thumbnailUrl` / `canvasThumbnailUrl` / `thumbnailScale`。
- 保存设计后的业务流程：加入购物车、下单、把设计提交给 Printine 履约。
- 半定制保存时在服务端再校验一次：只允许改动 `customConfig` 允许的元素和字段（参考 storefront-demo 的 `validateEasyDesignPatch`）。

完整的参考实现见 storefront-demo 项目。SDK 文档在 `node_modules/@printine/pod-editor/docs/`。

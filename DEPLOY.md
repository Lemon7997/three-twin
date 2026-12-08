# 发布到 GitHub Pages（发链接给朋友看）

> 已就绪：`vite.config.js` 里 `base: './'`，所以产物在 `https://<用户名>.github.io/three-twin/` 这种子路径下也能正常加载；`.github/workflows/deploy.yml` 会在每次 push 到 `main` 时自动构建并发布 `dist/`。

## 0. 前置条件
- GitHub 账号（已验证你已有）
- 本机已安装 Git（本项目已在 `three-twin/` 里 `git init -b main`，46 个文件已 staged，尚未 commit）
- 本机尚未配置 `git user.name` / `git user.email`

## 1. 在 GitHub 上建仓库（网页操作，约 1 分钟）
1. 打开 https://github.com/new
2. **Repository name** 填 `three-twin`
3. 可见性选 **Public**（GitHub Pages 对 Free 账号要求仓库公开）
4. **不要**勾选 "Add a README file" / ".gitignore" / "license"（保持空仓库，避免和本地第一次 push 冲突）
5. 点 **Create repository**

## 2. 本机提交并推送
把 `<你的用户名>` 和 `<你的邮箱>` 换成自己的（邮箱可用 GitHub 提供的 `xxxx@users.noreply.github.com`）：

```bash
cd "D:/桌面存储/文档/deepseek-harness/default-workspace/three-twin"

git config user.name  "<你的用户名>"
git config user.email "<你的邮箱>"

git commit -m "feat: 注塑机数字孪生（Three.js，工序仿真 + 剖切透视 + 交互聚焦）"

git remote add origin https://github.com/<你的用户名>/three-twin.git
git push -u origin main
```

> 首次 push 会弹窗要求登录 GitHub。**密码已不能用**，请用 **Personal Access Token**：
> GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token，
> 勾选 `repo`（或 fine-grained token 的 Contents: Read and write），把 token 当作密码粘贴。

## 3. 打开 Pages（网页操作，约 30 秒）
仓库页 → **Settings** → 左侧 **Pages** → **Build and deployment** 里 **Source** 选 **GitHub Actions**。

（只要 Source 是 GitHub Actions，push 触发的那次 workflow 就会自动部署；如果你在 push 之前就设好了 Source，第一次 push 会直接生效。）

## 4. 查看结果
1. 仓库页 → **Actions** 标签，看 "Deploy to GitHub Pages" 是否变绿
   - 失败最常见原因：`npm ci` 报 lockfile 不一致（本项目锁文件已验证可用，正常不会出现）
2. 成功后地址固定为：

```
https://<你的用户名>.github.io/three-twin/
```

3. 以后每次改了代码，只要 `git add -A && git commit -m "..." && git push`，2 分钟左右自动更新。

## 5. 分享给朋友
- 直接发上面那个链接即可。
- 国内访问 `github.io` 时快时慢，如果朋友打不开：
  - 建议对方用手机流量 / 切换网络重试一次；
  - 或换用 Cloudflare Pages（同样是把 `dist/` 拖进去，步骤见下）。

## 附：如果改用 Cloudflare Pages（无需 Git）
1. 本地构建：`npm run build`
2. 登录 https://dash.cloudflare.com/ → **Workers & Pages** → **Create** → **Pages** → **Upload assets**
3. 把 `three-twin/dist` 整个文件夹拖进去 → 得到 `https://<项目名>.pages.dev/`
4. 之后每次修改重复第 1、3 步（覆盖上传）即可

## 附：本机验证记录
- `npm ci`（干净安装，按 lockfile）→ 通过
- `npm run build` → 通过，产物 `dist/` 约 684 KB（`index.html` + `assets/`，相对路径）
- `npm run preview` 服务的 `dist` 在浏览器中渲染正常（canvas 存在、工序状态机运行）
- 本机内网地址（同一 Wi-Fi 的朋友可直接访问最新代码）：`http://192.168.0.130:5173/`（需保持 `npm run dev` 运行）
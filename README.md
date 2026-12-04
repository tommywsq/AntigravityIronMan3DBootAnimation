# ANTIGRAVITY × IRON MAN — 3D Boot Animation

<p align="center">
  <b>为 Google Antigravity 打造的钢铁侠 / J.A.R.V.I.S. 主题实时 3D 开机动画</b><br>
  Three.js WebGL 实时渲染 · 万级能量粒子 · 全息 HUD · 纯代码合成电影音效 · 双屏自动同屏 · 后台预加载无缝衔接
</p>

<p align="center">
  <img src="assets/preview-reactor.jpg" width="32%" alt="Arc Reactor Assembly" />
  <img src="assets/preview-surge.jpg" width="32%" alt="400% Power Surge" />
  <img src="assets/preview-logo.jpg" width="32%" alt="ANTIGRAVITY Reveal" />
</p>

---

## ✨ 效果亮点

- **真 3D 实时渲染（非视频）**：基于 Three.js + HDR Bloom + 色散/故障后处理，支持任意分辨率清晰显示，离线可用（已内置打包脚本，**无需安装 Node.js 即可使用**）。
- **电影级 10.7 秒分镜**：
  - `0.0 – 1.2s`：故障闪烁切入，J.A.R.V.I.S. 全息 HUD 展开（罗盘、诊断日志、实时频谱、示波器、HEX 数据流）。
  - `1.2 – 3.6s`：3D Mark VI 方舟反应堆从空间飞入逐件组装（金属外壳、12 颗螺栓、10 组铜线圈、三角核心），外围 3D 陀螺仪全息环锁定。
  - `3.6 – 6.0s`：能量过载飙升至 `400%`，吸积盘加速旋转、电弧四射、红色 `POWER SURGE` 警报、镜头环绕震动。
  - `6.0s`：白闪 + 金/青/红三重冲击波 + 六边形能量护盾扩散 + 重低音轰鸣。
  - `6.3 – 10.7s`：万千粒子聚合成金红色 **ANTIGRAVITY** 标题并掠过扫光，“J.A.R.V.I.S. ONLINE // ALL SYSTEMS NOMINAL”“WELCOME BACK, SIR.” → 淡出无缝进入 Antigravity。
- **纯代码电影音效**：Web Audio API 实时合成低频轰鸣、金属合体撞击、充能啸叫、能量爆发与尾声和弦，零外部音频依赖。
- **双屏自动同屏**：自动读取 Antigravity 上次打开的显示器（`window_state.json`），在**同一块屏幕**全屏无边框置顶播放，无“按 F11 退出全屏”气泡提示。
- **后台预加载，无缝衔接**：动画一播即在后台启动 Antigravity，动画结束瞬间直接呈现已加载完成的 Antigravity 主界面，告别等待。
- **安全无侵入**：不修改 Antigravity 安装目录，官方更新不受影响，随时可一键还原。

> 播放过程中随时按 **Esc / Enter / 空格** 或 **双击屏幕** 可立即跳过动画。

---

## 🚀 快速安装（Windows）

### 运行环境
- Windows 10 / 11
- 已安装 **Antigravity**（默认路径 `%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe`）
- 已安装 **Microsoft Edge**（Windows 自带）或 **Google Chrome**

### 方法一：一键安装（推荐，无需命令行）

1. 点击本仓库右上角 **Code → Download ZIP** 下载并解压到任意**长期保留的文件夹**（例如 `D:\Tools\BootAnimation`，安装后请勿随意移动或删除该文件夹）。
2. **双击 `install.bat`**，等待提示 `Done.` 即可！
3. 以后从桌面或开始菜单打开 **Antigravity**，就会自动全屏播放 3D 钢铁侠开机动画，播完无缝进入主界面。

> **任务栏固定图标说明**：如果之前已把 Antigravity 固定在任务栏，请先右键旧图标「从任务栏取消固定」，再到开始菜单找到新的 Antigravity 右键「固定到任务栏」。

### 方法二：PowerShell 命令安装

在解压目录下打开 PowerShell 执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

### 方法三：手动修改快捷方式

右键桌面 `Antigravity` 快捷方式 → **属性** → 将 **目标(T)** 改为（将路径替换为你实际解压目录）：

```text
C:\Windows\System32\wscript.exe "你的目录\launcher\launch.vbs"
```

---

## 👀 预览与测试

- **直接浏览器预览**：双击 `index.html`，点击 `CLICK TO ENGAGE` 即可观看完整动画与音效（播完按 `R` 重播）。
- **测试全屏双屏启动器**（无需先关闭 Antigravity）：
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\launcher\launch.ps1 -Preview
  ```

---

## ⚙️ 个性化配置

打开 `launcher/launch.ps1` 顶部即可按需调整：

```powershell
$AntigravityExe = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe' # Antigravity 路径
$MaxSeconds     = 16      # 动画安全超时时间（秒）
$Mute           = $false  # 设为 $true 开启静音模式
$Monitor        = 'auto'  # 'auto'自动跟随 | 'primary'主屏 | 'secondary'副屏 | 'cursor'鼠标所在屏 | '0','1'...
```

---

## 🗑️ 一键卸载 / 还原

双击 **`uninstall.bat`**，或在 PowerShell 中运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall.ps1
```

脚本会自动将桌面和开始菜单的 Antigravity 快捷方式完整还原为原始状态。

---

## 🛠️ 二次开发（自定义标题 / 配色 / 时长）

本项目已内置编译好的 `dist/bootanim.js`，普通用户无需 Node.js。如果你想修改 3D 场景、标题文字或 HUD 内容：

1. 安装 Node.js（推荐 v18+），在项目根目录安装依赖：
   ```bash
   npm install
   ```
2. 按需修改源码：
   - `src/main.js`：`TEXT`（标题文字）、`T`（各阶段时间轴）、`CYAN / GOLD / RED`（主题配色）、`GLOW_GAIN`（辉光强度）
   - `src/hud.js`：HUD 诊断日志、仪表盘与文字
   - `src/audio.js`：Web Audio 合成音效
3. 重新打包：
   ```bash
   npm run build
   ```
4. 调试单帧画面：在浏览器打开 `index.html?t=5.9&mute` 可定格在任意秒数。

---

## 📁 目录结构

```text
├── index.html             # 动画入口页面（双击可预览）
├── dist/bootanim.js       # 离线打包脚本（已内置 Three.js）
├── src/
│   ├── main.js            # Three.js 3D 场景、方舟反应堆、粒子与后处理
│   ├── hud.js             # J.A.R.V.I.S. 2D 全息 HUD
│   └── audio.js           # Web Audio 程序化电影音效
├── launcher/
│   ├── launch.vbs         # 无黑框启动封装
│   └── launch.ps1         # 双屏同屏置顶 + 后台预加载启动器
├── assets/                # README 预览截图
├── install.bat / .ps1     # 一键安装脚本
├── uninstall.bat / .ps1   # 一键卸载还原脚本
├── package.json           # 构建脚本配置
└── LICENSE                # MIT 协议
```

## ❓ 常见问题

- **Antigravity 更新后不播动画了？**
  Antigravity 自动更新有时会覆盖开始菜单快捷方式，重新双击运行一次 `install.bat` 即可。
- **为什么打开时直接进了 Antigravity 没播动画？**
  当 Antigravity 已在后台运行时，启动器会自动跳过动画直接唤起窗口，避免打断工作；完全退出 Antigravity 后再次打开即可看到完整动画。
- **自定义了 Antigravity 安装目录怎么办？**
  修改 `launcher/launch.ps1` 与 `install.ps1` 中的 `$AntigravityExe` 路径即可。

---

## 📄 License

[MIT](LICENSE)

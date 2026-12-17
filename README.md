<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cover-dark.webp">
    <img src="docs/images/cover.webp" width="100%" alt="Relic Picker · 黑夜君临遗物配置工具">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/goblock2021/RelicPicker/releases"><img alt="下载数" src="https://img.shields.io/github/downloads/goblock2021/RelicPicker/total?logo=github&style=flat-square&color=1E9BFA"></a>
</p>

<p align="center">
  <a href="https://github.com/goblock2021/RelicPicker/releases/latest"><strong>下载 Windows 版</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/images/relic-picker.png">界面原图</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/goblock2021/RelicPicker/blob/v0.3.0/README.md">v0.3.0 指南</a>
</p>

## 快速上手

Windows x64 · 离线模组 · 游戏版本 `1.3.3.0`

1. **搭配词条**　选好商店和颜色，添加最多 3 个效果，再选中匹配的遗物。
2. **应用配置**　进入离线模组环境，点「应用」，核对预览后点「确认应用」。
3. **到店购买**　看到成功提示后，去所选商店购买对应颜色的遗物。

<details>
<summary>深夜遗物与批量购买</summary>

**深夜遗物**　每个强效都要搭配一个诅咒，弱效无需诅咒。

**遗物盒**　点「加入遗物盒」保存组合。可以用文件夹整理、搜索条目、双击载入，也可以多选后导出为 v4 兼容格式。

**批量购买**　勾选多件遗物，点「批量应用」后第一件立即生效。每买完一件，再点「去游戏购买 → 下一个」。

</details>

<details>
<summary>离线配置与版本适配</summary>

当前源码内置 `1.03.5` 版参数，适配 `nightreign.exe` 文件版本 `1.3.3.0`。游戏关闭时也能搭配词条、随机抽取、预览和管理遗物盒。

应用时，工具会校验两张参数表中涉及的行，并回读修改结果。修改只对当前游戏进程生效，重启游戏后会重新加载参数。

</details>

<details>
<summary>开发与构建</summary>

### 从源码运行

在仓库根目录打开 PowerShell，构建前端、安装 Python 依赖并启动桌面窗口。

```powershell
cd frontend
npm ci
npm run build
cd ..
python -m pip install -r requirements.txt
python main.py
```

### 热更新与调试

在仓库根目录打开两个终端，用第一个启动 Python API。

```powershell
python main.py --http
```

在第二个终端启动 Vite，随后在浏览器打开 `http://localhost:5173`。

```powershell
cd frontend
npm run dev
```

在仓库根目录启动桌面调试模式，启用 pywebview 开发者工具。

```powershell
python main.py --debug
```

### UI 回归测试

在仓库根目录运行测试，使用模拟后端和示例数据。

```powershell
cd frontend
npm run test:ui
```

### 打包

在仓库根目录运行打包脚本。

```powershell
.\build.bat
```

脚本先执行 `npm ci` 和 `npm run build`，再通过 PyInstaller 生成 `dist/RelicPicker.exe`。GitHub Actions 也会在打包前构建前端。

### 项目结构与内置数据

- [main.py](main.py) 启动 pywebview 桌面窗口或浏览器 HTTP 服务。[api.py](api.py) 连接前端与 Python。
- [frontend/](frontend/) 包含 Vue 3、TypeScript、Vite、Pinia 和 Naive UI 前端。运行 `npm run build` 会生成 `static/dist/`。
- [local_data.py](local_data.py) 按原始行序查询四张参数表。[loader.py](loader.py) 据此构建遗物、词条池和商店树。
- [models.py](models.py) 定义数据模型。[matcher.py](matcher.py) 通过回溯和 `compatId` 去重来匹配效果。
- [game_apply.py](game_apply.py) 处理单件和批量应用，并回读修改结果。
- [data/](data/) 保存版本化参数快照，安装、运行和打包均使用仓库内的数据。维护者可用 [tools/export_params.py](tools/export_params.py) 更新快照。

</details>

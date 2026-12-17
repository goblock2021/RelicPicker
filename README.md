<div align="center">
  <h1 align="center">
    Relic Picker
  </h1>
  黑夜君临遗物定向选择工具。通过 Smithbox gRPC 接口修改游戏参数，实现指定词条的遗物抽取。
</div>

<br/>

<div align="center">
  <a href="https://github.com/goblock2021/RelicPicker/releases"><img alt="下载数" src="https://img.shields.io/github/downloads/goblock2021/RelicPicker/total?logo=github&style=flat-square&color=1E9BFA"></a>
  <a href="https://github.com/goblock2021/RelicPicker/releases"><img alt="Release" src="https://img.shields.io/github/v/release/goblock2021/RelicPicker?style=flat-square&color=1E9BFA"></a>
</div>



## 使用方法

1. 打开 [Smithbox](https://github.com/vawser/Smithbox/releases/latest)（需要 2.2.4 或更新版本）
2. 创建项目，启用 Param Editor
3. 启动游戏
4. 运行 Relic Picker v5
5. 选择商店来源和颜色
6. 添加想要的效果（最多 3 个）
7. 点击「应用」——自动修改 ItemTable 和 AttachEffectTable 权重参数
8. 去游戏里找对应颜色的遗物，抽取即可获得指定词条

### 深夜遗物

切换到深夜商店后，效果分为两组：

- **强效（需诅咒）**：效果更强，但必须附带一个诅咒
- **弱效（无诅咒）**：效果较弱，无需诅咒

### 遗物盒

配置好的组合可以存入遗物盒，支持：

- 双击加载到主界面
- 分组管理（按商店自动分类）
- 搜索过滤
- 多选批量操作
- 导出为 v4 兼容格式

## 从源码运行

先构建 Vue 前端：

```bash
cd frontend
npm ci
npm run build
cd ..
```

再安装 Python 依赖并启动：

```bash
pip install -r requirements.txt
python main.py
```

前端开发模式（Vite 热更新）：

```bash
# 终端 1：提供 Python API 和浏览器后端
python main.py --http

# 终端 2：打开 http://localhost:5173
cd frontend
npm run dev
```

UI 契约回归测试使用模拟后端，不会修改真实遗物盒或游戏数据：

```bash
cd frontend
npm run test:ui
```

调试模式（开启 pywebview 开发者工具）：

```bash
python main.py --debug
```

## 打包

```bash
build.bat
```

构建脚本会先执行 `npm ci` 和 `npm run build`，再调用 PyInstaller。GitHub Actions 同样会构建前端。

输出：`dist/RelicPicker.exe`

## 技术架构

```
main.py          → pywebview 桌面窗口 / 浏览器 HTTP 服务
frontend/        → Vue 3 + TypeScript + Vite + Pinia + Naive UI
static/dist/     → 前端构建产物（由 npm run build 生成，不手工编辑）
api.py           → JS ↔ Python 桥接层
loader.py        → 从 Smithbox 加载遗物/效果数据
matcher.py       → 效果匹配算法（回溯 + compatId 去重）
models.py        → 数据模型
client.py        → gRPC 客户端
proto/           → protobuf 生成文件
```

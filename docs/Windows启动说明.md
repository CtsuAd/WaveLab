# 从 Windows 启动 WaveLab

## 日常使用

1. 如果收到的是压缩包，请先解压整个 WaveLab 文件夹到可写目录。请勿单独拖出启动脚本。
2. 在项目根目录双击 **Start_WaveLab.cmd**。本机工作目录已配置独立环境。新副本首次运行需安装 64 位 Python，推荐 3.12，并联网下载锁定依赖。脚本会在项目内创建 .venv，无须管理员权限或全局安装 npm 包。
3. 默认浏览器会打开本机页面。启动窗口中显示的地址为准，通常是 http://127.0.0.1:8765 。若端口占用，将自动使用空闲端口。网页右上角可以切换中文。
4. 关闭时，在启动窗口按 **Ctrl+C**。如果出现批处理终止提示，按 Y 再回车。仅关闭网页不会停止后端。

## 建议的第一次操作

在信号实验室点“对比”，降低符号信噪比并运行，查看 BER 和 EVM。按住 Ctrl 用滚轮缩放图表，拖动平移，双击还原。波形可在 TX 与 RX 间切换。每个图右上角可下载 PNG。CSV 包含本次指标与绘图预览，实验中心提供正式实验逐次数据。切换工作区后单次对比会重置，重要结果请先导出。

## 不打开浏览器的检查

在项目目录右键选择“在终端中打开”，执行下面的 PowerShell 命令。

```powershell
.\Start_WaveLab.cmd --check
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m experiments.check
```

## 执行科研实验

```powershell
.\.venv\Scripts\python.exe -m experiments.run --mode quick
.\.venv\Scripts\python.exe -m experiments.run --mode full
```

快速模式独立写入 results/quick。完整模式覆盖 results/data、results/summaries、results/figures 和 results/manifest.json 中的同名文件。修改参数前先保留一份原结果。重新生成图表可执行 ` .\.venv\Scripts\python.exe -m experiments.plot `。

## 出现问题时

- 脚本提示找不到 Python 时，确认 Python 3.12 或 3.14 的命令行启动器可用。在 PowerShell 中执行 `py -3.12 --version` 或 `py -3 --version`。
- 依赖下载失败时，恢复网络后重新双击。安装完成后核心功能和文档均可离线使用。不同计算机之间只复制项目文件，虚拟环境应当在目标机器重新创建。
- 若浏览器未自动打开，请复制启动窗口打印的本机地址。若页面提示连接中断，请确认启动窗口仍在运行，并使用最新端口。
- 项目只绑定回环地址。运行实验脚本不依赖网页。若手动修改前端源文件，请按 README 的步骤重新构建。

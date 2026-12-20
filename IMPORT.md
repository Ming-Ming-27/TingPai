# 听拍 · 八曲困难版提取工具

[希玫HilbertRose 的参考合集](https://www.bilibili.com/video/BV1rrCezsEw1/) 共有 8 个分 P。曲目来自本合集的[公开目录](data/reference.json)，每集单独按 CID 核对。这是本地开发版。P1 沿用原版，P2–P8 只列出来源，需导入音频或曲库后才能试练。其他难度未收录。

## 从 Windows 开始

从 GitHub 下载本分支 ZIP，解压到单独的文件夹。只需分析谱面时，选音频可以节省带宽。下载和分析请使用你有权使用的素材。

1. 从 [yt-dlp 官方发行页](https://github.com/yt-dlp/yt-dlp/releases/latest) 获取 Windows x64 版 `yt-dlp.exe`，放在 `TingPai.cmd` 同一目录。也可以使用已加入 PATH 的版本。
2. 双击 `TingPai.cmd`。按 1 下载 M4A，按 2 下载带声音的 MP4（需预先安装 [FFmpeg](https://ffmpeg.org/download.html) 并加入 PATH），按 3 可跳过下载直接打开曲库。脚本只访问目录中的公开分集，不读取登录信息。遇到访问错误时停止，已完成文件保留在 `recordings`。
3. 打开 `studio.html`，点「批量导入原声」，一次选中 P1 至 P8。一次仅分析一个文件，未完成的分集可之后补齐。小于 256 MB 且浏览器能解码的音视频都可尝试，推荐 M4A。文件以 P 编号开头时按编号归类。
4. 选曲后检查候选速度、分句数与落点，打开对应的原视频，点「开始」重新共享回放标签页的音频，原速播放试练。用「导出曲库」保存 `TingPai-drafts.json`，仅包含候选节奏结构、分集身份、速度和量化定位特征。导出文件可在其他设备重新导入。

### 网页可以正常播放时

用桌面 Chrome 或 Edge 打开本地曲库。选中一首，打开原回放并停在开头，关闭连播。点「听取本集」选中对应的回放标签页并勾选共享音频，立即原速播放，播完点「结束并提取」。只采集用户选择的标签页音轨，不分析画面。提取时在内存暂存一集原声，跟练仍使用滚动缓冲。页面不上传媒体。浏览器可能限制本地文件的共享或存储权限，建议导出草稿留存。

## 分集清单

| 分集 | 困难曲目 | 时长 | 当前状态 |
| --- | --- | ---: | --- |
| [P1](https://www.bilibili.com/video/BV1rrCezsEw1/?p=1) | 星空漫游指北 | 1:21 | v13 参考 |
| [P2](https://www.bilibili.com/video/BV1rrCezsEw1/?p=2) | 没有作业的暑假 | 1:43 | 待实录核对 |
| [P3](https://www.bilibili.com/video/BV1rrCezsEw1/?p=3) | 放风进行中 | 1:46 | 待实录核对 |
| [P4](https://www.bilibili.com/video/BV1rrCezsEw1/?p=4) | 我们为什么不跳个舞？ | 1:44 | 待实录核对 |
| [P5](https://www.bilibili.com/video/BV1rrCezsEw1/?p=5) | 灵光一现总在下午 | 2:00 | 待实录核对 |
| [P6](https://www.bilibili.com/video/BV1rrCezsEw1/?p=6) | 飞行、公路与探险的艺术 | 1:54 | 待实录核对 |
| [P7](https://www.bilibili.com/video/BV1rrCezsEw1/?p=7) | 走一起去派对 | 1:59 | 待实录核对 |
| [P8](https://www.bilibili.com/video/BV1rrCezsEw1/?p=8) | 你看窗外阳光正好 | 1:59 | 待实录核对 |

## 命令行

已安装 Python 3 和 yt-dlp 后，可从项目根目录按以下方式运行。下载 MP4 或执行命令行音频分析时需要 FFmpeg。命令行分析需要 Node.js 20 以上版本。只要使用浏览器导入，就不需要 Node.js。

```sh
python scripts/fetch.py --dry-run
python scripts/fetch.py --pages 2
python scripts/fetch.py --video
node scripts/scan.mjs recordings
```

去掉 `--pages` 即可逐集处理 8 首。分析结果以不覆盖方式写在录制目录中。原声不进入版本控制。下载遇到 HTTP 412 或 403 表示请求未获接受，不能把获取了目录当作已取得音频。

## 验证边界

提取器在 60–210 的整数 BPM 范围内寻找候选速度，以 16 分音符为时间格，假设四拍示范加四拍应答，并复用 P1 的 A/W/D 音色模板。先使用示范音候选估计拍点和起始位置，再按每句提取伴奏特征。方向留到跟练时判断。P1 单独使用原有的间隙定位，其他曲目不套用它的间隙特征。

相同的提示音出现在应答段、首句漏检、速度变化、不同的键集合或不同的句长都可能使估计失败。提取程序会把通过格式检查的结果标为本地草稿。导入新草稿会替换同一集之前的本地草稿。P1 跟练始终使用已内置的版本。导入顺序和大致时长只能排除一部分错配，请在原视频上核对同长度的分集。

回归测试用 `node tests/check-v13.mjs` 和 `node tests/check-studio.mjs`。合成音与合成拍点只测试程序行为，无法代替 P2–P8 的真实评测。新曲进入正式曲库前，应逐句对照原视频的可视化标注，记录抢拍、漏拍、错向和静音后的重新定位，也应当用另一局同曲同难度检查方向识别。

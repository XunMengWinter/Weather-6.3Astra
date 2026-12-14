# 云境 · 沉浸式天气

云境是一款在浏览器里运行的中文天气演示应用。拖动时间滑块，看山间的日光变成晚霞，再看星空映入湖面。你也可以切换到雷雨或暴雪，打开环境音，听风声和雨声随天气变化。

**在线体验**：[yunjing-weather.aicoding101.app](https://yunjing-weather.aicoding101.app/)

![云境日落场景，橙色晚霞照亮雪山与湖面，下方显示大理市的逐小时模拟预报](docs/sunset.jpg)

**所有气象数据均为模拟数据。** 四座城市共用一片虚构的山湖景观，日月轨迹仅用于视觉演示。应用在本地生成场景和声音，无需天气 API、密钥、外部图片或音频文件。

## 快速开始

准备 Node.js 22.18+ 和 npm，建议使用支持 WebGL 2 且开启硬件加速的浏览器。在项目根目录运行以下命令。

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5186
```

打开 [本地预览](http://127.0.0.1:5186/)。如果端口已被占用，请使用 Vite 在终端打印的地址。

## 试一试

- **看日落**　点击顶部的「日落」，再点击日期时间，把滑块从 18:35 拖到 20:00。晴天、日落和星空随时刻切换。模拟时钟从 2026 年 12 月 12 日开始，每分钟推进一次。
- **切换天气**　顶部提供晴天、多云、雷雨、暴雪、大雾、日落和星空七种场景。切换时会载入预设时刻，过渡约需 1.65 秒。多云、雷雨、暴雪和大雾在调节时间时会保留。
- **查看预报**　点击城市名切换大理、丽江、昆明和香格里拉。底部可查看 24 小时预报、含今天的七日预报，以及湿度、降水概率、风速、能见度、紫外线指数和气压。窄屏下可横向滑动或点击箭头翻页。
- **听环境音**　右上角可开启默认关闭的环境音，或进入全屏。不支持全屏的浏览器会隐藏主要界面，保留退出按钮。

> 雷雨场景有间歇性闪光。对闪光敏感时，请先在系统中开启「减少动态效果」，应用会关闭闪电并减弱动画。

## 构建与部署

```sh
npm run build
npm run preview
npm run deploy
```

按终端提示打开预览地址。项目通过 `@cloudflare/vite-plugin` 和 [cloudflare.config.ts](cloudflare.config.ts) 构建并部署到 Cloudflare Workers，静态构建产物输出到 `.cloudflare/output/v1/workers/default/assets/`。执行 `npm run deploy` 前请先通过 `cf auth login` 登录 Cloudflare 账号。

## 场景如何生成

React 管理交互和预报，WebGL 2 绘制山湖与天空，Canvas 2D 叠加降水，Web Audio API 合成环境音。

| 模块 | 职责 |
| --- | --- |
| [main.jsx](src/main.jsx)、[Forecast.jsx](src/Forecast.jsx) | 管理场景、时间、城市选择和预报面板 |
| [weather.js](src/weather.js) | 定义天气预设、城市温差和预报生成逻辑 |
| [engine.js](src/scene/engine.js) | 管理 WebGL 资源、分辨率、渲染循环和天气过渡 |
| [terrain.js](src/scene/terrain.js) | 生成山脉、针叶林和积雪的纹理数据 |
| [clouds.glsl](src/scene/clouds.glsl) | 对三维密度场做光线步进，在离屏缓冲区绘制云层 |
| [landscape.glsl](src/scene/landscape.glsl) | 合成天空、山体、雾和湖面反射，让闪电照亮整个场景 |
| [precipitation.js](src/scene/precipitation.js)、[audio.js](src/audio.js) | 模拟雨雪、生成闪电分支，合成风雨与雷声 |

## 参与贡献

提交问题时请附上浏览器版本、设备、天气场景、模拟时间和复现步骤。提交代码前请运行 `npm run build`，并在浏览器里验证改动。涉及画面变化时，建议附上同一时刻的对比截图。更多开发和检查说明见 [AGENTS.md](AGENTS.md)。

## 许可证

本项目采用 [Apache License 2.0](LICENSE)。[第三方许可声明](public/THIRD_PARTY_NOTICES.txt) 随构建产物一起分发。

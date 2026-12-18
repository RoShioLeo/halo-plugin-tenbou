# 点棒 · Tenbou

适用于 Halo 的三人、四人日麻算分与记分工具。[打开点棒](https://www.lemonslice.cloud/tools/tenbou/)

## 安装与构建

使用 Java 21 和 Node.js 24，运行 `./gradlew build`，Windows 使用 `gradlew.bat build`。在 Halo 2.26 及以上版本的插件管理中安装 `build/libs/` 下的 JAR 并启用，添加指向 `/tools/tenbou/` 的菜单项。插件只提供工具页，不会改动站点菜单。

柠光主题的工具菜单使用[透明底单色图标](docs/menu-icon.svg)。网页和标签页使用[彩色图标](web/tenbou.svg)。

运行 `node build.mjs` 可生成离线版 `Tenbou.html`。网页版和本地文件的浏览器存档互相独立。

## 使用

- 手牌算分支持点选、牌码和照片校对。示例牌码为 `234406m345p2278s6s`，末张为和牌。
- 「拍照识别」支持直接拍照或选图。本地识别只在浏览器中比对一排等宽的正面牌。选择「模拟 AI 校对」可用内置样图体验确认、换牌和导入，不需要密钥。
- 快速算分可直接选番数，也可选役种自动加番。
- 新对局可选三人或四人、东风战或半庄战，支持调整起始点数和玩家名称。玩家位置固定，轮庄时座风随之变化。
- 三麻默认每家 35,000 点，采用自摸损，每本场共加 200 点，流局听牌罚符共 2,000 点。万子只用一万和九万，不能吃牌。手牌里的北风与拔出的北风分开录入。四麻默认每家 25,000 点。
- 在牌桌登记立直，点和牌玩家进入算分。荣和在结算时点选放铳方。记录保存在当前浏览器，点开记录可查看分差，终局后也能撤销上一步。
- 特殊结算支持荒牌流局、途中流局、流局满贯和一炮多响。听牌、流局满贯由玩家指定。双响或三响时，各家可分别选择手牌算分或直接填符番。手牌须和同一张牌，本场和供托按座次结算一次。

对局进程参考[雀魂段位战规则](https://mahjongsoul.com/news/46/)。自定义起始点数时，延长战门槛仍为四人 30,000 点、三人 40,000 点。终局按点数排名，同分按起始座次排序。未计顺位马，暂不支持指定包牌责任方、线上存档和自定义房规。

见[完整半庄验收](tests/REPORT.md)，含逐局点数和重跑测试的命令。

## 独立开发服务的 AI 识别

Halo 插件使用浏览器本地识别。模拟 AI 样图仅供试用，不连接真实模型。以下配置仅用于可选的本地开发服务。

在本机安装 `python -m pip install -r requirements.txt`。服务端独立读取环境变量 `TENBOU_BASE_URL`（兼容 Chat Completions 的 API 基址）、`TENBOU_MODEL`（支持图片和 JSON 的模型）、`TENBOU_API_KEY`（服务密钥）。不需要更改前端文件或重打包。远程端点须为 HTTPS，本机回环地址可以使用 HTTP。

运行 `python serve.py`，在同一台电脑打开 [本机原型](http://127.0.0.1:8726/)。只有点击「AI 识别」后才发送选区。默认选区是整图，建议先框出自己的手牌。浏览器和本机服务会重编码图片，本机服务不保存照片。第三方模型的数据处理取决于所选服务。

AI 返回手牌、吃碰杠、和牌位置和待确认项。点问号牌核对，选「确认」或点其他牌替换。模型不参与算分。独立打开 HTML 时只支持本地识别和模拟校对。

运行 `python -B -m unittest -v test_vision`，只使用本机模拟响应。真实模型的实拍识别准确率尚未实测。

## 依赖与来源

- [@kobalab/majiang-core 1.4.1](https://github.com/kobalab/majiang-core) 的手牌与计分模块，MIT。浏览器版增加返回最优拆牌结果，用于符数明细。见 [许可](web/vendor/MAJIANG-LICENSE.txt)。
- [FluffyStuff 日麻牌面](https://github.com/FluffyStuff/riichi-mahjong-tiles/tree/26e127ba2117f45cdce5ea0225748cc0cfad3169)，使用 Regular 版，CC0。见 [许可](web/vendor/TILES-LICENSE.txt)。
- 页面沿用 LemonSlice 工具页设计变量和外观切换。


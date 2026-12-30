# 奋斗 · DELTA OPS（三角洲行动 · 战术联机 FPS）

> 仓库地址：https://github.com/FQM-0/culiu-Franklin-delta-ops

## 项目简介

一款基于 Three.js 的浏览器 3D 战术射击游戏，支持「联机房间 + NPC 练习」两种模式。玩家创建或加入房间，选择干员、改装枪械后进入 `harbor / canyon / district` 三张地图之一，进行团队竞技；也支持单人打 NPC 练习。服务端负责房间状态、玩家同步与击倒结算。

## 主要功能

- **联机房间**：创建房间拿到房号，他人凭房号加入；服务端维护玩家位置、血量、击倒数与存活状态
- **团队竞技规则**：先取得 30 次击倒的队伍获胜，阵亡 3 秒后复活，回合结束后自动重置（6 秒倒计时）
- **三张地图**：`harbor`（港口）、`canyon`（峡谷）、`district`（城区）
- **枪械改装**：`weapons.js`（132 KB）定义武器参数、改装配件与弹药表现
- **角色与动作**：`character.js` 提供骷髅特战兵等角色模型与动作
- **NPC 练习**：不进房间也能与 AI 对战
- **房间存档**：房间状态写入 `DATA_DIR/rooms.json`，玩家超时 15 秒自动移出，空房间回收

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Python 3.13 + Flask 3.1（房间 API + 静态托管） |
| 渲染 | Three.js（ES Module，`static/js/vendor/three.module.js`） |
| 前端 | 原生 ES Module：`game.js` 68 KB、`character.js` 45 KB、`lobby.js` 26 KB、`maps.js` 18 KB |
| 存储 | 房间状态写入 `DATA_DIR/rooms.json`（临时状态，重启后按需清理） |
| 线上运行 | gunicorn（`gunicorn app:app`） |

## 项目架构

```
奋斗/
├── app.py                  Flask 入口：房间 API、/healthz、rooms.json 原子写
├── requirements.txt        flask / werkzeug / gunicorn（版本已锁定）
├── check.py                deploy-kit-v1 部署自检（12 项）
├── templates/
│   └── index.html          单页骨架：标题页、干员/改装、联机大厅、HUD
├── static/
│   ├── css/style.css
│   └── js/
│       ├── main.js         入口装配
│       ├── game.js         主循环、射击与命中判定
│       ├── weapons.js      武器参数与改装
│       ├── character.js    角色模型与动作
│       ├── maps.js         三张地图几何
│       ├── lobby.js        大厅与房间交互
│       └── vendor/three.module.js
└── data/                   运行时目录（rooms.json 写入此处，已被 .gitignore 忽略）
```

### 房间接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/healthz` | 部署探活，返回纯文本 `ok` |
| GET/POST | `/api/rooms` | 房间列表 / 创建房间 |
| POST | `/api/rooms/<rid>/join` | 加入房间 |
| POST | `/api/rooms/<rid>/sync` | 上报位置与状态、拉取快照 |
| POST | `/api/rooms/<rid>/leave` | 离开房间 |

## 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `DATA_DIR` | 项目根目录下的 `data/` | 运行时数据目录，房间存档 `rooms.json` 写在这里 |

## 本地运行 / 部署

```bash
pip install -r requirements.txt

# 本地调试
flask --app app run --port 5050 --host 0.0.0.0

# 线上
gunicorn app:app
```

> 房间状态保存在进程内存与 `rooms.json` 中，线上请保持**单 worker**，多 worker 会让玩家落进不同的房间表。

## 自检

```bash
python check.py
```

预期输出「全部 12 项通过，可以提交到 GitHub 了」。

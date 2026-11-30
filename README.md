# 创作者内容管理系统（Creator CMS）

面向个体达人、直播公会和 MCN 机构的自托管短视频投稿管理系统。团队可以按达人或内容线建立项目，成员提交已发布的作品链接，并在手机或电脑上跟踪审核结果。系统核对作品作者、发布时间和点赞数，按项目规则发放积分，生成个人流水和项目榜单。

![成员工作台展示一条已通过的投稿、一条被驳回的投稿，以及对应的积分流水和项目榜单](docs/member-workspace.png)

## 应用案例 · 快手主播妙妙的切片团队

据团队介绍，妙妙在快手拥有约 **600 万粉丝**，旗下约 **200 人**的切片团队已使用这套系统管理直播高光投稿和积分奖励。成员剪好并发布短视频后，从首页提交作品链接，在「我的切片」里跟踪审核和入账情况。

下面是妙妙剪辑团原版系统的手机端验收截图。「本周任务」是团队为自己的运营节奏定制的功能。图中的示例任务要求一周内通过 5 条切片、累计获得 1,200 个赞，完成后奖励 300 积分。

| 成员首页 | 我的切片 | 本周任务 |
| --- | --- | --- |
| ![妙妙剪辑团成员首页，显示提交切片入口和每周任务](docs/cases/miaomiao/home.jpg) | ![我的切片页面，按到账和审核状态整理投稿](docs/cases/miaomiao/videos.jpg) | ![本周任务页面，显示通过切片数、累计获赞数和积分奖励](docs/cases/miaomiao/weekly-task.jpg) |

## 哪种团队可以用

| 使用者 | 如何组织 | 如何开始 |
| --- | --- | --- |
| 个体达人、个人工作室 | 一个达人对应一个项目，给参与剪辑的成员开通账号 | 默认配置即可启动，改成自己的名称和配色 |
| 直播公会 | 一个站点下给各主播或直播组分别建项目，共用一套投稿规则，各组单独排名 | 使用 [公会配置示例](config/examples/guild.json) |
| MCN 机构 | 按签约达人、内容线或合作项目分组，按项目覆盖计分规则 | 使用 [MCN 配置示例](config/examples/mcn.json) |

**一个部署对应一个组织，一个成员属于一个项目、绑定一个视频平台账号。** 组织内共用成员账号库，作品 ID 在整个站点去重。需要独立管理权限、独立数据库的客户可分别部署实例。当前成员开通由部署负责人通过命令行完成。

## 一条投稿如何变成积分

1. 成员登录，粘贴快手或抖音作品长链接。提交时保存所属项目的规则快照。
2. 后台 Worker 从可信数据源读取作品事实，比较稳定的作者 ID，检查投稿期限和点赞门槛。
3. 通过时，数据库同时保存审核结果、成员余额、流水和审计记录。驳回时，成员看到具体原因，可以重新提交。
4. 成员页面自动刷新正在审核的作品。余额大于零的成员进入本项目积分榜，最多展示十位。

## 从零启动本地演示

需要 **Node.js 22.12 或以上、npm、Docker 和 Docker Compose v2**。以下命令在仓库根目录执行。演示使用内置虚构作品，无需平台账号、API 密钥或真实数据。

```sh
npm run setup
docker compose up -d --build
docker compose exec app npm run demo:member
```

第一条命令生成带随机数据库密码的本地 `.env`。Compose 会等待数据库就绪、执行迁移，再启动 Web 和 Worker。最后一条命令创建账号 `demo-editor`，并在当前终端显示一次随机初始密码。保管这个密码；重复执行不会重置已有成员。

打开 [本地创作者内容管理系统](http://localhost:3000)，用上述账号和密码登录。保留默认配置时，可以做下面的验收。

| 在投稿框提交 | 预期结果 |
| --- | --- |
| `https://video.example/clip/first-cut` | 虚构作品有 135 个赞，审核通过，入账 13 分；余额、流水、榜单同步可见 |
| 再次提交同一链接 | 页面提示该作品已经提交，余额仍为 13 分 |
| `https://video.example/clip/quiet-cut` | 虚构作品只有 1 个赞，审核驳回；可再次提交，余额保持 13 分 |
| 任意普通网页链接 | 页面提示需要包含作品 ID 的完整链接 |

`video.example` 是演示标识，在投稿框粘贴即可。停止服务使用 `docker compose stop`，下次使用 `docker compose start`。成员和积分保存在 PostgreSQL 命名卷中。

## 换成自己的达人、公会或机构

编辑 [config/community.json](config/community.json)。前台和 Worker 读取同一份配置。站点名、项目名、积分称谓、主色和实际结算规则都在这里。也可以先将上表中的示例复制到此路径，再替换示例名称。

| 字段 | 用途 |
| --- | --- |
| `name`、`workspace` | 站点品牌和工作台标题，显示在登录页与成员首页 |
| `accent`、`pointsLabel` | 六位十六进制主色，以及成员看到的积分名称 |
| `projects[].key`、`projects[].name` | 项目的稳定标识与展示名称。标识以小写字母开头，可含小写字母、数字、连字符 |
| `rule` | 全站默认积分规则 |
| `projects[].rule` | 某个项目的完整规则，可省略。填写时需提供下表全部六个字段 |

例如，公会可创建「音乐直播组」和「聊天直播组」，两组沿用同一套规则。MCN 可让「生活方式项目」采用全站规则，给「美食内容项目」单独设置 21 天投稿窗口和 800 分上限。开通成员时用 `MEMBER_PROJECT` 指定归属。保留已有成员使用的项目 key；改展示名只需修改 `name`。

| 规则字段 | 默认值 | 含义 |
| --- | ---: | --- |
| `minimumLikes` | 20 | 达到此点赞量可参与结算 |
| `fixedTierMaxLikes` | 100 | 固定奖励档的点赞上限，含边界 |
| `fixedTierPoints` | 10 | 固定档奖励 |
| `likesDivisor` | 10 | 超出固定档后，点赞数除以此值并向下取整 |
| `maximumPoints` | 300 | 每条作品奖励上限 |
| `submissionWindowDays` | 14 | 从作品发布时间到首次提交时间的最长天数，含边界 |

默认规则下，19 赞会驳回，20～100 赞得 10 分，135 赞得 13 分，5000 赞得 300 分。所有规则字段为正整数。规则应确保超过固定档后的奖励至少为 1 分。修改后执行 `docker compose up -d --build` 让 Web 和 Worker 一起生效。已经提交的作品沿用提交时的快照。

## 接入真实作品

演示阶段 `VIDEO_SOURCE=demo`。实际使用时，由部署方提供一个有权读取作品数据的 **HTTPS 查询接口**，然后在本地 `.env` 配置以下三项，并执行 `docker compose up -d`。平台开放接口的账号授权、额度和凭据由数据源维护者管理。

```dotenv
VIDEO_SOURCE=http
VIDEO_PROVIDER_URL=https://provider.example/works
VIDEO_PROVIDER_TOKEN=
```

Worker 只请求配置的服务地址，附带 `platform` 和 `photoId` 查询参数。如果设置了令牌，会附上 `Authorization: Bearer <token>`。以下是快手适配器的请求与返回示例，其中账号和作品均为虚构值。

```http
GET /works?platform=kuaishou&photoId=sample42
```

```json
{
  "platform": "kuaishou",
  "photoId": "sample42",
  "authorId": "example_editor",
  "likes": 135,
  "publishedAt": "2026-11-29T08:00:00Z"
}
```

- 支持快手 `https://www.kuaishou.com/short-video/<作品ID>` 和抖音 `https://www.douyin.com/video/<数字ID>`，也支持含这种长链接的分享文案。短链请先展开为作品长链接。
- 返回 `200` 时，平台和作品 ID 必须与查询一致。作者 ID 应采用与成员绑定时相同的稳定字段。快手作者 ID 忽略大小写，抖音作者 ID 精确匹配。
- `publishedAt` 使用带时区的 ISO 时间，示例日期请换成所查作品的实际发布时间。`likes` 为非负整数。审核使用投稿时刻计算作品年龄。
- `404` 表示确认没有这条作品，将形成驳回记录。限流、超时、其他非成功状态、返回数据无效或标识不匹配会保留「审核中」并退避重试，间隔最多一小时。提供方短暂中断时应返回 `429` 或 `5xx`。

### 给真实成员开通账号

负责人先核实成员拥有对应的平台账号，再执行命令。以下示例适用于使用 MCN 配置时的 `food` 项目；默认配置请用 `studio`。命令可在 PowerShell 或 Bash 中整行执行。

```sh
docker compose exec -e MEMBER_LOGIN=editor-01 -e MEMBER_NAME=示例剪辑师 -e MEMBER_PLATFORM=kuaishou -e MEMBER_AUTHOR_ID=example_editor -e MEMBER_PROJECT=food app npm run member:add
```

账号标识由 2～64 个英文字母、数字、下划线或连字符组成，登录时忽略大小写。`MEMBER_PLATFORM` 可填 `kuaishou` 或 `douyin`。`MEMBER_AUTHOR_ID` 填数据源返回的稳定作者 ID。`MEMBER_PROJECT` 省略时使用配置的第一个项目。成员没有自行修改平台 ID 的入口。初始密码随机生成，通过私密渠道交给成员。

## 核心实现

| 模块 | 实现与入口 |
| --- | --- |
| 成员站点 | Next.js App Router 提供登录、投稿、余额、最近审核、个人流水与项目榜单。[页面入口](app/page.tsx) |
| 登录与会话 | Argon2id 验证密码；数据库只保存随机会话令牌的摘要；Cookie 为 HttpOnly、SameSite=Lax，有效期七天；HTTPS 站点使用 Secure。[会话](lib/session.ts) |
| 作品识别与数据源 | 解析作品 ID，由服务端适配器获取作者、点赞和发布时间。[链接解析](lib/video.ts) · [数据源](lib/source.ts) |
| 异步审核 | PostgreSQL 持久保存待审记录，Worker 将到期任务补入 BullMQ。Redis 重启后可以从数据库继续处理。[Worker](worker.ts) |
| 规则与审计 | 每次投稿记录公式版本与规则快照。同一成员重试同一请求返回原记录；数据库部分唯一索引阻止重复有效作品。[计分](lib/rules.ts) · [提交与结算](lib/submissions.ts) |
| 积分一致性 | 状态条件更新、余额原子递增、流水和审计共用一个 PostgreSQL 事务。每条作品至多关联一条积分流水。[数据模型](prisma/schema.prisma) |
| 项目隔离 | 服务端根据已登录成员的项目查询积分榜；投稿记录、流水按登录成员查询。[项目榜单](lib/rankings.ts) |

这是聚焦「投稿 → 审核 → 计分」的框架。当前覆盖积分发放和排行，礼品商城、积分消费、人工申诉后台和机构跨项目报表属于可扩展业务。接入其他平台时从链接解析、作者标识和数据源协议三处扩展，继续复用同一套结算事务。

## 本地开发和测试

需要通过 Docker 启动 PostgreSQL 和 Redis。在主机上开发时，将 Web、Worker 放在两个终端运行。同一时间只启动一套 Web 和 Worker。

```sh
npm ci
npm run setup
docker compose up -d --wait postgres redis
npm run db:generate
npm run db:deploy
npm run demo:member
npm run dev
```

在第二个终端运行 `npm run worker`。若之前已创建演示成员，请复用该账号。默认主机端口为 Web `3000`、PostgreSQL `15432`、Redis `16379`，Compose 只向本机回环地址映射端口。

```sh
npm run lint
npm test
npm run build
npm audit --omit=dev
docker compose config --quiet
docker compose build app worker
```

数据库集成测试需连接已迁移的**独立测试库**。在上述本地演示环境中，PowerShell 使用以下命令；Bash 可运行 `RUN_DB_TESTS=1 npm test`。

```powershell
$env:RUN_DB_TESTS = "1"
npm test
Remove-Item Env:RUN_DB_TESTS
```

## 部署和常见问题

| 现象或操作 | 检查方法 |
| --- | --- |
| 首次启动失败 | 运行 `docker compose ps -a` 和 `docker compose logs migrate`；确认已生成 .env，且本地端口可用 |
| 投稿持续显示「审核中」 | 查看 `docker compose logs --tail=100 worker`。检查 Redis、数据源令牌、接口状态和返回的作品 ID |
| 登录后榜单为空 | 确认该成员所属项目已有作品成功入账；其他项目的积分单独排名 |
| 分数与刚改的配置不同 | 检查成员所属项目、项目覆盖规则，以及投稿时保存的 `Video.snapshot` |
| 公网部署 | 将 HTTPS 反向代理指向 Web，把 `APP_ORIGIN` 设为实际 HTTPS 地址，使用独立数据库凭据和数据卷；保管数据源令牌并备份 PostgreSQL |
| 更新版本 | 先备份数据，在测试环境验证迁移；使用同一版本的 Web 和 Worker。Compose 的 migrate 服务在应用启动前执行新增迁移 |

部署时请配置自己的团队名称、视觉标识和经授权的数据源。

## 许可证

项目代码采用 [MIT 许可证](LICENSE)。妙妙剪辑团的案例截图用于介绍团队的实际应用，图中的品牌标识和人物形象仅作案例展示。

# LabDesk · 高校实验室设备预约与运维管理系统

LabDesk 是一个前后端分离的实验室设备协同平台，面向普通用户、设备管理员和系统管理员，提供设备台账、半小时时段预约、审批、领用归还、故障报修、维修处置、运行统计与操作审计。项目为云南大学软件学院 2026 年秋季学期《专业实训（中级）》个人期末大作业。

系统只使用 Java、JavaScript 与 SQL 三类应用语言：后端为 Spring Boot + Spring Data JPA + Spring Security，前端为 React JavaScript，数据库为 MySQL。未使用 TypeScript、Python、PHP、Go 等语言编写业务代码。

源码仓库：<https://github.com/humliu/labdesk>

## 功能概览

| 模块 | 核心能力 |
| --- | --- |
| 认证与授权 | 用户名密码登录、BCrypt 密码摘要、HS256 JWT、三角色方法级授权、401/403 统一响应 |
| 设备资源 | 分类与设备台账、可预约/维修中/已停用状态、日期与半小时可用时段查询 |
| 预约业务 | 提交、批准、驳回、取消、领用、归还、失约；设备级事务锁防止重叠时段重复预约 |
| 故障维修 | 报修工单、优先级、开始维修、处理结果；工单与设备可预约状态强一致联动 |
| 运行看板 | 资源摘要、近 7 日预约趋势、近 30 日热门设备、分类分布与异常提示 |
| 用户权限 | 系统管理员创建/编辑账号、分配多角色、启停账号、重置密码、防止管理员自锁 |
| 操作审计 | 登录、账号、设备、预约、工单关键动作留痕；操作人、对象、详情与时间分页追溯 |

## 技术栈

- 后端：Spring Boot 4.2.1、Java 21 编译目标（本机以 JDK 25 运行）、Spring MVC、Spring Security 7、OAuth2 Resource Server、Spring Data JPA、Hibernate ORM 7.4.18、Bean Validation
- 数据库：MySQL 8.0.45、InnoDB、utf8mb4、MySQL Connector/J
- 前端：React 19.3.1、JavaScript、React Router 7.18.8、Vite 8.4.6、lucide-react
- 测试：JUnit / Spring Boot Test、Vitest、Testing Library、Playwright Core + Microsoft Edge

## 项目结构

```text
labdesk/
├── backend/                     Spring Boot 后端、Maven Wrapper、集成测试
├── frontend/                    React 前端、Vitest、端到端与负载脚本
├── database/schema.sql          MySQL 表结构参考（由最终实体生成）
└── README.md
```

课程报告、图表、截图与测试证据属于单独提交的课程材料，只保存在本地 `docs/`，不纳入公开源码仓库。

## 角色与演示账号

演示数据由 `backend` 中的 `DemoDataSeeder` 在用户表为空时自动写入，仅用于本地课程验收。

| 角色 | 用户名 | 演示密码 | 主要入口 |
| --- | --- | --- | --- |
| 普通用户 | `student01` | `Student@LabDesk2026` | 设备资源、我的预约、故障报修 |
| 普通用户 | `student02` | `Student@LabDesk2026` | 第二申请人与报修人 |
| 设备管理员 | `equipadmin` | `Equip@LabDesk2026` | 设备资料、预约管理、维修工单 |
| 系统管理员 | `admin` | `Admin@LabDesk2026` | 总览、用户与权限、操作审计 |

这些口令是公开的本地演示凭据，不得用于生产部署。公开仓库只包含演示数据与随机生成的 BCrypt 摘要，不包含真实人员信息或生产密钥。

## 本地运行

### 1. 准备 MySQL

需要 MySQL 8.0。可使用已有 MySQL 服务；项目当前开发环境使用隔离的本地实例 `127.0.0.1:3307`，避免修改系统原有数据库。首次准备时执行：

```sql
CREATE DATABASE labdesk CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE labdesk_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE labdesk_perf CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'labdesk_app'@'localhost' IDENTIFIED BY '请替换为本地开发口令';
GRANT ALL PRIVILEGES ON labdesk.* TO 'labdesk_app'@'localhost';
GRANT ALL PRIVILEGES ON labdesk_test.* TO 'labdesk_app'@'localhost';
GRANT ALL PRIVILEGES ON labdesk_perf.* TO 'labdesk_app'@'localhost';
FLUSH PRIVILEGES;
```

`ddl-auto=update` 会在首次启动时按 JPA 实体自动建表；`database/schema.sql` 是不含业务数据的结构快照，可用于核对或手工初始化。`labdesk_test` 只供测试使用，测试会重建其表；`labdesk_perf` 只供负载脚本使用，不要指向日常数据库。

### 2. 启动后端

在 PowerShell 中运行：

```powershell
cd backend
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3307/labdesk?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true&useSSL=false'
$env:DB_USERNAME = 'labdesk_app'
$env:DB_PASSWORD = '你的本地开发口令'
$env:JWT_SECRET = '请替换为至少32字节的随机JWT密钥'
.\mvnw.cmd spring-boot:run
```

默认配置面向本机隔离验收环境：端口 `3307`、数据库 `labdesk`、开发口令 `LabDeskDev#2026`，并允许用上述环境变量覆盖。使用标准 `3306` 端口时只需修改 `DB_URL`。默认后端地址为 <http://localhost:8080>，健康检查为 <http://localhost:8080/actuator/health>。

### 3. 启动前端

```powershell
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

浏览器打开 <http://127.0.0.1:5173>。前端默认请求 `http://localhost:8080/api`，可用 `VITE_API_BASE_URL` 覆盖。后端 CORS 默认允许 `http://localhost:5173` 与 `http://127.0.0.1:5173`。

## 测试与验收

### 后端真实 MySQL 集成测试

```powershell
cd backend
$env:TEST_DB_URL = 'jdbc:mysql://127.0.0.1:3307/labdesk_test?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true&useSSL=false'
$env:TEST_DB_PASSWORD = '你的本地开发口令'
.\mvnw.cmd test
```

共 7 项通过：

- 预约完整工作流和工单联动 2 项；
- 12 个线程同时争用同一设备重叠时段 1 项：仅 1 个成功、11 个返回 `TIME_CONFLICT`；
- 通过真实随机端口 HTTP 验证 401、403、角色边界与审计 4 项。

### 前端单元、构建与静态检查

```powershell
cd frontend
npm test
npm run build
npm run lint
```

Vitest 共 2 个测试文件、7 项通过；Vite 生产构建与 oxlint 静态检查通过。

### 浏览器端到端验收

先保持一个**全新演示数据库**的后端与前端开发服务运行，再执行：

```powershell
cd frontend
npm run e2e
```

脚本默认使用 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，其他位置可用 `EDGE_PATH` 指定。脚本会真实完成学生提交预约与报修、管理员批准与归还、受理并完成维修、管理员检查审计等 15 个步骤，并在本地生成课程验收用截图与运行摘要。由于它会写入业务数据，重复执行前应恢复空白演示数据库。

### 负载测试

后端连接到全新的 `labdesk_perf` 专用库后：

```powershell
cd frontend
npm run load-test -- --duration 300 --users 30
```

脚本先预热，再让 30 个并发虚拟用户持续 300 秒轮询 `GET /api/equipments`、`GET /api/dashboard`、`GET /api/reservations`，随后以 30 个并发请求向 3 台临时设备提交互不重叠的预约并自动取消、停用。课程验收时的正式实测结果如下：

| 阶段 | 结果 |
| --- | --- |
| 读取 | 344,168 次、成功率 100%、吞吐 1,147.2 次/s、平均 26.1 ms、P95 37.6 ms、P99 50.1 ms |
| 写入 | 30 次、30 成功、平均 335.2 ms、P95 504.1 ms、最大 506.1 ms |

这是单机、同一台 Windows 计算机上的课程验收数据，不等同于生产容量或服务等级承诺。

## 关键实现说明

### 预约并发一致性

预约创建使用 `@Transactional(isolation = READ_COMMITTED)`，并通过 `@Lock(PESSIMISTIC_WRITE)` 先锁定目标 `equipment` 行，再检查 `PENDING`、`APPROVED`、`CHECKED_OUT` 是否与请求区间重叠。锁粒度为单台设备，其他设备可并行。README 所附测试曾揭示 MySQL 默认可重复读事务快照晚于锁等待的问题，最终隔离级别与锁顺序即为该问题的修复结果。

### 审计与业务原子性

审计记录最初使用 `REQUIRES_NEW`，30 并发短压测发现外层事务持锁并占满连接池后，内层审计再申请连接会形成等待环。最终审计服务改为 `REQUIRED` 加入业务事务，成功一起提交、失败一起回滚，随后 30 个并发写入全部在 506.1 ms 内返回。

### 设备与工单联动

工单 `OPEN` 不改变设备；`start` 前校验没有阻塞预约，成功后工单进入 `IN_PROGRESS`、设备进入 `MAINTENANCE`，预约接口拒绝新申请；`resolve` 必填处理结果，成功后设备恢复 `AVAILABLE`。维修状态不能通过设备编辑接口直接设置。

## 课程材料说明

公开仓库只保留可运行源码、自动化测试、开发脚本、数据库结构和使用说明。按学院模板撰写的课程报告、架构图、模块图、流程图、关键界面截图与测试证据作为单独课程材料保存在本地，不随源码公开上传。报告生成脚本和图表渲染脚本保留在本地工程中，便于重新生成这些材料。

## 已知限制与生产化建议

- JWT 当前保存在 localStorage，有效期 120 分钟，未实现 Refresh Token 与即时撤销；生产环境建议使用短期 Access Token、HttpOnly/Secure/SameSite Refresh Cookie、密钥托管与 CSP。
- 超过领用宽限期的已批准预约当前由管理员主动标记失约，未实现自动定时清理。
- 预约时段固定为北京时间 08:00–22:00 的半小时槽位，未建模节假日、同型号设备池、缓冲时间和培训准入。
- 单实例 MySQL 行锁满足本项目并发规模；多实例更大规模部署应结合锁竞争数据评估数据库约束、队列或分区策略。
- 尚无邮件、短信或站内实时通知；管理端每次操作后通过 API 刷新状态。
- 未进行生产渗透测试、容灾恢复演练或代码覆盖率统计；现有证据为课程范围内真实 MySQL 集成、单元、E2E 与本地负载测试。

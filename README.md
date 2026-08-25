# 馆藏修复证据编排与审批系统

面向博物馆修复师、藏品管理员与学术委员会的协作平台。将原本散落在**照片文件夹、纸质记录和邮件**中的材料批次、环境观测、操作步骤与审批意见，编排成一条**可回溯的完整证据链**——当某件藏品需要复查时，能回答：

> 为什么采用这个方案、谁批准、用了什么材料、修复后是否出现新损伤。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 后端 | Node.js 20 · NestJS 10 · TypeORM · PostgreSQL |
| 前端 | React 18 · TypeScript · Vite · React Router |
| 对象存储 | S3 兼容接口（AWS SDK v3），支持 MinIO；无 S3 环境时自动回退本地磁盘 |
| 认证 | JWT + 角色（修复师 / 藏品管理员 / 学术委员会 / 系统管理员） |

## 领域划分（后端 `src/`）

- `collections` — 藏品档案、检查影像上传、状况评估
- `plans` — 分阶段修复计划编制、提交审批、退回再提交（版本递增）
- `approvals` — 多角色审批队列、审批决定（通过/否决/退回），**事务落库**
- `materials` — 材料批次登记、操作日志、材料追溯
- `environment` — 环境观测（温湿度/光照/紫外）与阈值超标判定
- `evidence` — 证据链组装与快照导出
- `audit` — 审计记录（关键操作以事务方式与业务写入原子提交）
- `dashboard` — 总览统计

### 事务与审计
审批决定 (`ApprovalsService.decide`) 与计划提交 (`PlansService.submit`) 均在
`dataSource.transaction()` 中执行：审批步骤、审批单、修复计划、藏品状态的
变更与 `AuditLog` 通过同一 `EntityManager` 一起提交，保证证据一致性。

## 前端页面

总览 · 藏品档案 / 藏品详情 · 状况评估 · 计划编辑 · 审批队列 · 材料追溯 · 环境观测 · 证据导出。

## 快速开始

### 1. 基础设施

推荐用 Docker 启动 PostgreSQL 与 MinIO：

```bash
docker compose up -d
```

> 若本机已运行 PostgreSQL，也可直接使用；见 `backend/.env` 的 `DB_*` 配置。
> 无 MinIO 时，将 `STORAGE_DRIVER=local`，影像与导出文件写入 `backend/storage/`，
> 通过后端 `/files` 静态路由访问。

### 2. 后端

```bash
cd backend
cp .env.example .env        # 按需调整数据库/存储配置
npm install
npm run seed                # 写入演示账号与示例证据链
npm run start:dev           # http://localhost:3000/api
```

### 3. 前端

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173 （已代理 /api 与 /files）
```

## 演示账号（密码均为 `pass123`）

| 用户名 | 角色 | 说明 |
| --- | --- | --- |
| `restorer` | 修复师 | 建评估、编计划、提交审批、登记操作日志 |
| `manager` | 藏品管理员 | 建档、审批（一审）、导出证据 |
| `committee` | 学术委员会 | 审批（终审）、导出证据 |
| `admin` | 系统管理员 | 全部权限 |

## 典型流程

1. **藏品管理员** 建立藏品档案
2. **修复师** 上传检查影像 → 登记状况评估 → 分阶段编制修复计划
3. **修复师** 提交计划 → 进入 `藏品管理员 → 学术委员会` 审批链
4. **藏品管理员** 退回并附意见 → 修复师修改后**再提交**（版本 +1）
5. 两级审批通过 → 藏品进入「修复中」
6. **修复师** 登记操作日志并关联材料批次
7. 复查时在**证据导出**页回溯完整证据链，或生成 JSON 快照

# 馆藏修复证据编排与审批系统

博物馆藏品修复全流程证据链管理平台，支持修复师、藏品管理员和学术委员会在统一系统中协作完成藏品档案管理、状况评估、修复计划编制、多角色审批、材料追溯和环境观测，并可导出完整证据包。

## 技术栈

- **后端**: Node.js 20 + NestJS 10 + TypeORM + PostgreSQL
- **前端**: React 18 + TypeScript + Vite + React Router + Zustand + Recharts
- **对象存储**: S3 兼容接口（配置缺失时自动降级为本地文件存储）
- **认证**: JWT

## 快速开始

### 1. 启动 PostgreSQL

```bash
docker compose up -d
```

或使用本地 PostgreSQL，在 `backend/.env` 中配置连接信息。

### 2. 安装依赖

```bash
npm install
```

### 3. 启动开发服务

```bash
npm run dev
```

- 后端运行在 http://localhost:3000
- 前端运行在 http://localhost:5173

首次启动时，系统会自动创建数据库表并初始化演示账号和示例数据。

### 4. 演示账号

| 角色 | 用户名 | 密码 |
|------|--------|------|
| 修复师 | restorer | restorer123 |
| 藏品管理员 | manager | manager123 |
| 学术委员 | committee | committee123 |
| 超级管理员 | admin | admin123 |

## 功能模块

### 总览仪表盘
- 藏品、计划、审批、材料统计概览
- 月度趋势图表
- 最近活动时间线
- 待审批快捷入口

### 藏品档案
- 藏品基本信息管理（登记号、名称、朝代、类别、材质等）
- 检查影像上传与分类（全貌、损伤、细节、X光、紫外等）
- 状况评估记录（损伤程度、结构/表面状况、修复建议）
- 藏品完整证据时间线

### 修复计划
- 分阶段修复步骤编制
- 计划版本管理（退回修改后重新提交生成新版本）
- 操作日志记录
- 步骤状态流转（待开始 → 进行中 → 已完成）
- 材料使用登记

### 审批队列
- 三级审批流程：藏品管理员初审 → 学术委员会审议 → 最终审定
- 审批决定与审计记录在数据库事务中原子落库
- 支持通过、拒绝、退回修改
- 完整审计追踪链

### 材料追溯
- 材料批次入库管理
- 按批次号追溯使用记录
- 库存管理与预警
- 材料与修复计划/步骤关联

### 环境观测
- 温湿度、照度、UV、空气质量记录
- 异常值自动标红告警
- 趋势图表
- 批量录入

### 证据导出
- 按藏品导出完整证据包 JSON
- 按修复计划导出证据包
- 证据包含：档案、影像、评估、计划步骤、审批记录、审计日志、操作日志、材料使用、环境观测、时间线

## S3 兼容存储配置

在 `backend/.env` 中配置以下环境变量启用 S3 存储：

```
S3_ENDPOINT=http://your-s3-endpoint
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_BUCKET=your-bucket
S3_REGION=us-east-1
S3_FORCE_PATH_STYLE=true
```

未配置时系统自动使用本地 `backend/uploads/` 目录存储文件。

## 项目结构

```
guancang_Athena/
├── backend/                    # NestJS 后端
│   ├── src/
│   │   ├── entities/           # TypeORM 实体（12个）
│   │   ├── modules/
│   │   │   ├── auth/           # 认证与角色
│   │   │   ├── collections/    # 藏品、影像、评估
│   │   │   ├── restoration-plans/  # 修复计划、步骤、日志
│   │   │   ├── approvals/      # 审批与审计（事务）
│   │   │   ├── materials/      # 材料与使用追溯
│   │   │   ├── environment/    # 环境观测
│   │   │   ├── evidence/       # 证据导出
│   │   │   ├── storage/        # S3/本地文件存储
│   │   │   └── dashboard/      # 仪表盘统计
│   │   ├── app.module.ts
│   │   ├── seed.service.ts
│   │   └── main.ts
│   ├── .env
│   └── package.json
├── frontend/                   # React 前端
│   ├── src/
│   │   ├── api/                # API 客户端
│   │   ├── components/         # 布局组件
│   │   ├── pages/              # 页面组件
│   │   │   └── plan/           # 计划编辑器子组件
│   │   ├── store/              # Zustand 状态
│   │   ├── types/              # TypeScript 类型
│   │   └── App.tsx
│   └── package.json
├── docker-compose.yml
└── package.json
```

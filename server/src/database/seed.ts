import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { StorageService } from '../storage/storage.service';
import { User } from './entities/user.entity';
import { Collection } from './entities/collection.entity';
import { InspectionImage } from './entities/inspection-image.entity';
import { ConditionReport } from './entities/condition-report.entity';
import { RestorationPlan } from './entities/restoration-plan.entity';
import { PlanPhase } from './entities/plan-phase.entity';
import { PlanVersion } from './entities/plan-version.entity';
import { Approval } from './entities/approval.entity';
import { ApprovalStep } from './entities/approval-step.entity';
import { MaterialBatch } from './entities/material-batch.entity';
import { OperationLog } from './entities/operation-log.entity';
import { EnvironmentObservation } from './entities/environment-observation.entity';
import { ReviewRecord } from './entities/review-record.entity';
import { AuditLog } from './entities/audit-log.entity';
import {
  ApprovalStatus,
  ConditionGrade,
  PlanStatus,
  StepStatus,
  UserRole,
} from './enums';

const daysAgo = (n: number, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
};
const dateStr = (n: number) => daysAgo(n).toISOString().slice(0, 10);

function svgImage(title: string, subtitle: string, bg: string): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<rect width="640" height="420" fill="${bg}"/>
<rect x="24" y="24" width="592" height="372" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="2"/>
<text x="320" y="190" font-size="30" text-anchor="middle" fill="#ffffff" font-family="sans-serif">${title}</text>
<text x="320" y="240" font-size="18" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-family="sans-serif">${subtitle}</text>
<text x="320" y="360" font-size="14" text-anchor="middle" fill="rgba(255,255,255,0.6)" font-family="sans-serif">馆藏修复检查影像（示意）</text>
</svg>`,
    'utf-8',
  );
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const ds = app.get(DataSource);
  const storage = app.get(StorageService);

  await ds.query(
    `TRUNCATE TABLE audit_logs, evidence_exports, review_records, environment_observations,
     operation_logs, material_batches, approval_steps, approvals, plan_versions, plan_phases, restoration_plans,
     condition_reports, inspection_images, collections, users RESTART IDENTITY CASCADE`,
  );

  const userRepo = ds.getRepository(User);
  const collectionRepo = ds.getRepository(Collection);
  const imageRepo = ds.getRepository(InspectionImage);
  const reportRepo = ds.getRepository(ConditionReport);
  const planRepo = ds.getRepository(RestorationPlan);
  const phaseRepo = ds.getRepository(PlanPhase);
  const versionRepo = ds.getRepository(PlanVersion);
  const approvalRepo = ds.getRepository(Approval);
  const stepRepo = ds.getRepository(ApprovalStep);
  const batchRepo = ds.getRepository(MaterialBatch);
  const opRepo = ds.getRepository(OperationLog);
  const envRepo = ds.getRepository(EnvironmentObservation);
  const reviewRepo = ds.getRepository(ReviewRecord);
  const auditRepo = ds.getRepository(AuditLog);

  const audit = async (
    entityType: string,
    entityId: string,
    action: string,
    summary: string,
    actor: User,
    at: Date,
    detail?: any,
  ) => {
    const log = auditRepo.create({
      entityType,
      entityId,
      action,
      summary,
      detail: detail || null,
      actorId: actor.id,
      actorRole: actor.role,
    });
    log.createdAt = at;
    await auditRepo.save(log);
  };

  // ---------- 用户 ----------
  const li = await userRepo.save(userRepo.create({ name: '李明', role: UserRole.RESTORER, title: '修复师' }));
  const wang = await userRepo.save(userRepo.create({ name: '王芳', role: UserRole.MANAGER, title: '藏品管理员' }));
  const zhang = await userRepo.save(userRepo.create({ name: '张敬之', role: UserRole.COMMITTEE, title: '学术委员会主任' }));
  const chen = await userRepo.save(userRepo.create({ name: '陈若兰', role: UserRole.COMMITTEE, title: '学术委员会委员' }));

  // ---------- 藏品 ----------
  const c1 = await collectionRepo.save(
    collectionRepo.create({
      accessionNo: 'GC-CI-0018',
      name: '青花缠枝莲纹罐',
      category: '陶瓷',
      period: '明·宣德',
      dimensions: '高 32cm，腹径 28cm',
      location: '修复室 A-01',
      description: '直口丰肩，敛腹圈足，肩腹部绘青花缠枝莲纹，胎体厚重，釉面莹润。',
      conditionSummary: '等级 C：口沿磕缺，腹部釉面网状冲裂',
    }),
  );
  const c2 = await collectionRepo.save(
    collectionRepo.create({
      accessionNo: 'GC-SH-0042',
      name: '山水立轴《溪山行旅》',
      category: '书画',
      period: '清·乾隆',
      dimensions: '画心 148cm × 62cm',
      location: '书画修复室 B-03',
      description: '纸本水墨，绫裱立轴，描写溪山行旅场景，笔墨精到。',
      conditionSummary: '等级 C：画心水渍霉斑，绫裱老化脆化',
    }),
  );
  const c3 = await collectionRepo.save(
    collectionRepo.create({
      accessionNo: 'GC-ME-0007',
      name: '鎏金铜释迦牟尼佛坐像',
      category: '金属器',
      period: '唐',
      dimensions: '高 41cm',
      location: '金属器修复室 C-02',
      description: '铜质鎏金，释迦牟尼成道像，螺髻高隆，衣纹流畅，双层莲花座。',
      conditionSummary: '等级 D：基座变形，鎏金层起翘，局部活性铜锈',
    }),
  );

  for (const c of [c1, c2, c3]) {
    await audit('COLLECTION', c.id, 'COLLECTION_CREATE', `建立藏品档案：${c.accessionNo} ${c.name}`, wang, daysAgo(46));
  }

  // ---------- 检查影像（SVG 示意文件上传到对象存储） ----------
  const uploadSvg = async (
    collection: Collection,
    filename: string,
    title: string,
    subtitle: string,
    bg: string,
    kind: string,
    caption: string,
    by: User,
    at: Date,
  ) => {
    const key = await storage.upload(
      `collections/${collection.id}/images`,
      filename,
      svgImage(title, subtitle, bg),
      'image/svg+xml',
    );
    const img = imageRepo.create({
      collectionId: collection.id,
      storageKey: key,
      filename,
      mimeType: 'image/svg+xml',
      size: 1024,
      kind,
      caption,
      uploadedById: by.id,
    });
    const saved = await imageRepo.save(img);
    await audit('COLLECTION', collection.id, 'IMAGE_UPLOAD', `上传检查影像：${filename}`, by, at, {
      imageId: saved.id,
      kind,
    });
    return saved;
  };

  const img1 = await uploadSvg(c1, '初查-口沿磕缺.svg', '青花缠枝莲纹罐', '初查：口沿磕缺 / 釉面冲裂', '#2b4a6f', 'initial', '初查影像：口沿磕缺一处', li, daysAgo(42));
  const img2 = await uploadSvg(c1, '修复中-加固.svg', '青花缠枝莲纹罐', '修复中：骨胶加固胎体裂隙', '#3d5a44', 'during', '修复中影像：裂隙加固', li, daysAgo(25));
  const img3 = await uploadSvg(c1, '复查-完成.svg', '青花缠枝莲纹罐', '复查：补色随色完成', '#6b4a2f', 'review', '复查影像：修复完成状态', wang, daysAgo(6));
  await uploadSvg(c2, '初查-水渍霉斑.svg', '山水立轴《溪山行旅》', '初查：水渍 / 霉斑 / 绫裱老化', '#4a3d5f', 'initial', '初查影像：画心病害', wang, daysAgo(15));
  await uploadSvg(c3, '初查-鎏金起翘.svg', '鎏金铜坐像', '初查：鎏金层起翘 / 活性铜锈', '#5f4632', 'initial', '初查影像：基座与鎏金病害', li, daysAgo(20));

  // ---------- 状况评估 ----------
  const r1 = await reportRepo.save(
    reportRepo.create({
      collectionId: c1.id,
      assessedDate: dateStr(42),
      grade: ConditionGrade.C,
      conditionDetail: '口沿磕缺一处约 2.5cm；腹部釉面见网状冲裂三条；胎体有贯通裂隙一条，长约 9cm。',
      recommendation: '先以骨胶加固胎体裂隙，再对磕缺与冲裂处补釉随色，修复期间控制湿度 50±5%。',
      imageIds: [img1.id],
      assessorId: li.id,
    }),
  );
  await audit('CONDITION_REPORT', r1.id, 'CONDITION_ASSESS', '登记状况评估（等级 C）', li, daysAgo(42), { grade: 'C' });

  const r1b = await reportRepo.save(
    reportRepo.create({
      collectionId: c1.id,
      assessedDate: dateStr(6),
      grade: ConditionGrade.B,
      conditionDetail: '裂隙加固牢固，补釉随色区域与原釉面光泽协调；未见修复相关新损伤。',
      recommendation: '维持温湿度环境，半年后例行复查。',
      imageIds: [img3.id],
      assessorId: wang.id,
    }),
  );
  await audit('CONDITION_REPORT', r1b.id, 'CONDITION_ASSESS', '登记复查评估（等级 B）', wang, daysAgo(6), { grade: 'B' });

  const r2 = await reportRepo.save(
    reportRepo.create({
      collectionId: c2.id,
      assessedDate: dateStr(15),
      grade: ConditionGrade.C,
      conditionDetail: '画心下部有水渍三处，局部霉斑覆盖；天头绫裱脆化断裂，覆背纸脱空约 40%。',
      recommendation: '画心清洗脱酸后重新揭裱，清洗前先做颜料固着试验。',
      assessorId: wang.id,
    }),
  );
  await audit('CONDITION_REPORT', r2.id, 'CONDITION_ASSESS', '登记状况评估（等级 C）', wang, daysAgo(15), { grade: 'C' });

  const r3 = await reportRepo.save(
    reportRepo.create({
      collectionId: c3.id,
      assessedDate: dateStr(20),
      grade: ConditionGrade.D,
      conditionDetail: '底座莲瓣变形两处；鎏金层起翘 6 处、脱落 2 处；腿部见绿色活性铜锈，有继续发展趋势。',
      recommendation: '先行除锈稳定化处理并记录环境数据，再回贴鎏金层、校正基座。',
      assessorId: chen.id,
    }),
  );
  await audit('CONDITION_REPORT', r3.id, 'CONDITION_ASSESS', '登记状况评估（等级 D）', chen, daysAgo(20), { grade: 'D' });

  // ---------- 计划 P1：已批准（完整证据链） ----------
  const p1 = await planRepo.save(
    planRepo.create({
      collectionId: c1.id,
      title: '青花缠枝莲纹罐修复方案（裂隙加固与补釉随色）',
      summary: '针对胎体贯通裂隙与口沿磕缺，采用骨胶加固、矿物颜料补釉随色的最小干预方案。',
      status: PlanStatus.APPROVED,
      version: 1,
      createdById: li.id,
      submittedAt: daysAgo(38),
      decidedAt: daysAgo(36),
      createdAt: daysAgo(40),
      updatedAt: daysAgo(36),
    }),
  );
  const p1Phases = [
    ['检测与病害记录', '完成裂隙测绘、拍照建档与釉面成分确认。', '1. 表面除尘拍照\n2. 裂隙测绘与病害图绘制\n3. 釉面成分便携光谱检测', '无尘棉签、无水乙醇', dateStr(35), dateStr(33)],
    ['胎体裂隙加固', '用骨胶对贯通裂隙进行可逆加固。', '1. 裂隙两侧预清洁\n2. 注入稀释骨胶\n3. 夹具固定 24 小时', '骨胶（批号 GJ-2026-031）', dateStr(32), dateStr(26)],
    ['补釉随色与验收', '对磕缺与冲裂处补釉，随色调和。', '1. 补缺打底\n2. 矿物颜料多层随色\n3. 封蜡与整体拍照验收', '矿物颜料-石青（批号 SQ-2026-118）', dateStr(25), dateStr(10)],
  ];
  for (let i = 0; i < p1Phases.length; i++) {
    const [name, objective, steps, materials, start, end] = p1Phases[i];
    await phaseRepo.save(
      phaseRepo.create({
        planId: p1.id,
        sequence: i + 1,
        name,
        objective,
        steps,
        plannedMaterials: materials,
        plannedStartDate: start,
        plannedEndDate: end,
      }),
    );
  }
  await audit('PLAN', p1.id, 'PLAN_CREATE', `编制修复计划（草稿）：${p1.title}`, li, daysAgo(40));
  await audit('PLAN', p1.id, 'PLAN_SUBMIT', '提交修复计划审批（第 1 轮）', li, daysAgo(38), { round: 1 });
  const a1 = await approvalRepo.save(
    approvalRepo.create({
      planId: p1.id,
      round: 1,
      status: ApprovalStatus.APPROVED,
      initiatedById: li.id,
      submitNote: '方案遵循最小干预原则，材料均可逆，请审批。',
      completedAt: daysAgo(36),
      createdAt: daysAgo(38),
    }),
  );
  await audit('APPROVAL', a1.id, 'APPROVAL_START', '发起第 1 轮审批流程（藏品管理员 → 学术委员会）', li, daysAgo(38), { round: 1 });
  const s1 = await stepRepo.save(
    stepRepo.create({
      approvalId: a1.id,
      sequence: 1,
      role: UserRole.MANAGER,
      status: StepStatus.APPROVED,
      decidedById: wang.id,
      comment: '病害记录完整，材料可逆，同意提交学术委员会。',
      decidedAt: daysAgo(37),
    }),
  );
  await audit('APPROVAL', a1.id, 'APPROVAL_STEP_APPROVE', '藏品管理员通过第 1 轮审批的节点 1', wang, daysAgo(37), { stepId: s1.id });
  const s2 = await stepRepo.save(
    stepRepo.create({
      approvalId: a1.id,
      sequence: 2,
      role: UserRole.COMMITTEE,
      status: StepStatus.APPROVED,
      decidedById: zhang.id,
      comment: '同意按此方案实施，环境监测数据须随修复记录一并归档。',
      decidedAt: daysAgo(36),
    }),
  );
  await audit('APPROVAL', a1.id, 'APPROVAL_STEP_APPROVE', '学术委员会通过第 1 轮审批的节点 2', zhang, daysAgo(36), { stepId: s2.id });
  await audit('APPROVAL', a1.id, 'APPROVAL_APPROVE', '第 1 轮审批全部通过', zhang, daysAgo(36), { round: 1 });
  await audit('PLAN', p1.id, 'PLAN_APPROVED', `修复计划《${p1.title}》获得批准（第 1 轮）`, zhang, daysAgo(36), { round: 1 });

  // v1 不可变版本快照
  const pv1 = await versionRepo.save(
    versionRepo.create({
      planId: p1.id,
      version: 1,
      title: p1.title,
      summary: p1.summary,
      phasesSnapshot: p1Phases.map((ph, i) => ({
        sequence: i + 1, name: ph[0], objective: ph[1], steps: ph[2],
        plannedMaterials: ph[3], plannedStartDate: ph[4], plannedEndDate: ph[5],
      })),
      submittedById: li.id,
      approvalId: a1.id,
      submittedAt: daysAgo(38),
    }),
  );
  a1.planVersionId = pv1.id;
  await approvalRepo.save(a1);

  // ---------- 计划 P2：审批中，停在藏品管理员节点 ----------
  const p2 = await planRepo.save(
    planRepo.create({
      collectionId: c2.id,
      title: '山水立轴脱酸揭裱修复方案',
      summary: '画心清洗脱酸后重新揭裱，先做颜料固着试验，确保水墨不晕散。',
      status: PlanStatus.SUBMITTED,
      version: 1,
      createdById: li.id,
      submittedAt: daysAgo(3),
      createdAt: daysAgo(6),
      updatedAt: daysAgo(3),
    }),
  );
  const p2Phases = [
    ['画心固着与脱酸', '颜料固着试验通过后，对画心进行水洗脱酸。', '1. 颜料固着小试\n2. 局部去霉\n3. 水洗脱酸并晾干', '脱酸剂、固着剂', dateStr(2), dateStr(8)],
    ['揭裱与重装', '去除旧覆背纸，重新托心并绫裱。', '1. 揭除旧裱\n2. 托心补缀\n3. 全色接笔、重装立轴', '宣纸、绫、浆糊', dateStr(9), dateStr(20)],
  ];
  for (let i = 0; i < p2Phases.length; i++) {
    const [name, objective, steps, materials, start, end] = p2Phases[i];
    await phaseRepo.save(
      phaseRepo.create({
        planId: p2.id,
        sequence: i + 1,
        name,
        objective,
        steps,
        plannedMaterials: materials,
        plannedStartDate: start,
        plannedEndDate: end,
      }),
    );
  }
  await audit('PLAN', p2.id, 'PLAN_CREATE', `编制修复计划（草稿）：${p2.title}`, li, daysAgo(6));
  await audit('PLAN', p2.id, 'PLAN_SUBMIT', '提交修复计划审批（第 1 轮）', li, daysAgo(3), { round: 1 });
  const a2 = await approvalRepo.save(
    approvalRepo.create({
      planId: p2.id,
      round: 1,
      status: ApprovalStatus.PENDING,
      initiatedById: li.id,
      submitNote: '固着试验方案见阶段一，请管理员先行审核。',
      createdAt: daysAgo(3),
    }),
  );
  await audit('APPROVAL', a2.id, 'APPROVAL_START', '发起第 1 轮审批流程（藏品管理员 → 学术委员会）', li, daysAgo(3), { round: 1 });
  await stepRepo.save(stepRepo.create({ approvalId: a2.id, sequence: 1, role: UserRole.MANAGER, status: StepStatus.PENDING }));
  await stepRepo.save(stepRepo.create({ approvalId: a2.id, sequence: 2, role: UserRole.COMMITTEE, status: StepStatus.PENDING }));
  const pv2 = await versionRepo.save(
    versionRepo.create({
      planId: p2.id,
      version: 1,
      title: p2.title,
      summary: p2.summary,
      phasesSnapshot: p2Phases.map((ph, i) => ({
        sequence: i + 1, name: ph[0], objective: ph[1], steps: ph[2],
        plannedMaterials: ph[3], plannedStartDate: ph[4], plannedEndDate: ph[5],
      })),
      submittedById: li.id,
      approvalId: a2.id,
      submittedAt: daysAgo(3),
    }),
  );
  a2.planVersionId = pv2.id;
  await approvalRepo.save(a2);

  // ---------- 计划 P3：第 1 轮被退回，第 2 轮审批中（停在学术委员会） ----------
  const p3 = await planRepo.save(
    planRepo.create({
      collectionId: c3.id,
      title: '鎏金铜坐像病害稳定与修复方案',
      summary: '先做活性铜锈稳定化处理，再回贴起翘鎏金层并校正基座，全程环境监测。',
      status: PlanStatus.SUBMITTED,
      version: 2,
      createdById: li.id,
      submittedAt: daysAgo(2),
      decidedAt: daysAgo(11),
      createdAt: daysAgo(18),
      updatedAt: daysAgo(2),
    }),
  );
  const p3Phases = [
    ['活性铜锈稳定化', '机械除锈结合缓蚀处理，阻止铜锈继续发展。', '1. 干燥环境清理浮锈\n2. 缓蚀剂局部点涂\n3. 封护并观察 72 小时', '缓蚀剂（批号 HS-2026-006）、无水乙醇', dateStr(1), dateStr(7)],
    ['鎏金层回贴', '对起翘鎏金层用可逆黏合剂回贴固定。', '1. 起翘层底面清洁\n2. 点胶回贴\n3. 随形施压固定', '可逆黏合剂 B-72（批号 B72-2026-019）', dateStr(8), dateStr(14)],
    ['基座校正与总验收', '校正莲瓣变形基座，整体拍照验收。', '1. 基座冷作校正\n2. 稳定性测试\n3. 全套影像与数据归档', '—', dateStr(15), dateStr(22)],
  ];
  for (let i = 0; i < p3Phases.length; i++) {
    const [name, objective, steps, materials, start, end] = p3Phases[i];
    await phaseRepo.save(
      phaseRepo.create({
        planId: p3.id,
        sequence: i + 1,
        name,
        objective,
        steps,
        plannedMaterials: materials,
        plannedStartDate: start,
        plannedEndDate: end,
      }),
    );
  }
  await audit('PLAN', p3.id, 'PLAN_CREATE', `编制修复计划（草稿）：${p3.title}`, li, daysAgo(18));
  await audit('PLAN', p3.id, 'PLAN_SUBMIT', '提交修复计划审批（第 1 轮）', li, daysAgo(14), { round: 1 });
  const a3 = await approvalRepo.save(
    approvalRepo.create({
      planId: p3.id,
      round: 1,
      status: ApprovalStatus.REJECTED,
      initiatedById: li.id,
      completedAt: daysAgo(11),
      createdAt: daysAgo(14),
    }),
  );
  await audit('APPROVAL', a3.id, 'APPROVAL_START', '发起第 1 轮审批流程（藏品管理员 → 学术委员会）', li, daysAgo(14), { round: 1 });
  const s3r = await stepRepo.save(
    stepRepo.create({
      approvalId: a3.id,
      sequence: 1,
      role: UserRole.MANAGER,
      status: StepStatus.REJECTED,
      decidedById: wang.id,
      comment: '拟用缓蚀剂与黏合剂未登记材料批次、缺少安全信息，请补充材料登记后再提交。',
      decidedAt: daysAgo(11),
    }),
  );
  await audit('APPROVAL', a3.id, 'APPROVAL_REJECT', '藏品管理员退回第 1 轮审批', wang, daysAgo(11), { stepId: s3r.id, round: 1 });
  await audit('PLAN', p3.id, 'PLAN_REJECTED', `修复计划《${p3.title}》被退回（第 1 轮）`, wang, daysAgo(11), { round: 1 });
  const pv3 = await versionRepo.save(
    versionRepo.create({
      planId: p3.id,
      version: 1,
      title: p3.title,
      summary: p3.summary,
      phasesSnapshot: p3Phases.map((ph, i) => ({
        sequence: i + 1, name: ph[0], objective: ph[1], steps: ph[2],
        plannedMaterials: ph[3], plannedStartDate: ph[4], plannedEndDate: ph[5],
      })),
      submittedById: li.id,
      approvalId: a3.id,
      submittedAt: daysAgo(14),
    }),
  );
  a3.planVersionId = pv3.id;
  await approvalRepo.save(a3);
  await audit('PLAN', p3.id, 'PLAN_UPDATE', '修改修复计划：补充材料批次与环境监测安排', li, daysAgo(4));
  await audit('PLAN', p3.id, 'PLAN_SUBMIT', '提交修复计划审批（第 2 轮）', li, daysAgo(2), { round: 2 });
  const a4 = await approvalRepo.save(
    approvalRepo.create({
      planId: p3.id,
      round: 2,
      status: ApprovalStatus.PENDING,
      initiatedById: li.id,
      submitNote: '已补齐全部材料批次登记与安全说明，环境观测数据已开始记录。',
      createdAt: daysAgo(2),
    }),
  );
  await audit('APPROVAL', a4.id, 'APPROVAL_START', '发起第 2 轮审批流程（藏品管理员 → 学术委员会）', li, daysAgo(2), { round: 2 });
  const s4a = await stepRepo.save(
    stepRepo.create({
      approvalId: a4.id,
      sequence: 1,
      role: UserRole.MANAGER,
      status: StepStatus.APPROVED,
      decidedById: wang.id,
      comment: '材料批次已补齐，安全信息完备，同意提交学术委员会审议。',
      decidedAt: daysAgo(1, 16),
    }),
  );
  await audit('APPROVAL', a4.id, 'APPROVAL_STEP_APPROVE', '藏品管理员通过第 2 轮审批的节点 1', wang, daysAgo(1, 16), { stepId: s4a.id });
  await stepRepo.save(stepRepo.create({ approvalId: a4.id, sequence: 2, role: UserRole.COMMITTEE, status: StepStatus.PENDING }));
  const pv4 = await versionRepo.save(
    versionRepo.create({
      planId: p3.id,
      version: 2,
      title: p3.title,
      summary: p3.summary,
      phasesSnapshot: p3Phases.map((ph, i) => ({
        sequence: i + 1, name: ph[0], objective: ph[1], steps: ph[2],
        plannedMaterials: ph[3], plannedStartDate: ph[4], plannedEndDate: ph[5],
      })),
      submittedById: li.id,
      approvalId: a4.id,
      submittedAt: daysAgo(2),
    }),
  );
  a4.planVersionId = pv4.id;
  await approvalRepo.save(a4);

  // ---------- 材料批次（青花罐） ----------
  const m1 = await batchRepo.save(
    batchRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      name: '骨胶',
      batchNo: 'GJ-2026-031',
      manufacturer: '苏州国画材料厂',
      specification: '颗粒状 / 食用级',
      quantity: 0.5,
      unit: 'kg',
      receivedDate: dateStr(33),
      usedDate: dateStr(26),
      safetyNote: '温水溶胶，随用随配；无毒性。',
      notes: '用于陶瓷胎体裂隙可逆加固。',
      registeredById: li.id,
      createdAt: daysAgo(33),
    }),
  );
  await audit('MATERIAL', m1.id, 'MATERIAL_REGISTER', '登记材料批次：骨胶（批号 GJ-2026-031）', li, daysAgo(33));
  const m2 = await batchRepo.save(
    batchRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      name: '矿物颜料-石青',
      batchNo: 'SQ-2026-118',
      manufacturer: '姜思序堂',
      specification: '粉末 / 传统水飞工艺',
      quantity: 100,
      unit: 'g',
      receivedDate: dateStr(28),
      usedDate: dateStr(18),
      notes: '补釉随色用。',
      registeredById: li.id,
      createdAt: daysAgo(28),
    }),
  );
  await audit('MATERIAL', m2.id, 'MATERIAL_REGISTER', '登记材料批次：矿物颜料-石青（批号 SQ-2026-118）', li, daysAgo(28));
  const m3 = await batchRepo.save(
    batchRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      name: '无水乙醇',
      batchNo: 'YC-2025-220',
      manufacturer: '国药集团',
      specification: '分析纯 AR 500ml',
      quantity: 2,
      unit: 'L',
      receivedDate: dateStr(36),
      usedDate: dateStr(34),
      safetyNote: '易燃，远离火源，通风操作。',
      registeredById: li.id,
      createdAt: daysAgo(36),
    }),
  );
  await audit('MATERIAL', m3.id, 'MATERIAL_REGISTER', '登记材料批次：无水乙醇（批号 YC-2025-220）', li, daysAgo(36));

  // 佛像退回后补登的材料
  const m4 = await batchRepo.save(
    batchRepo.create({
      collectionId: c3.id,
      planId: p3.id,
      name: '缓蚀剂（复配）',
      batchNo: 'HS-2026-006',
      manufacturer: '北大文保材料中心',
      specification: '青铜缓蚀液 250ml',
      quantity: 1,
      unit: '瓶',
      receivedDate: dateStr(5),
      safetyNote: '佩戴手套口罩，禁止与酸碱混放。',
      notes: '第 1 轮审批退回后补登。',
      registeredById: li.id,
      createdAt: daysAgo(5),
    }),
  );
  await audit('MATERIAL', m4.id, 'MATERIAL_REGISTER', '登记材料批次：缓蚀剂（复配）（批号 HS-2026-006）', li, daysAgo(5));
  const m5 = await batchRepo.save(
    batchRepo.create({
      collectionId: c3.id,
      planId: p3.id,
      name: '可逆黏合剂 B-72',
      batchNo: 'B72-2026-019',
      manufacturer: 'C.T.S. 意大利',
      specification: '丙烯酸树脂颗粒',
      quantity: 250,
      unit: 'g',
      receivedDate: dateStr(5),
      safetyNote: '丙酮溶剂配制，注意通风。',
      notes: '鎏金层回贴用，可逆。',
      registeredById: li.id,
      createdAt: daysAgo(5),
    }),
  );
  await audit('MATERIAL', m5.id, 'MATERIAL_REGISTER', '登记材料批次：可逆黏合剂 B-72（批号 B72-2026-019）', li, daysAgo(5));

  // ---------- 环境观测（青花罐 12 条） ----------
  const envIds: string[] = [];
  const envData: [number, number, number, number][] = [
    [45, 20.1, 52, 180], [42, 20.8, 55, 160], [39, 21.6, 58, 150], [36, 22.3, 61, 140],
    [33, 21.9, 57, 150], [30, 21.2, 54, 170], [27, 20.7, 51, 190], [24, 20.4, 50, 200],
    [20, 20.9, 49, 210], [15, 21.3, 48, 200], [10, 20.6, 47, 190], [6, 20.2, 46, 180],
  ];
  for (const [d, t, h, l] of envData) {
    const obs = await envRepo.save(
      envRepo.create({
        collectionId: c1.id,
        observedAt: daysAgo(d, 14),
        temperature: t,
        humidity: h,
        lightLevel: l,
        notes: t > 22 || h > 60 ? '温湿度偏高，已调整空调设定' : '环境稳定',
        observerId: wang.id,
      }),
    );
    envIds.push(obs.id);
    await audit('ENVIRONMENT', obs.id, 'ENV_OBSERVE', `登记环境观测：${t}℃ / ${h}%RH`, wang, daysAgo(d, 14), {
      temperature: t,
      humidity: h,
    });
  }
  for (let i = 0; i < 5; i++) {
    const obs = await envRepo.save(
      envRepo.create({
        collectionId: c3.id,
        observedAt: daysAgo(6 - i, 11),
        temperature: 19.5 + i * 0.3,
        humidity: 43 + i,
        lightLevel: 120,
        notes: '鎏金修复前期环境基线监测',
        observerId: chen.id,
      }),
    );
    await audit('ENVIRONMENT', obs.id, 'ENV_OBSERVE', `登记环境观测`, chen, daysAgo(6 - i, 11));
  }

  // ---------- 操作日志（青花罐） ----------
  const phases1 = await phaseRepo.find({ where: { planId: p1.id }, order: { sequence: 'ASC' } });
  const op1 = await opRepo.save(
    opRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      phaseId: phases1[0].id,
      title: '表面除尘与清洗',
      description: '使用无尘棉签蘸无水乙醇对裂隙周边进行清洁，清除旧修复残留与污垢，清洗后自然晾干。',
      materialBatchIds: [m3.id],
      operatedAt: daysAgo(34, 15),
      operatorId: li.id,
    }),
  );
  await audit('OPERATION', op1.id, 'OPERATION_LOG', '登记修复操作：表面除尘与清洗', li, daysAgo(34, 15));
  const op2 = await opRepo.save(
    opRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      phaseId: phases1[1].id,
      title: '胎体裂隙骨胶加固',
      description: '按 1:6 温水溶胶，对腹部贯通裂隙分次注入，夹具固定 24 小时；加固后裂隙闭合良好。',
      materialBatchIds: [m1.id],
      operatedAt: daysAgo(26, 16),
      operatorId: li.id,
    }),
  );
  await audit('OPERATION', op2.id, 'OPERATION_LOG', '登记修复操作：胎体裂隙骨胶加固', li, daysAgo(26, 16));
  const op3 = await opRepo.save(
    opRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      phaseId: phases1[2].id,
      title: '缺釉补全与随色',
      description: '口沿磕缺处打底补缺，以石青为主多层随色，封蜡后光泽与原釉面协调，拍照存档。',
      materialBatchIds: [m2.id],
      operatedAt: daysAgo(18, 15),
      operatorId: li.id,
    }),
  );
  await audit('OPERATION', op3.id, 'OPERATION_LOG', '登记修复操作：缺釉补全与随色', li, daysAgo(18, 15));

  // ---------- 复查记录（青花罐） ----------
  const rv = await reviewRepo.save(
    reviewRepo.create({
      collectionId: c1.id,
      planId: p1.id,
      planVersionId: pv1.id,
      reviewDate: dateStr(5),
      newDamageFound: false,
      damageDescription: null,
      conclusion:
        '修复区域结合牢固，随色协调；复查期温湿度保持在 19.5–22.3℃ / 46–61%RH，未发现因修复引发的新损伤。同意结项，转入半年期例行观察。',
      linkedEnvironmentIds: envIds.slice(-4),
      linkedApprovalIds: [a1.id],
      reviewerId: zhang.id,
    }),
  );
  await audit('REVIEW', rv.id, 'REVIEW_CREATE', '登记修复复查：未发现新损伤', zhang, daysAgo(5), {
    planId: p1.id,
    newDamageFound: false,
  });

  // ---------- 完成 ----------
  // 刷新 updatedAt
  await ds.query(`UPDATE restoration_plans SET "updatedAt" = "createdAt" WHERE "updatedAt" IS NULL`);
  console.log('✅ 种子数据完成：3 件藏品、3 版计划（1 已批准 / 2 审批中）、5 轮审批、5 批材料、3 条操作日志、17 条环境观测、1 条复查记录');
  await app.close();
}

main().catch((err) => {
  console.error('种子数据写入失败：', err);
  process.exit(1);
});

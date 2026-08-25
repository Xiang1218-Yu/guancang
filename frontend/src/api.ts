import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !location.pathname.includes('/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export default api;

export const LABELS = {
  role: {
    restorer: '修复师',
    manager: '藏品管理员',
    committee: '学术委员会',
    admin: '系统管理员',
  } as Record<string, string>,
  collectionStatus: {
    archived: '已建档',
    assessing: '状况评估中',
    planning: '计划编制中',
    under_review: '审批中',
    restoring: '修复中',
    completed: '已完成',
  } as Record<string, string>,
  planStatus: {
    draft: '草稿',
    submitted: '待审批',
    returned: '已退回',
    approved: '已通过',
    rejected: '已否决',
    executing: '执行中',
    done: '已完成',
  } as Record<string, string>,
  phaseStatus: {
    pending: '待开始',
    in_progress: '进行中',
    completed: '已完成',
  } as Record<string, string>,
  approvalStatus: {
    pending: '进行中',
    approved: '已通过',
    rejected: '已否决',
    returned: '已退回',
  } as Record<string, string>,
  decision: {
    pending: '待处理',
    approve: '通过',
    reject: '否决',
    return: '退回',
  } as Record<string, string>,
  imageKind: {
    before: '修复前',
    during: '修复中',
    after: '修复后',
    detail: '局部细节',
    damage: '新损伤',
  } as Record<string, string>,
  risk: {
    low: '低',
    medium: '中',
    high: '高',
  } as Record<string, string>,
  severity: {
    low: '轻微',
    medium: '中等',
    high: '严重',
  } as Record<string, string>,
  audit: {
    'collection.create': '建立藏品档案',
    'collection.update': '更新藏品档案',
    'image.upload': '上传检查影像',
    'assessment.create': '登记状况评估',
    'plan.create': '创建修复计划',
    'plan.update': '编辑修复计划',
    'plan.submit': '提交审批',
    'plan.resubmit': '退回后再提交',
    'approval.decision': '审批决定',
    'material.register': '登记材料批次',
    'operation.log': '登记操作日志',
    'env.observation': '登记环境观测',
    'evidence.export': '导出证据链',
  } as Record<string, string>,
};

export function label(kind: keyof typeof LABELS, value?: string): string {
  if (!value) return '-';
  return (LABELS[kind] as Record<string, string>)[value] || value;
}

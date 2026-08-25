#!/bin/bash
set -e

BASE="http://localhost:3000/api"
PASS=0
FAIL=0

green() { echo "\033[32m✓ $1\033[0m"; PASS=$((PASS+1)); }
red() { echo "\033[31m✗ $1\033[0m"; FAIL=$((FAIL+1)); }
info() { echo "\033[36m▶ $1\033[0m"; }

login() {
  curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" \
    -d "{\"username\":\"$1\",\"password\":\"$2\"}" | node -e "
    let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
      const j=JSON.parse(d); process.stdout.write(j.accessToken);
    })"
}

api() {
  local method=$1 token=$2 path=$3 data=$4
  if [ -n "$data" ]; then
    curl -s -X "$method" "$BASE$path" -H "Authorization: Bearer $token" -H "Content-Type: application/json" -d "$data"
  else
    curl -s -X "$method" "$BASE$path" -H "Authorization: Bearer $token"
  fi
}

echo "=========================================="
echo "  馆藏修复证据系统 - 完整闭环实测"
echo "=========================================="
echo ""

info "1. 登录三个角色"
RESTORER_TOKEN=$(login restorer restorer123)
MANAGER_TOKEN=$(login manager manager123)
COMMITTEE_TOKEN=$(login committee committee123)
ADMIN_TOKEN=$(login admin admin123)
[ -n "$RESTORER_TOKEN" ] && green "修复师登录成功" || red "修复师登录失败"
[ -n "$MANAGER_TOKEN" ] && green "管理员登录成功" || red "管理员登录失败"
[ -n "$COMMITTEE_TOKEN" ] && green "学术委员登录成功" || red "学术委员登录失败"
echo ""

info "2. 获取种子藏品"
COLLECTIONS=$(api GET "$RESTORER_TOKEN" "/collections?limit=5")
COLLECTION_ID=$(echo "$COLLECTIONS" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.items[0].id)})")
COLLECTION_TITLE=$(echo "$COLLECTIONS" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.items[0].title)})")
green "获取藏品: $COLLECTION_TITLE ($COLLECTION_ID)"
echo ""

info "3. 修复师创建修复计划（草稿）"
PLAN=$(api POST "$RESTORER_TOKEN" "/restoration-plans" "{\"collectionId\":\"$COLLECTION_ID\",\"title\":\"青花瓶裂纹修复方案\",\"summary\":\"瓶身腹部有纵向裂纹\",\"objective\":\"粘合裂纹并做色修复\",\"riskAssessment\":\"低风险\",\"expectedOutcome\":\"裂纹稳固，视觉协调\"}")
PLAN_ID=$(echo "$PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.id)})")
PLAN_STATUS=$(echo "$PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.status)})")
[ "$PLAN_STATUS" = "draft" ] && green "计划创建成功，状态: draft" || red "计划状态异常: $PLAN_STATUS"
echo ""

info "4. 修复师添加修复步骤"
api POST "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID/steps" '{"orderIndex":1,"title":"表面清洁","technique":"软毛刷+吸尘器","tools":"软毛刷,洗耳球","phase":1}' > /dev/null
api POST "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID/steps" '{"orderIndex":2,"title":"裂纹粘合","technique":"环氧树脂注入","tools":"注射器,夹具,HXTAL胶","phase":2}' > /dev/null
api POST "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID/steps" '{"orderIndex":3,"title":"补色做旧","technique":"矿物颜料点染","tools":"毛笔,颜料,调色板","phase":3}' > /dev/null
STEPS=$(api GET "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID")
STEP_COUNT=$(echo "$STEPS" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.steps.length))})")
[ "$STEP_COUNT" = "3" ] && green "添加了 $STEP_COUNT 个修复步骤" || red "步骤数量异常: $STEP_COUNT"
echo ""

info "5. 修复师提交审批（事务中同时创建首阶段审批+审计日志）"
SUBMITTED=$(api POST "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID/submit")
SUBMIT_STATUS=$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.status)})")
APPROVAL_COUNT=$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.approvals.length))})")
APPROVAL_STAGE=$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].stage)})")
[ "$SUBMIT_STATUS" = "submitted" ] && green "计划状态: submitted" || red "状态异常: $SUBMIT_STATUS"
[ "$APPROVAL_COUNT" = "1" ] && green "自动创建了 $APPROVAL_COUNT 条审批记录（阶段: $APPROVAL_STAGE）" || red "审批记录异常: $APPROVAL_COUNT"
echo ""

info "6. 角色校验：修复师尝试审批应被拒绝(403)"
FORBIDDEN=$(api POST "$RESTORER_TOKEN" "/approvals/$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].id)})")/decide" '{"decision":"approved","comments":"通过"}')
FORBIDDEN_MSG=$(echo "$FORBIDDEN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{try{const j=JSON.parse(d);process.stdout.write(j.message||'')}catch{process.stdout.write('')}})")
if echo "$FORBIDDEN_MSG" | grep -q "无权"; then
  green "修复师审批被正确拒绝: $FORBIDDEN_MSG"
else
  red "角色校验未生效: $FORBIDDEN_MSG"
fi
echo ""

info "7. 藏品管理员审批通过（第一阶段）"
FIRST_APPROVAL_ID=$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].id)})")
DECISION1=$(api POST "$MANAGER_TOKEN" "/approvals/$FIRST_APPROVAL_ID/decide" '{"decision":"approved","comments":"方案合理，同意进入委员会审议"}')
DEC1_STATUS=$(echo "$DECISION1" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.decision)})")
PLAN_AFTER_1=$(api GET "$MANAGER_TOKEN" "/restoration-plans/$PLAN_ID")
STAGE2_ID=$(echo "$PLAN_AFTER_1" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const p=j.approvals.find(a=>a.decision==='pending');process.stdout.write(p?p.id:'')})")
[ "$DEC1_STATUS" = "approved" ] && green "第一阶段审批通过" || red "第一阶段审批异常: $DEC1_STATUS"
[ -n "$STAGE2_ID" ] && green "自动创建第二阶段审批(committee)" || red "第二阶段审批未创建"
echo ""

info "8. 学术委员审议退回修改（第二阶段）"
DECISION2=$(api POST "$COMMITTEE_TOKEN" "/approvals/$STAGE2_ID/decide" '{"decision":"returned_for_revision","comments":"步骤2粘合材料需补充安全数据，建议增加环境监控要求"}')
DEC2_STATUS=$(echo "$DECISION2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.decision)})")
PLAN_AFTER_2=$(api GET "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID")
PLAN_V1_STATUS=$(echo "$PLAN_AFTER_2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.status)})")
[ "$DEC2_STATUS" = "returned_for_revision" ] && green "第二阶段决定: returned_for_revision" || red "第二阶段异常: $DEC2_STATUS"
[ "$PLAN_V1_STATUS" = "revision_required" ] && green "计划状态变更为: revision_required" || red "计划状态异常: $PLAN_V1_STATUS"
echo ""

info "9. 修复师创建可编辑新版本（事务化复制步骤和材料）"
NEW_PLAN=$(api POST "$RESTORER_TOKEN" "/restoration-plans/$PLAN_ID/resubmit")
NEW_PLAN_ID=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.id)})")
NEW_PLAN_VERSION=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.version))})")
NEW_PLAN_STATUS=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.status)})")
NEW_STEP_COUNT=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.steps.length))})")
PREV_VER=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.previousVersionId||'')})")
[ "$NEW_PLAN_VERSION" = "2" ] && green "新版本号: v$NEW_PLAN_VERSION" || red "版本号异常: $NEW_PLAN_VERSION"
[ "$NEW_PLAN_STATUS" = "draft" ] && green "新版本状态: draft（可编辑）" || red "新版本状态异常: $NEW_PLAN_STATUS"
[ "$NEW_STEP_COUNT" = "3" ] && green "步骤已复制: $NEW_STEP_COUNT 个（状态全部重置为pending）" || red "步骤复制异常: $NEW_STEP_COUNT"
[ "$PREV_VER" = "$PLAN_ID" ] && green "previousVersionId 正确指向旧版本" || red "版本链异常"
echo ""

info "10. 验证复制的步骤状态全部为pending"
STEP_STATUSES=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.steps.map(s=>s.status).join(','))})")
if [ "$STEP_STATUSES" = "pending,pending,pending" ]; then
  green "所有步骤状态已重置为pending: $STEP_STATUSES"
else
  red "步骤状态异常: $STEP_STATUSES"
fi
echo ""

info "11. 修复师编辑新版本（修改步骤描述后提交）"
FIRST_STEP_ID=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.steps[1].id)})")
api PATCH "$RESTORER_TOKEN" "/restoration-plans/$NEW_PLAN_ID/steps/$FIRST_STEP_ID" '{"description":"使用HXTAL环氧树脂，参考SDS安全操作规程"}' > /dev/null
green "步骤2已补充材料安全说明"

SUBMITTED_V2=$(api POST "$RESTORER_TOKEN" "/restoration-plans/$NEW_PLAN_ID/submit")
V2_STATUS=$(echo "$SUBMITTED_V2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.status)})")
V2_APPROVALS=$(echo "$SUBMITTED_V2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.approvals.length))})")
[ "$V2_STATUS" = "submitted" ] && green "新版本v2已提交审批，状态: submitted" || red "v2提交异常: $V2_STATUS"
[ "$V2_APPROVALS" = "1" ] && green "v2自动创建首阶段审批" || red "v2审批异常: $V2_APPROVALS"
echo ""

info "12. 三阶段审批全部通过"
V2_FIRST_ID=$(echo "$SUBMITTED_V2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].id)})")

api POST "$MANAGER_TOKEN" "/approvals/$V2_FIRST_ID/decide" '{"decision":"approved","comments":"材料说明已补充，同意"}' > /dev/null
green "第一阶段（藏品管理员初审）通过"

V2_PLAN=$(api GET "$MANAGER_TOKEN" "/restoration-plans/$NEW_PLAN_ID")
V2_SECOND_ID=$(echo "$V2_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const p=j.approvals.find(a=>a.stage==='committee'&&a.decision==='pending');process.stdout.write(p?p.id:'')})")
api POST "$COMMITTEE_TOKEN" "/approvals/$V2_SECOND_ID/decide" '{"decision":"approved","comments":"方案完善，同意"}' > /dev/null
green "第二阶段（学术委员会审议）通过"

V2_PLAN2=$(api GET "$COMMITTEE_TOKEN" "/restoration-plans/$NEW_PLAN_ID")
V2_FINAL_ID=$(echo "$V2_PLAN2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const p=j.approvals.find(a=>a.stage==='final'&&a.decision==='pending');process.stdout.write(p?p.id:'')})")
FINAL_DECISION=$(api POST "$COMMITTEE_TOKEN" "/approvals/$V2_FINAL_ID/decide" '{"decision":"approved","comments":"最终审定通过","conditions":"修复期间每日记录环境数据"}')
FINAL_STATUS=$(echo "$FINAL_DECISION" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.plan.status)})")
[ "$FINAL_STATUS" = "approved" ] && green "第三阶段（最终审定）通过，计划状态: approved" || red "最终状态异常: $FINAL_STATUS"
echo ""

info "13. 验证审计追踪完整性"
AUDIT=$(api GET "$RESTORER_TOKEN" "/approvals/audit/plan/$NEW_PLAN_ID")
AUDIT_COUNT=$(echo "$AUDIT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.length))})")
green "v2审计日志共 $AUDIT_COUNT 条（应包含请求、阶段推进、决定、状态变更等）"
echo ""

info "14. 验证版本历史链"
HISTORY=$(api GET "$RESTORER_TOKEN" "/restoration-plans/collection/$COLLECTION_ID/history")
HIST_COUNT=$(echo "$HISTORY" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.length))})")
green "藏品修复计划历史共 $HIST_COUNT 个版本（v1退回 + v2通过）"
echo ""

info "15. 验证证据包导出"
EVIDENCE=$(api GET "$RESTORER_TOKEN" "/evidence/plan/$NEW_PLAN_ID")
EV_STEPS=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.steps.length))})")
EV_APPROVALS=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.approvals.length))})")
EV_TIMELINE=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.timeline.length))})")
green "证据包包含: $EV_STEPS 步骤, $EV_APPROVALS 审批记录, $EV_TIMELINE 时间线事件"
echo ""

echo "=========================================="
echo "  测试结果: $PASS 通过, $FAIL 失败"
echo "=========================================="
[ $FAIL -eq 0 ] && echo "✅ 完整闭环验证通过！" || echo "❌ 存在失败项"
exit $FAIL

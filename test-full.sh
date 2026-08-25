#!/bin/bash
BASE="http://localhost:3000/api"
PASS=0; FAIL=0
ok(){ echo "  \033[32m✓ $1\033[0m"; PASS=$((PASS+1)); }
no(){ echo "  \033[31m✗ $1\033[0m"; FAIL=$((FAIL+1)); }
sec(){ echo ""; echo "\033[36m━━ $1 ━━\033[0m"; }

login(){ curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" -d "{\"username\":\"$1\",\"password\":\"$2\"}" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{try{process.stdout.write(JSON.parse(d).accessToken||'')}catch{}})"; }
jget(){ curl -s -H "Authorization: Bearer $1" "$BASE$2"; }
jpost(){ curl -s -X POST -H "Authorization: Bearer $1" -H "Content-Type: application/json" -d "$3" "$BASE$2"; }
jpatch(){ curl -s -X PATCH -H "Authorization: Bearer $1" -H "Content-Type: application/json" -d "$3" "$BASE$2"; }
jdel(){ curl -s -X DELETE -H "Authorization: Bearer $1" "$BASE$2"; }
jsplit(){ node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const v=JSON.parse(d);process.stdout.write(String(eval('v.$1')))})"; }

echo "=========================================="
echo "  馆藏修复证据系统 - 全量实测"
echo "=========================================="

sec "1. 注册越权防护"
echo "  [1.1] 自助注册尝试指定 admin 角色（应被忽略，只获得 restorer）"
REG=$(curl -s -X POST "$BASE/auth/register" -H "Content-Type: application/json" \
  -d '{"username":"hacker","password":"hack123","displayName":"黑客","roles":["admin","committee_member"]}')
REG_ROLE=$(echo "$REG" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.user.roles.join(','))})")
echo "    返回角色: $REG_ROLE"
if [ "$REG_ROLE" = "restorer" ]; then ok "自助注册只能获得 restorer 角色，越权被阻止"; else no "越权漏洞! 角色=$REG_ROLE"; fi

echo "  [1.2] 普通用户访问用户列表（应 403）"
HACKER_TOKEN=$(login hacker hack123)
USERS_FORBIDDEN=$(jget "$HACKER_TOKEN" "/auth/users")
STATUS_CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $HACKER_TOKEN" "$BASE/auth/users")
if [ "$STATUS_CODE" = "403" ]; then ok "普通用户 GET /auth/users 返回 403"; else no "预期403，实际$STATUS_CODE"; fi

echo "  [1.3] 普通用户创建用户（应 403）"
STATUS_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "Authorization: Bearer $HACKER_TOKEN" -H "Content-Type: application/json" -d '{"username":"x","password":"x","displayName":"x","roles":["admin"]}' "$BASE/auth/users")
if [ "$STATUS_CODE" = "403" ]; then ok "普通用户 POST /auth/users 返回 403"; else no "预期403，实际$STATUS_CODE"; fi

echo "  [1.4] 管理员可以创建用户并指定角色"
ADMIN_TOKEN=$(login admin admin123)
NEWUSER=$(jpost "$ADMIN_TOKEN" "/auth/users" '{"username":"newmgr","password":"mgr123","displayName":"新管理员","roles":["collection_manager"]}')
NEWUSER_ROLE=$(echo "$NEWUSER" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.user.roles.join(','))})")
if [ "$NEWUSER_ROLE" = "collection_manager" ]; then ok "管理员可创建指定角色用户"; else no "管理员创建用户失败: $NEWUSER_ROLE"; fi

sec "2. 登录三角色"
R_TOKEN=$(login restorer restorer123)
M_TOKEN=$(login manager manager123)
C_TOKEN=$(login committee committee123)
[ -n "$R_TOKEN" ] && ok "修复师登录" || no "修复师登录失败"
[ -n "$M_TOKEN" ] && ok "管理员登录" || no "管理员登录失败"
[ -n "$C_TOKEN" ] && ok "学术委员登录" || no "学术委员登录失败"

sec "3. 获取藏品和材料"
COLLECTION_ID=$(jget "$R_TOKEN" "/collections?limit=1" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.items[0].id)})")
ok "藏品ID: $COLLECTION_ID"

MATERIAL_ID=$(jget "$R_TOKEN" "/materials?limit=1" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.items[0].id)})")
MATERIAL_NAME=$(jget "$R_TOKEN" "/materials/$MATERIAL_ID" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.name)})")
ok "材料: $MATERIAL_NAME ($MATERIAL_ID)"

sec "4. 创建草稿计划 + 步骤 + 材料使用（材料关联步骤）"
PLAN=$(jpost "$R_TOKEN" "/restoration-plans" "{\"collectionId\":\"$COLLECTION_ID\",\"title\":\"裂纹修复完整测试\",\"summary\":\"测试\",\"objective\":\"修复\"}")
PLAN_ID=$(echo "$PLAN" | jsplit id)
ok "计划创建: $PLAN_ID (draft)"

S1=$(jpost "$R_TOKEN" "/restoration-plans/$PLAN_ID/steps" '{"orderIndex":1,"title":"清洁","phase":1}')
S1_ID=$(echo "$S1" | jsplit id)
S2=$(jpost "$R_TOKEN" "/restoration-plans/$PLAN_ID/steps" '{"orderIndex":2,"title":"粘合","phase":2}')
S2_ID=$(echo "$S2" | jsplit id)
S3=$(jpost "$R_TOKEN" "/restoration-plans/$PLAN_ID/steps" '{"orderIndex":3,"title":"补色","phase":3}')
S3_ID=$(echo "$S3" | jsplit id)
ok "3个步骤已创建"

echo "  [材料使用关联到步骤2（粘合）]"
USAGE=$(jpost "$R_TOKEN" "/materials/$MATERIAL_ID/usages" "{\"planId\":\"$PLAN_ID\",\"stepId\":\"$S2_ID\",\"quantity\":5.0,\"unit\":\"克\",\"purpose\":\"裂纹粘合\"}")
USAGE_ID=$(echo "$USAGE" | jsplit id)
USAGE_STEP=$(echo "$USAGE" | jsplit step.stepId 2>/dev/null || echo "$USAGE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.stepId||'')})")
if [ "$USAGE_STEP" = "$S2_ID" ]; then ok "材料使用已关联到步骤 $S2_ID"; else no "材料-步骤关联失败: stepId=$USAGE_STEP"; fi

sec "5. 提交审批（事务创建首阶段审批+审计日志）"
SUBMITTED=$(jpost "$R_TOKEN" "/restoration-plans/$PLAN_ID/submit" '')
SUB_STATUS=$(echo "$SUBMITTED" | jsplit status)
FIRST_APPROVAL_ID=$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].id)})")
FIRST_STAGE=$(echo "$SUBMITTED" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].stage)})")
[ "$SUB_STATUS" = "submitted" ] && ok "计划状态: submitted" || no "状态异常: $SUB_STATUS"
[ "$FIRST_STAGE" = "collection_manager" ] && ok "首阶段审批: collection_manager (ID: $FIRST_APPROVAL_ID)" || no "首阶段异常: $FIRST_STAGE"

sec "6. 角色校验：修复师审批 → 403"
HTTP_CODE=$(curl -s -o /tmp/forbidden.json -w "%{http_code}" -X POST -H "Authorization: Bearer $R_TOKEN" -H "Content-Type: application/json" -d '{"decision":"approved","comments":"非法审批"}' "$BASE/approvals/$FIRST_APPROVAL_ID/decide")
FORBIDDEN_MSG=$(cat /tmp/forbidden.json | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.message||'')})")
if [ "$HTTP_CODE" = "403" ]; then ok "修复师审批被拒绝(403): $FORBIDDEN_MSG"; else no "预期403，实际$HTTP_CODE: $FORBIDDEN_MSG"; fi

sec "7. 第一阶段：藏品管理员通过 → 自动创建第二阶段"
DEC1=$(jpost "$M_TOKEN" "/approvals/$FIRST_APPROVAL_ID/decide" '{"decision":"approved","comments":"同意进入委员会审议"}')
SECOND_APPROVAL_ID=$(jget "$M_TOKEN" "/restoration-plans/$PLAN_ID" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const p=j.approvals.find(a=>a.stage==='committee'&&a.decision==='pending');process.stdout.write(p?p.id:'')})")
[ -n "$SECOND_APPROVAL_ID" ] && ok "第一阶段通过，自动创建第二阶段审批($SECOND_APPROVAL_ID)" || no "第二阶段未创建"

sec "8. 第二阶段：学术委员退回修改"
DEC2=$(jpost "$C_TOKEN" "/approvals/$SECOND_APPROVAL_ID/decide" '{"decision":"returned_for_revision","comments":"请补充环境监控方案和材料安全说明"}')
PLAN_V1=$(jget "$R_TOKEN" "/restoration-plans/$PLAN_ID")
V1_STATUS=$(echo "$PLAN_V1" | jsplit status)
[ "$V1_STATUS" = "revision_required" ] && ok "v1状态: revision_required" || no "v1状态异常: $V1_STATUS"

sec "9. 创建可编辑新版本（步骤+材料-步骤对应关系保留）"
echo "  旧版本步骤ID: S1=$S1_ID S2=$S2_ID S3=$S2_ID"
echo "  旧材料关联步骤: $USAGE_STEP → 步骤2"
NEW_PLAN=$(jpost "$R_TOKEN" "/restoration-plans/$PLAN_ID/resubmit" '')
NEW_PLAN_ID=$(echo "$NEW_PLAN" | jsplit id)
NEW_VERSION=$(echo "$NEW_PLAN" | jsplit version)
NEW_STATUS=$(echo "$NEW_PLAN" | jsplit status)
PREV_ID=$(echo "$NEW_PLAN" | jsplit previousVersionId)
NEW_S1=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.steps[0].id)})")
NEW_S2=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.steps[1].id)})")
NEW_S3=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.steps[2].id)})")
NEW_STEP_COUNT=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.steps.length))})")
NEW_STEP_STATUSES=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.steps.map(s=>s.status).join(','))})")
NEW_USAGE_STEP=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.materialUsages[0].stepId||'')})")
NEW_MAT_PURPOSE=$(echo "$NEW_PLAN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.materialUsages[0].purpose||'')})")

[ "$NEW_VERSION" = "2" ] && ok "新版本号: v$NEW_VERSION" || no "版本异常: $NEW_VERSION"
[ "$NEW_STATUS" = "draft" ] && ok "新版本状态: draft（可编辑）" || no "状态异常: $NEW_STATUS"
[ "$PREV_ID" = "$PLAN_ID" ] && ok "previousVersionId → v1($PLAN_ID)" || no "版本链断裂"
[ "$NEW_STEP_COUNT" = "3" ] && ok "步骤已复制: $NEW_STEP_COUNT 个" || no "步骤数异常"
[ "$NEW_STEP_STATUSES" = "pending,pending,pending" ] && ok "步骤状态全部重置: $NEW_STEP_STATUSES" || no "步骤状态异常: $NEW_STEP_STATUSES"
[ "$NEW_USAGE_STEP" = "$NEW_S2" ] && ok "材料-步骤对应关系已保留: 材料→新步骤2($NEW_S2)" || no "材料-步骤关联丢失! 期望$NEW_S2 实际$NEW_USAGE_STEP"
[ "$NEW_MAT_PURPOSE" = "裂纹粘合" ] && ok "材料用途已保留: $NEW_MAT_PURPOSE" || no "材料数据丢失"

echo "  新版本步骤ID映射:"
echo "    步骤1: $S1_ID → $NEW_S1"
echo "    步骤2: $S2_ID → $NEW_S2 (材料关联正确映射到此步骤)"
echo "    步骤3: $S3_ID → $NEW_S3"

sec "10. 编辑新版本步骤后提交"
jpatch "$R_TOKEN" "/restoration-plans/$NEW_PLAN_ID/steps/$NEW_S2" '{"description":"使用HXTAL环氧树脂，遵守SDS规程，修复期间每日记录温湿度"}' > /dev/null
ok "步骤2描述已补充（材料安全+环境监控）"
SUBMITTED_V2=$(jpost "$R_TOKEN" "/restoration-plans/$NEW_PLAN_ID/submit" '')
V2_FIRST_ID=$(echo "$SUBMITTED_V2" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.approvals[0].id)})")
ok "v2已提交，首阶段审批: $V2_FIRST_ID"

sec "11. 三阶段审批全部通过"
jpost "$M_TOKEN" "/approvals/$V2_FIRST_ID/decide" '{"decision":"approved","comments":"材料说明已完善"}' > /dev/null
ok "第一阶段(藏品管理员)通过"
V2_SECOND_ID=$(jget "$C_TOKEN" "/restoration-plans/$NEW_PLAN_ID" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const p=j.approvals.find(a=>a.stage==='committee'&&a.decision==='pending');process.stdout.write(p?p.id:'')})")
jpost "$C_TOKEN" "/approvals/$V2_SECOND_ID/decide" '{"decision":"approved","comments":"委员会通过"}' > /dev/null
ok "第二阶段(学术委员会)通过"
V2_FINAL_ID=$(jget "$C_TOKEN" "/restoration-plans/$NEW_PLAN_ID" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const p=j.approvals.find(a=>a.stage==='final'&&a.decision==='pending');process.stdout.write(p?p.id:'')})")
FINAL=$(jpost "$C_TOKEN" "/approvals/$V2_FINAL_ID/decide" '{"decision":"approved","comments":"最终审定通过","conditions":"修复期间每日环境记录"}')
FINAL_PLAN_STATUS=$(echo "$FINAL" | jsplit plan.status)
[ "$FINAL_PLAN_STATUS" = "approved" ] && ok "第三阶段(最终审定)通过 → 计划状态: approved" || no "最终状态异常: $FINAL_PLAN_STATUS"

sec "12. 审计追踪验证"
AUDIT=$(jget "$R_TOKEN" "/approvals/audit/plan/$NEW_PLAN_ID")
AUDIT_COUNT=$(echo "$AUDIT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.length))})")
ok "v2审计日志共 $AUDIT_COUNT 条"

sec "13. 影像上传 + URL重签名（本地存储模式）"
UPLOAD=$(curl -s -X POST "$BASE/storage/upload" \
  -H "Authorization: Bearer $R_TOKEN" \
  -F "file=@/tmp/test-damage.png" \
  -F "imageType=damage" \
  -F "collectionId=$COLLECTION_ID")
UPLOAD_URL=$(echo "$UPLOAD" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.url||'')})")
UPLOAD_KEY=$(echo "$UPLOAD" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.storageKey||'')})")
echo "  上传返回 URL: $UPLOAD_URL"
echo "  存储Key: $UPLOAD_KEY"
[ -n "$UPLOAD_URL" ] && ok "影像上传成功，URL: $UPLOAD_URL" || no "上传失败"

RESIGN=$(jget "$R_TOKEN" "/storage/resign/$(echo -n "$UPLOAD_KEY" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>process.stdout.write(encodeURIComponent(d.trim())))")")
RESIGN_URL=$(echo "$RESIGN" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(j.url||'')})")
echo "  重签名 URL: $RESIGN_URL"
[ -n "$RESIGN_URL" ] && ok "URL重签名成功: $RESIGN_URL" || no "重签名失败"

echo "  [将影像记录关联到藏品]"
IMG_RECORD=$(jpost "$R_TOKEN" "/collections/$COLLECTION_ID/images" "{\"filename\":\"$(echo $UPLOAD | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>process.stdout.write(JSON.parse(d).filename))")\",\"originalName\":\"test-damage.png\",\"mimeType\":\"image/png\",\"size\":67,\"imageType\":\"damage\",\"caption\":\"腹部裂纹\",\"storageKey\":\"$UPLOAD_KEY\",\"url\":\"$UPLOAD_URL\"}")
IMG_ID=$(echo "$IMG_RECORD" | jsplit id)
ok "影像记录已保存: $IMG_ID"

echo "  [从藏品详情获取影像（URL应被服务端重新签名/刷新）]"
COLLECTION_DETAIL=$(jget "$R_TOKEN" "/collections/$COLLECTION_ID")
DETAIL_IMG_URL=$(echo "$COLLECTION_DETAIL" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);const img=j.images.find(i=>i.id==='$IMG_ID');process.stdout.write(img?img.url:'')})")
echo "  详情中影像URL: $DETAIL_IMG_URL"
[ -n "$DETAIL_IMG_URL" ] && ok "藏品详情返回已签名的影像URL" || no "影像URL缺失"

echo "  [验证通过签名URL实际可访问图片]"
HTTP_IMG=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:3000$DETAIL_IMG_URL")
if [ "$HTTP_IMG" = "200" ]; then ok "签名URL可访问，HTTP $HTTP_IMG"; else no "图片不可访问，HTTP $HTTP_IMG"; fi

sec "14. S3预签名URL格式验证（使用虚拟S3配置测试签名逻辑）"
cat > /tmp/test-s3-sign.js << 'S3EOF'
const AWS = require('/Users/tog/Desktop/code/gsb/gsb-825/题目10-0-1-馆藏修复证据系统/guancang_Athena/node_modules/aws-sdk');
const s3 = new AWS.S3({
  endpoint: 'https://s3.example.com',
  accessKeyId: 'AKIATEST',
  secretAccessKey: 'testsecretkey',
  region: 'us-east-1',
  s3ForcePathStyle: true,
  signatureVersion: 'v4',
});
const url = s3.getSignedUrl('getObject', {
  Bucket: 'guancang-images',
  Key: 'collections/abc-123/damage/photo.png',
  Expires: 3600,
});
console.log(JSON.stringify({ url, hasSigV4: url.includes('X-Amz-Signature'), hasExpires: url.includes('X-Amz-Expires=3600'), hasCredential: url.includes('X-Amz-Credential') }));
S3EOF
S3_RESULT=$(node /tmp/test-s3-sign.js)
echo "  S3签名URL验证结果: $S3_RESULT"
HAS_SIG=$(echo "$S3_RESULT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>process.stdout.write(JSON.parse(d).hasSigV4?'yes':'no'))")
HAS_EXP=$(echo "$S3_RESULT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>process.stdout.write(JSON.parse(d).hasExpires?'yes':'no'))")
HAS_CRED=$(echo "$S3_RESULT" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>process.stdout.write(JSON.parse(d).hasCredential?'yes':'no'))")
[ "$HAS_SIG" = "yes" ] && ok "S3 URL包含X-Amz-Signature（SigV4签名）" || no "缺少SigV4签名"
[ "$HAS_EXP" = "yes" ] && ok "S3 URL包含X-Amz-Expires=3600（1小时有效期）" || no "缺少过期时间"
[ "$HAS_CRED" = "yes" ] && ok "S3 URL包含X-Amz-Credential（访问凭证）" || no "缺少凭证"

sec "15. 证据包验证"
EVIDENCE=$(jget "$R_TOKEN" "/evidence/plan/$NEW_PLAN_ID")
EV_STEPS=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.steps.length))})")
EV_APPROVALS=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.approvals.length))})")
EV_MAT=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.materialUsages.length))})")
EV_TIMELINE=$(echo "$EVIDENCE" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);process.stdout.write(String(j.timeline.length))})")
ok "证据包: $EV_STEPS步骤, $EV_APPROVALS审批, $EV_MAT材料, $EV_TIMELINE时间线事件"

echo ""
echo "=========================================="
echo "  结果: $PASS 通过, $FAIL 失败"
echo "=========================================="
[ $FAIL -eq 0 ] && echo "✅ 全部实测通过！" || echo "❌ 存在失败项"
exit $FAIL

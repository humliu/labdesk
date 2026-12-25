import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
const output = path.resolve(here, '../../docs/diagrams')
await mkdir(output, { recursive: true })
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

const C = {
  navy: '#102a43', ink: '#17384f', text: '#3d566b', muted: '#70859a', line: '#b8c8d6',
  teal: '#0f8d82', tealSoft: '#e6f6f2', blue: '#3978d4', blueSoft: '#eaf2fc',
  amber: '#d88619', amberSoft: '#fff3df', rose: '#d55363', roseSoft: '#ffedf0',
  violet: '#7159c9', violetSoft: '#f0edfc', gray: '#eef3f7', white: '#ffffff',
}

function wrap(title, subtitle, width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="8" flood-color="#15344c" flood-opacity=".10"/></filter>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#527187"/></marker>
    <marker id="arrowTeal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${C.teal}"/></marker>
    <marker id="arrowRose" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${C.rose}"/></marker>
  </defs>
  <style>
    text { font-family: "Microsoft YaHei", "Segoe UI", sans-serif; }
    .title { font-size: 34px; font-weight: 700; fill: ${C.navy}; }
    .subtitle { font-size: 16px; fill: ${C.muted}; }
    .label { font-size: 17px; font-weight: 700; fill: ${C.ink}; }
    .body { font-size: 15px; fill: ${C.text}; }
    .small { font-size: 13px; fill: ${C.muted}; }
    .white { fill: white; }
    .center { text-anchor: middle; }
  </style>
  <rect width="${width}" height="${height}" fill="#f6f8fb"/>
  <circle cx="${width - 70}" cy="48" r="140" fill="#e8f5f3" opacity=".62"/>
  <circle cx="${width - 20}" cy="35" r="82" fill="none" stroke="#d2e9e5" stroke-width="2"/>
  <text x="64" y="62" class="title">${title}</text>
  <text x="66" y="93" class="subtitle">${subtitle}</text>
  ${body}
</svg>`
}

const rect = (x, y, w, h, fill = C.white, stroke = '#d8e2eb', rx = 18, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" ${extra}/>`
const text = (x, y, value, cls = 'body', extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${value}</text>`
const center = (x, y, value, cls = 'body', extra = '') => text(x, y, value, cls, `text-anchor="middle" ${extra}`)
const arrow = (d, color = '#527187', marker = 'arrow', width = 2.4, dash = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#${marker})" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`
const line = (d, color = '#527187', width = 2.4, dash = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`
const badge = (x, y, w, label, fill, color = 'white') => `${rect(x, y, w, 30, fill, 'none', 15)}${center(x + w / 2, y + 20, label, '', `font-size="13" font-weight="700" fill="${color}"`)}`

const architecture = wrap('LabDesk 系统总体架构', '前后端分离 · RESTful API · JWT 无状态认证 · Spring Data JPA', 1600, 920, `
  ${rect(55, 130, 380, 700, '#edf9f6', '#c9e7e1')}
  ${text(84, 171, '前端展示层', 'label', 'font-size="20"')}
  ${text(84, 199, 'React 19 · JavaScript · Vite', 'small')}
  ${rect(85, 226, 320, 112)}${text(108, 260, '浏览器交互界面', 'label')}${text(108, 290, '登录 · 总览 · 设备 · 预约 · 工单', 'body')}${text(108, 316, 'React 页面与可复用组件', 'small')}
  ${rect(85, 366, 320, 92)}${text(108, 400, '路由与登录态', 'label')}${text(108, 430, 'React Router · Auth Context', 'body')}
  ${rect(85, 486, 320, 112)}${text(108, 520, '统一 API 客户端', 'label')}${text(108, 550, 'fetch 封装 · Bearer Token', 'body')}${text(108, 576, '错误码与 401 会话失效处理', 'small')}
  ${rect(85, 626, 320, 105)}${text(108, 660, '界面规范', 'label')}${text(108, 690, '响应式桌面布局 · 状态可视化', 'body')}${text(108, 714, '表单校验 · 操作反馈', 'small')}
  ${badge(87, 772, 312, 'JavaScript + React  ·  不引入第二套前端框架', '#dff1ed', '#147e75')}

  ${rect(510, 130, 680, 700, '#edf4fc', '#cbdcf2')}
  ${text(540, 171, '后端业务层', 'label', 'font-size="20"')}
  ${text(540, 199, 'Spring Boot 4.2.1 · Java 21 目标版本 · Spring MVC', 'small')}
  ${rect(555, 225, 590, 96, '#fff7e8', '#eed8ad')}
  ${text(580, 258, 'Spring Security 资源服务器', 'label')}${text(580, 286, 'JWT 验签 · 登录状态 · 401 / 403 统一响应', 'body')}${text(580, 307, '@PreAuthorize 方法级角色校验', 'small')}
  ${arrow('M850 321 V351', '#9b7b43')}
  ${rect(555, 354, 590, 88)}
  ${text(580, 387, 'Controller 接口层', 'label')}${text(580, 417, 'Auth · Equipment · Reservation · WorkOrder · Admin · Dashboard', 'small')}
  ${arrow('M850 442 V472')}
  ${rect(555, 475, 590, 102)}
  ${text(580, 508, 'Service 业务层', 'label')}${text(580, 537, '预约状态机 · 设备级事务锁 · 工单联动 · 统计聚合', 'body')}${text(580, 561, 'JWT 签发 · 角色边界 · 数据校验 · 审计记录', 'small')}
  ${arrow('M850 577 V607')}
  ${rect(555, 610, 590, 94)}
  ${text(580, 644, 'Repository 数据访问层', 'label')}${text(580, 675, 'Spring Data JPA · Hibernate 7 · JPQL · 悲观行锁', 'body')}
  ${badge(565, 742, 250, '统一 ApiResponse&lt;T&gt; 返回格式', '#dce9fa', '#2f67ad')}
  ${badge(830, 742, 300, '全局异常处理 · Bean Validation', '#dce9fa', '#2f67ad')}

  ${rect(1225, 130, 320, 700, '#fff6e8', '#f0d8b3')}
  ${text(1255, 171, '数据与持久化', 'label', 'font-size="20"')}
  ${text(1255, 199, 'MySQL 8.0.45 · utf8mb4', 'small')}
  ${rect(1255, 228, 260, 70)}${text(1278, 259, 'users / user_roles', 'label')}${text(1278, 282, '账号、BCrypt 密码、角色', 'small')}
  ${rect(1255, 314, 260, 70)}${text(1278, 345, 'equipment / categories', 'label')}${text(1278, 368, '资产台账、分类、设备状态', 'small')}
  ${rect(1255, 400, 260, 70)}${text(1278, 431, 'reservations', 'label')}${text(1278, 454, '时段、状态、审批与归还', 'small')}
  ${rect(1255, 486, 260, 70)}${text(1278, 517, 'work_orders', 'label')}${text(1278, 540, '报修、维修、处理结果', 'small')}
  ${rect(1255, 572, 260, 70)}${text(1278, 603, 'audit_logs', 'label')}${text(1278, 626, '关键动作、主体、对象、时间', 'small')}
  ${rect(1255, 680, 260, 104, '#fffaf0', '#ecd8b7', 13)}
  ${center(1385, 711, '一致性保障', '', 'font-size="16" font-weight="700" fill="#8f5b17"')}
  ${center(1385, 740, 'InnoDB 事务 · READ COMMITTED', 'small')}
  ${center(1385, 763, 'equipment 行级 PESSIMISTIC_WRITE', 'small')}

  ${arrow('M410 274 H505', C.teal, 'arrowTeal', 3)}
  ${center(458, 258, 'REST / JSON', '', 'font-size="13" font-weight="700" fill="#0d7f76"')}
  ${center(458, 300, 'Bearer JWT', '', 'font-size="13" fill="#527187"')}
  ${arrow('M1195 348 H1220', '#b27a29', 'arrow', 3)}
  ${rect(405, 292, 110, 0)}
  ${center(1207, 334, 'JPA', '', 'font-size="12" fill="#8b6429"')}
  ${text(64, 878, '部署形态：浏览器运行 React 单页应用；前端通过 HTTP 调用 Spring Boot；后端独占数据库访问，不向浏览器暴露数据库凭据。', 'body')}
`)

const modules = wrap('LabDesk 功能模块图', '面向学生、设备管理员、系统管理员三类角色的实验室设备协同平台', 1600, 930, `
  ${rect(665, 122, 270, 78, C.navy, C.navy, 22, 'filter="url(#shadow)"')}
  ${center(800, 156, 'LabDesk 设备协同平台', '', 'font-size="21" font-weight="700" fill="white"')}
  ${center(800, 182, '角色权限贯穿全部业务模块', '', 'font-size="13" fill="#a9c4d3"')}
  ${line('M800 200 V232 H215 V264', '#7fa2b4', 2.3)}${line('M800 232 H585 V264', '#7fa2b4')}${line('M800 232 V264', '#7fa2b4')}${line('M800 232 H1015 V264', '#7fa2b4')}${line('M800 232 H1385 V264', '#7fa2b4')}
  ${line('M800 232 V600 H370 V620', '#7fa2b4', 2.3)}${line('M800 600 V620', '#7fa2b4')}${line('M800 600 H1265 V620', '#7fa2b4')}

  ${rect(70, 270, 290, 300, C.tealSoft, '#bfe2dc', 20)}${badge(92, 290, 78, 'M01', C.teal)}
  ${text(188, 311, '认证与授权', 'label', 'font-size="20"')}
  ${text(94, 362, '① 用户名密码登录', 'body')}${text(94, 398, '② JWT 签发与验签', 'body')}${text(94, 434, '③ 账号启用 / 停用校验', 'body')}${text(94, 470, '④ 三角色方法级授权', 'body')}${text(94, 506, '⑤ 统一 401 / 403 响应', 'body')}
  ${center(215, 548, 'Spring Security · BCrypt · HS256', '', 'font-size="12" fill="#147e75"')}

  ${rect(440, 270, 290, 300, C.blueSoft, '#c4d9f4', 20)}${badge(462, 290, 78, 'M02', C.blue)}
  ${text(558, 311, '设备资源管理', 'label', 'font-size="20"')}
  ${text(464, 362, '① 设备分类与台账', 'body')}${text(464, 398, '② 品牌、位置、说明维护', 'body')}${text(464, 434, '③ 可预约 / 维修 / 停用', 'body')}${text(464, 470, '④ 日期与半小时时段查询', 'body')}${text(464, 506, '⑤ 单设备最长时长限制', 'body')}
  ${center(585, 548, '资产编号唯一 · 维修状态联动', '', 'font-size="12" fill="#2f67ad"')}

  ${rect(810, 270, 290, 300, C.amberSoft, '#efd8b4', 20)}${badge(832, 290, 78, 'M03', C.amber)}
  ${text(928, 311, '预约业务管理', 'label', 'font-size="20"')}
  ${text(834, 362, '① 提交预约与时段选择', 'body')}${text(834, 398, '② 管理员批准 / 驳回', 'body')}${text(834, 434, '③ 申请人取消预约', 'body')}${text(834, 470, '④ 领用、归还与逾期识别', 'body')}${text(834, 506, '⑤ 超时未领用标记失约', 'body')}
  ${center(955, 548, '设备行锁 · 事务内冲突复检', '', 'font-size="12" fill="#9a6418"')}

  ${rect(1180, 270, 290, 300, C.roseSoft, '#f3cbd2', 20)}${badge(1202, 290, 78, 'M04', C.rose)}
  ${text(1298, 311, '故障维修工单', 'label', 'font-size="20"')}
  ${text(1204, 362, '① 用户按设备提交报修', 'body')}${text(1204, 398, '② 优先级与故障现象', 'body')}${text(1204, 434, '③ 管理员受理并开始维修', 'body')}${text(1204, 470, '④ 设备自动停止预约', 'body')}${text(1204, 506, '⑤ 填写结果并恢复可用', 'body')}
  ${center(1325, 548, 'OPEN → IN_PROGRESS → RESOLVED', '', 'font-size="12" fill="#a33f50"')}

  ${rect(185, 620, 300, 235, C.violetSoft, '#d7d0f3', 20)}${badge(207, 640, 78, 'M05', C.violet)}
  ${text(303, 661, '运行统计看板', 'label', 'font-size="20"')}
  ${text(209, 714, '① 设备总量 / 可用 / 维修', 'body')}${text(209, 754, '② 待审批、借用与逾期', 'body')}${text(209, 794, '③ 近 7 日预约趋势', 'body')}${text(209, 834, '④ 近 30 日热门设备与分类', 'body')}

  ${rect(650, 620, 300, 235, C.gray, '#d5e0e9', 20)}${badge(672, 640, 78, 'M06', '#536d82')}
  ${text(768, 661, '用户与权限管理', 'label', 'font-size="20"')}
  ${text(674, 714, '① 创建账号与初始密码', 'body')}${text(674, 754, '② 显示名称、院系、邮箱', 'body')}${text(674, 794, '③ 多角色分配与启停', 'body')}${text(674, 834, '④ 重置密码与自我保护', 'body')}

  ${rect(1115, 620, 300, 235, '#e8f5f2', '#c8e3dc', 20)}${badge(1137, 640, 78, 'M07', '#188579')}
  ${text(1233, 661, '操作审计日志', 'label', 'font-size="20"')}
  ${text(1139, 714, '① 登录与用户管理留痕', 'body')}${text(1139, 754, '② 设备、预约、工单动作', 'body')}${text(1139, 794, '③ 操作人、对象、详情、时间', 'body')}${text(1139, 834, '④ 按时间倒序分页查询', 'body')}

  ${badge(66, 883, 420, '普通用户：M01 M02查询 M03申请 M04报修 M05', '#e8eff5', '#45647b')}
  ${badge(505, 883, 470, '设备管理员：M01 M02 M03 M04 M05 · 业务审批与运维处置', '#dff3ee', '#147e75')}
  ${badge(995, 883, 520, '系统管理员：全部业务权限 + M06 用户权限 + M07 操作审计', '#ece9fa', '#654eb2')}
`)

const _reservationFlowDraft = wrap('核心业务流程一：设备预约、领用与归还', '围绕 Reservation 状态机处理申请、审批、取消、领用、归还与失约', 1700, 990, `
  ${rect(55, 125, 1590, 64, '#edf4fa', '#d6e4f0', 14)}${text(82, 164, '提交规则', 'label')}
  ${text(190, 150, '同一天 08:00–22:00 · 以 30 分钟为单位 · 最短 30 分钟 · 最长取 min(设备上限, 240 分钟) · 仅可预约未来 14 天内', 'body')}
  ${text(190, 174, 'READ COMMITTED 事务 → PESSIMISTIC_WRITE 锁定 equipment 行 → 查询 PENDING / APPROVED / CHECKED_OUT 是否重叠 → 插入 PENDING', 'small')}

  ${rect(62, 250, 180, 76, C.navy, C.navy, 38)}${center(152, 296, '开始', '', 'font-size="18" font-weight="700" fill="white"')}
  ${arrow('M242 288 H300', C.teal, 'arrowTeal')}
  ${rect(305, 238, 270, 100, '#eef8f6', '#a9dcd3')}${text(326, 271, '申请人选择设备与时段', 'label')}${text(326, 299, '填写使用用途并提交', 'body')}${text(326, 324, 'POST /api/reservations', 'small')}
  ${arrow('M575 288 H645', C.teal, 'arrowTeal')}
  ${rect(650, 224, 290, 128, '#edf4fc', '#c5d9f3')}${text(670, 254, '系统校验与事务处理', 'label')}${text(670, 282, '时间 / 时长 / 开放时段校验', 'small')}${text(670, 307, '锁设备行并复检冲突', 'small')}${text(670, 332, '设备必须为 AVAILABLE', 'small')}
  ${arrow('M795 224 V184', C.rose, 'arrowRose')}${center(795, 153, '校验失败或冲突', '', 'font-size="13" fill="#b74757"')}${rect(960, 234, 200, 60, C.roseSoft, '#f2bfc8', 30)}${center(1060, 270, '返回错误，不落库', '', 'font-size="14" font-weight="700" fill="#a33f50"')}${arrow('M940 288 H955', C.rose, 'arrowRose')}
  ${arrow('M940 312 H1020 V376', C.teal, 'arrowTeal')}

  ${rect(910, 382, 230, 88, C.amberSoft, '#edcc94', 44)}${center(1025, 420, 'PENDING', '', 'font-size="09" font-weight="700" fill="#a66513"') }${center(1025, 445, '待管理员审批', '', 'font-size="16" font-weight="700" fill="#8a5515"')}

  ${arrow('M1025 470 V535 H950', C.rose, 'arrowRose')}
  ${center(854, 508, '驳回', '', 'font-size="14" font-weight="700" fill="#ac3f50"')}
  ${rect(660, 540, 220, 78, C.roseSoft, '#f1bdc6', 39)}${center(770, 585, 'REJECTED  已驳回', '', 'font-size="16" font-weight="700" fill="#9d3d4d"')}

  ${arrow('M1025 470 V535 H1095', C.teal, 'arrowTeal')}
  ${center(1120, 508, '批准', '', 'font-size="14" font-weight="700" fill="#0b7f76"')}
  ${rect(1090, 540, 220, 78, C.blueSoft, '#b6d1f2', 39)}${center(1200, 585, 'APPROVED  已批准', '', 'font-size="16" font-weight="700" fill="#2c66b8"')}

  ${arrow('M1200 618 V680 H1110', C.rose, 'arrowRose')}
  ${center(1028, 656, '超过开始后30分钟', '', 'font-size="13" fill="#a33f50"')}
  ${rect(870, 684, 200, 72, C.roseSoft, '#f1bdc6', 36)}${center(970, 727, 'EXPIRED  已失约', '', 'font-size="15" font-weight="700" fill="#9d3d4d"')}
  ${text(895, 785, '管理员标记，释放时段', 'small', 'text-anchor="middle"')}

  ${arrow('M1200 618 V680 H1290', C.teal, 'arrowTeal')}
  ${center(1352, 658, '开始前15分钟至', '', 'font-size="13" fill="#0d7d74"')}${center(1352, 677, '开始后30分钟内领用', '', 'font-size="13" fill="#0d7d74"')}
  ${rect(1220, 684, 235, 72, C.blueSoft, '#b6d1f2', 36)}${center(1337, 727, 'CHECKED_OUT  使用中', '', 'font-size="15" font-weight="700" fill="#2c66b8"')}
  ${arrow('M1455 720 H1515 V850 H1465', C.teal, 'arrowTeal')}
  ${rect(1230, 812, 235, 76, C.tealSoft, '#9cd9cf', 38)}${center(1347, 858, 'RETURNED  已归还', '', 'font-size="16" font-weight="700" fill="#0d7b73"')}
  ${text(1390, 918, '登记实际归还时间与备注', 'small', 'text-anchor="middle"')}
  ${text(1340, 760, '管理员登记归还', 'small', 'text-anchor="middle"')}

  ${rect(1045, 382, 250, 88, C.gray, '#d4dfe8', 44)}${text(1071, 420, '申请人取消', 'label')}${text(1071, 446, '仅 PENDING / APPROVED 且开始前', 'small')}
  ${arrow('M1295 426 H1435 V590 H1470', C.teal, 'arrowTeal')}
  ${rect(1325, 622, 240, 76, C.roseSoft, '#f1bdc6', 38)}${center(1445, 667, 'CANCELLED  已取消', '', 'font-size="15" font-weight="700" fill="#8e4551"')}
  ${text(1370, 502, '任一取消动作', 'small', 'text-anchor="middle"')}

  ${rect(115, 427, 430, 210, '#fffaf0', '#ead6b4', 18)}${text(140, 463, '关键业务约束', 'label', 'font-size="19"')}
  ${text(140, 500, '• PENDING、APPROVED、CHECKED_OUT 均占用时段', 'body')}
  ${text(140, 535, '• APPROVED 领用窗口固定，超过后由管理员标记失约', 'body')}
  ${text(140, 570, '• CHECKED_OUT 超过预约结束时间仅标记逾期，仍须归还', 'body')}
  ${text(140, 605, '• REJECTED、CANCELLED、EXPIRED、RETURNED 不再占用时段', 'body')}
  ${rect(115, 680, 430, 150, '#edf8f5', '#c9e5df', 18)}${text(140, 716, '并发一致性保证', 'label', 'font-size="19"')}
  ${text(140, 752, '8 / 12 个请求同时争用同一时段：仅 1 个成功', 'body')}
  ${text(140, 783, '业务记录与审计日志处于同一事务，失败整体回滚', 'body')}
  ${text(140, 814, '自动化集成测试覆盖非法状态迁移与重复操作', 'body')}
`)

const reservationFlowClean = wrap('核心业务流程一：设备预约、领用与归还', '围绕 Reservation 状态机处理申请、审批、取消、领用、归还与失约', 1700, 960, `
  ${rect(55, 125, 1590, 64, '#edf4fa', '#d6e4f0', 14)}${text(82, 164, '提交规则', 'label')}
  ${text(190, 150, '同一天 08:00–22:00 · 以 30 分钟为单位 · 最短 30 分钟 · 最长取 min(设备上限, 240 分钟) · 仅可预约未来 14 天内', 'body')}
  ${text(190, 174, 'READ COMMITTED 事务 → PESSIMISTIC_WRITE 锁定 equipment 行 → 查询 PENDING / APPROVED / CHECKED_OUT 是否重叠 → 插入 PENDING', 'small')}

  ${rect(62, 250, 180, 76, C.navy, C.navy, 38)}${center(152, 296, '开始', '', 'font-size="18" font-weight="700" fill="white"')}
  ${arrow('M242 288 H300', C.teal, 'arrowTeal')}
  ${rect(305, 238, 250, 100, '#eef8f6', '#a9dcd3')}${text(326, 271, '申请人选择设备与时段', 'label')}${text(326, 299, '填写使用用途并提交', 'body')}${text(326, 324, 'POST /api/reservations', 'small')}
  ${arrow('M555 288 H595', C.teal, 'arrowTeal')}
  ${rect(600, 224, 300, 128, '#edf4fc', '#c5d9f3')}${text(620, 254, '系统校验与事务处理', 'label')}${text(620, 282, '时间 / 时长 / 开放时段校验', 'small')}${text(620, 307, '锁设备行并复检时段冲突', 'small')}${text(620, 332, '设备必须为 AVAILABLE', 'small')}

  ${arrow('M900 274 H995', C.rose, 'arrowRose')}
  ${center(948, 256, '校验失败 / 冲突', '', 'font-size="13" font-weight="700" fill="#ab3f50"')}
  ${rect(1000, 230, 230, 72, C.roseSoft, '#f1bdc6', 36)}${center(1115, 273, '返回错误，不落库', '', 'font-size="15" font-weight="700" fill="#9d3d4d"')}

  ${arrow('M900 340 H1165 V355', C.teal, 'arrowTeal')}
  ${rect(1040, 360, 250, 82, C.amberSoft, '#edcc94', 41)}${center(1165, 395, 'PENDING', '', 'font-size="18" font-weight="700" fill="#985b12"')}${center(1165, 420, '待管理员审批', '', 'font-size="14" fill="#8a5515"')}

  ${arrow('M1040 410 H1008 V470 H975', C.rose, 'arrowRose')}
  ${center(1008, 389, '驳回', '', 'font-size="13" font-weight="700" fill="#a33f50"')}
  ${rect(740, 432, 235, 76, C.roseSoft, '#f1bdc6', 38)}${center(857, 478, 'REJECTED  已驳回', '', 'font-size="15" font-weight="700" fill="#9d3d4d"')}

  ${arrow('M1165 442 V510', C.teal, 'arrowTeal')}
  ${center(1182, 481, '批准', '', 'font-size="13" font-weight="700" fill="#0b7f76"')}
  ${rect(1040, 515, 250, 80, C.blueSoft, '#b6d1f2', 40)}${center(1165, 550, 'APPROVED  已批准', '', 'font-size="16" font-weight="700" fill="#2c66b8"')}${center(1165, 575, '等待按时领用', '', 'font-size="12" fill="#4b75b2"')}

  ${arrow('M1040 555 H975', C.rose, 'arrowRose')}
  ${rect(740, 515, 235, 80, C.roseSoft, '#f1bdc6', 40)}${center(857, 550, 'EXPIRED  已失约', '', 'font-size="16" font-weight="700" fill="#9d3d4d"')}${center(857, 575, '开始后30分钟仍未领用', '', 'font-size="12" fill="#a35662"')}

  ${arrow('M1165 595 V670', C.teal, 'arrowTeal')}
  ${text(1184, 630, '在领用窗口内核验并发', 'small', 'fill="#0b7f76" font-weight="700"')}${text(1184, 650, '开始前15分钟至开始后30分钟', 'small')}
  ${rect(1040, 675, 250, 80, C.blueSoft, '#b6d1f2', 40)}${center(1165, 710, 'CHECKED_OUT  使用中', '', 'font-size="15" font-weight="700" fill="#2c66b8"')}${center(1165, 735, '超过结束时间仅标记“已逾期”', '', 'font-size="12" fill="#4b75b2"')}

  ${arrow('M1165 755 V805', C.teal, 'arrowTeal')}
  ${text(1184, 789, '管理员登记归还', 'small', 'fill="#0b7f76" font-weight="700"')}
  ${rect(1040, 810, 250, 76, C.tealSoft, '#9cd9cf', 38)}${center(1165, 855, 'RETURNED  已归还', '', 'font-size="16" font-weight="700" fill="#0d7b73"')}

  ${arrow('M1290 396 H1485 V510', C.rose, 'arrowRose')}
  ${center(1406, 380, '申请人开始前取消', '', 'font-size="13" font-weight="700" fill="#a33f50"')}
  ${arrow('M1290 558 H1375', C.rose, 'arrowRose')}
  ${rect(1380, 515, 230, 80, C.roseSoft, '#f1bdc6', 40)}${center(1495, 550, 'CANCELLED  已取消', '', 'font-size="15" font-weight="700" fill="#8e4551"')}${center(1495, 575, '待审批 / 已批准可取消', '', 'font-size="12" fill="#a35662"')}

  ${rect(85, 390, 430, 225, '#fffaf0', '#ead6b4', 18)}${text(110, 426, '关键业务约束', 'label', 'font-size="19"')}
  ${text(110, 465, '• PENDING、APPROVED、CHECKED_OUT 均占用时段', 'body')}
  ${text(110, 502, '• APPROVED 领用窗口固定，超时由管理员标记失约', 'body')}
  ${text(110, 539, '• CHECKED_OUT 超过预约结束时间只标记逾期，仍须归还', 'body')}
  ${text(110, 576, '• REJECTED、CANCELLED、EXPIRED、RETURNED 不再占用时段', 'body')}
  ${rect(85, 690, 430, 155, '#edf8f5', '#c9e5df', 18)}${text(110, 726, '并发一致性保证', 'label', 'font-size="19"')}
  ${text(110, 762, '• 12 个线程同时争用同一时段：仅 1 个成功', 'body')}
  ${text(110, 795, '• 业务记录与审计日志处于同一事务，失败整体回滚', 'body')}
  ${text(110, 828, '• 自动化测试覆盖非法状态迁移与重复操作', 'body')}
`)

const maintenanceFlow = wrap('核心业务流程二：故障报修与维修闭环', 'WorkOrder 状态变化与 Equipment 可预约状态保持强一致', 1600, 830, `
  ${rect(70, 138, 360, 132, '#edf4fc', '#c4d9f4', 20)}${badge(92, 156, 102, '普通用户', C.blue)}
  ${text(94, 219, '发现设备异常', 'label', 'font-size="20"')}${text(94, 249, '选择设备、标题、优先级与故障描述', 'body')}
  ${arrow('M250 270 V330', C.teal, 'arrowTeal')}
  ${rect(75, 338, 350, 112)}${text(99, 373, 'POST /api/work-orders', 'label')}${text(99, 403, '创建故障工单', 'body')}${text(99, 429, '记录报修人、设备、创建时间', 'small')}
  ${arrow('M425 390 H525', C.teal, 'arrowTeal')}
  ${rect(530, 338, 210, 112, C.amberSoft, '#edcc94', 56)}${center(635, 386, 'OPEN', '', 'font-size="21" font-weight="700" fill="#985b12"')}${center(635, 415, '待处理', '', 'font-size="16" fill="#985b12"')}
  ${arrow('M740 390 H850', C.teal, 'arrowTeal')}${center(795, 372, '受理', '', 'font-size="14" font-weight="700" fill="#0c7e75"')}
  ${rect(855, 310, 295, 166, '#edf4fc', '#c4d9f4', 20)}${text(878, 344, '管理员开始维修前检查', 'label')}
  ${text(878, 376, '① 工单必须为 OPEN', 'body')}${text(878, 404, '② 设备不可为维修中或已停用', 'body')}${text(878, 432, '③ 不得存在待审批 / 已批准 / 使用中预约', 'body')}${text(878, 460, '设备行与工单行按规定顺序加锁', 'small')}
  ${arrow('M1002 310 V270 H770 V230 H650', C.rose, 'arrowRose')}
  ${center(1030, 286, '检查不通过', '', 'font-size="13" font-weight="700" fill="#ad3f50"')}
  ${rect(390, 164, 260, 68, C.roseSoft, '#f1bdc6', 34)}${center(520, 206, '返回业务冲突，工单保持 OPEN', '', 'font-size="14" font-weight="700" fill="#9d3d4d"')}
  ${arrow('M1002 476 V525', C.teal, 'arrowTeal')}
  ${rect(865, 532, 280, 104, C.blueSoft, '#b6d1f2', 52)}${center(1005, 573, 'IN_PROGRESS', '', 'font-size="19" font-weight="700" fill="#2c66b8"')}${center(1005, 601, '维修中 · 设备 MAINTENANCE', '', 'font-size="15" fontWeight="700" fill="#2c66b8"')}
  ${arrow('M1145 586 H1230', C.teal, 'arrowTeal')}
  ${rect(1235, 524, 300, 120, '#edf8f5', '#badfd7', 20)}${text(1258, 558, '设备停止接受新预约', 'label')}${text(1258, 588, '预约接口返回 EQUIPMENT_UNAVAILABLE', 'small')}${text(1258, 614, '待审批 / 已批准预约需先处置', 'small')}

  ${arrow('M1005 636 V696', C.teal, 'arrowTeal')}
  ${rect(845, 703, 320, 92, C.tealSoft, '#9cd9cf', 46)}${center(1005, 741, 'RESOLVED', '', 'font-size="20" font-weight="700" fill="#0d7b73"')}${center(1005, 770, '填写处理结果并完成维修', '', 'font-size="14" fill="#177f76"')}
  ${arrow('M1165 748 H1250', C.teal, 'arrowTeal')}
  ${rect(1255, 700, 275, 98, '#edf8f5', '#badfd7', 20)}${text(1278, 735, '设备恢复 AVAILABLE', 'label')}${text(1278, 765, '重新开放预约 · 全流程写入审计', 'small')}
  ${rect(70, 560, 520, 180, '#fffaf0', '#ead6b4', 18)}${text(95, 596, '状态一致性说明', 'label', 'font-size="19"')}
  ${text(95, 632, '• OPEN 只表示工单待处理，不会自动改变设备状态', 'body')}
  ${text(95, 666, '• 开始维修与设备进入 MAINTENANCE 在同一事务内完成', 'body')}
  ${text(95, 700, '• 完成维修与设备恢复 AVAILABLE 在同一事务内完成', 'body')}
`)

const diagrams = { architecture, modules, 'reservation-flow': reservationFlowClean, 'maintenance-flow': maintenanceFlow }
const browser = await chromium.launch({ headless: true, executablePath: edge })
for (const [name, svg] of Object.entries(diagrams)) {
  const svgFile = path.join(output, `${name}.svg`)
  await writeFile(svgFile, svg, 'utf8')
  const match = svg.match(/width="(\d+)" height="(\d+)"/)
  const page = await browser.newPage({ viewport: { width: Number(match[1]), height: Number(match[2]) }, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(svgFile).href, { waitUntil: 'load' })
  await page.screenshot({ path: path.join(output, `${name}.png`) })
  await page.close()
  console.log(`Rendered ${name}.png`)
}
await browser.close()

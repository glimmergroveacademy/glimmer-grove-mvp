(globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[project]/app.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/config.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/supabaseClient.js [app-client] (ecmascript)");
;
;
let courses = [
    {
        id: 'cn1',
        title: '马立平中文',
        en: 'Ma Liping Chinese',
        cat: '中文',
        teacher: '申老师',
        time: '3:45-4:45 PM',
        term: '2026 秋季 · 12周',
        price: 420,
        seats: 4,
        color: 'sun',
        icon: '文',
        desc: '识字、阅读、故事表达与文化活动。提交申请时再选择适合的课程级别。',
        bookFee: 80,
        billingMonths: 4.5
    },
    {
        id: 'math2',
        title: '新加坡数学',
        en: 'Singapore Math',
        cat: '数学',
        teacher: '杨老师',
        time: '4:45-5:45 PM',
        term: '2026 秋季 · 12周',
        price: 360,
        seats: 6,
        color: 'sage',
        icon: '数',
        desc: '条形建模、逻辑推理与趣味数学挑战。提交申请时再选择适合的课程级别。',
        bookFee: 0,
        billingMonths: 4.5
    },
    {
        id: 'camp',
        title: '中秋(09/21/2026) Day Camp',
        en: 'Mid-Autumn Day Camp',
        cat: 'Camp',
        teacher: '肖老师',
        time: '4:45-5:45 PM',
        term: '单日活动',
        price: 120,
        seats: 9,
        color: 'moon',
        icon: '月',
        desc: '做月饼、创意手工、户外活动和桌游。',
        bookFee: 0,
        billingMonths: 1
    }
];
const weeklyHomework = [
    {
        courseId: 'cn1',
        title: '马立平中文 Week 1 作业',
        teacher: '申老师',
        due: '9/27 前完成',
        summary: '',
        filename: 'maliping-week-1-homework.txt'
    },
    {
        courseId: 'math2',
        title: '新加坡数学 Week 1 作业',
        teacher: '杨老师',
        due: '9/27 前完成',
        summary: '',
        filename: 'singapore-math-week-1-homework.txt'
    }
];
const roster = [
    [
        'Allison Wang',
        'Grade 1',
        'Ian / Shiqian',
        'Cactus Ranch Elementary',
        '无'
    ],
    [
        'Mia Chen',
        'Grade 1',
        'Sophia / David',
        'Elsa England',
        '花生'
    ],
    [
        'Leo Zhang',
        'Kindergarten',
        'Amy',
        'Great Oak',
        '无'
    ],
    [
        'Emma Liu',
        'Grade 1',
        'Kevin / Lisa',
        'Sommer',
        '乳糖'
    ]
];
const urlParams = new URLSearchParams(window.location.search);
const demoUrlRole = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] ? '' : urlParams.get('role');
const demoUrlPage = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] ? '' : urlParams.get('page');
const requestedRole = demoUrlRole || __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].defaultRole;
const initialRole = [
    'parent',
    'teacher',
    'admin'
].includes(requestedRole) ? requestedRole : 'parent';
const initialPage = demoUrlPage || __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].defaultPage || (initialRole === 'admin' ? 'admin' : initialRole === 'teacher' ? 'teacher' : 'home');
const S = {
    role: initialRole,
    page: initialPage,
    thread: 'cn1',
    termFilter: 'all',
    applicationStudentId: '',
    transportStudentId: '',
    authMode: 'login',
    loading: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"],
    user: null,
    uploads: [],
    teachers: [],
    terms: [],
    profiles: [],
    payments: [],
    enrollments: [],
    transportRequests: [],
    homework: weeklyHomework,
    portalMessages: [],
    students: [],
    applications: [],
    enrolled: [],
    invoices: [],
    messages: [
        [
            'cn1',
            '申老师',
            '今天 3:42 PM',
            '本周我们学习了“秋天”和“月亮”。请孩子们在家朗读课文第 3 页两遍。',
            0
        ],
        [
            'cn1',
            'Ian',
            '今天 4:06 PM',
            '收到，谢谢申老师！Allison 很喜欢今天的故事。',
            1
        ],
        [
            'office',
            '招生办公室',
            '昨天 6:18 PM',
            '我们收到申请后会尽快处理。如需补充信息，学校会联系你。',
            0
        ]
    ]
};
const labels = {
    parent: '家长端',
    teacher: '老师端',
    admin: '管理员'
};
const nav = {
    parent: [
        [
            'home',
            '⌂',
            '首页'
        ],
        [
            'children',
            '孩',
            '孩子'
        ],
        [
            'my-applications',
            '审',
            '申请'
        ],
        [
            'courses',
            '册',
            '课程'
        ],
        [
            'gallery',
            '作',
            '作业'
        ],
        [
            'transport',
            '车',
            '接送'
        ],
        [
            'messages',
            '◌',
            '消息'
        ],
        [
            'billing',
            '＄',
            '账单'
        ]
    ],
    teacher: [
        [
            'teacher',
            '▦',
            '工作台'
        ],
        [
            'roster',
            '人',
            '学生'
        ],
        [
            'messages',
            '◌',
            '消息'
        ]
    ],
    admin: [
        [
            'admin',
            '▦',
            '总览'
        ],
        [
            'applications',
            '审',
            '申请'
        ],
        [
            'transport',
            '车',
            '接送'
        ],
        [
            'courses',
            '册',
            '课程'
        ],
        [
            'teachers',
            '师',
            '老师'
        ],
        [
            'enrollments',
            '人',
            '报名'
        ],
        [
            'billing',
            '＄',
            '财务'
        ],
        [
            'backup',
            '⇩',
            '备份'
        ],
        [
            'messages',
            '◌',
            '消息'
        ]
    ]
};
const applicationLabels = {
    submitted: [
        '申请已提交',
        'pending'
    ],
    under_review: [
        '学校审核中',
        'pending'
    ],
    accepted: [
        '已录取',
        'paid'
    ],
    waitlisted: [
        '候补',
        'pending'
    ],
    declined: [
        '暂不录取',
        'pending'
    ],
    payment_open: [
        '付款已开放',
        'paid'
    ],
    invoiced: [
        '账单已生成',
        'pending'
    ],
    paid: [
        '已付款',
        'paid'
    ],
    enrolled: [
        '报名完成',
        'paid'
    ],
    withdrawn: [
        '已撤回',
        'pending'
    ]
};
const transportSchools = [
    [
        'Elsa England',
        '$360 Full Semester / $85 per Month · 4.5 Months'
    ],
    [
        'Great Oak',
        '$360 Full Semester / $85 per Month · 4.5 Months'
    ],
    [
        'Sommer',
        '$360 Full Semester / $85 per Month · 4.5 Months'
    ],
    [
        'Brushy Creek',
        '$360 Full Semester / $85 per Month · 4.5 Months'
    ],
    [
        'Challenger',
        '$550 Full Semester / $128 per Month · 4.5 Months'
    ],
    [
        'Rutledge',
        '$550 Full Semester / $128 per Month · 4.5 Months'
    ],
    [
        'Reagan',
        '$550 Full Semester / $128 per Month · 4.5 Months'
    ],
    [
        'Cactus Ranch Elementary',
        '$470 Full Semester / $110 per Month · 4.5 Months'
    ],
    [
        'Basis (Cedar Park Campus)',
        '$650 Full Semester / $150 per Month · 4.5 Months'
    ]
];
const normalizeSchoolName = (school = '')=>{
    const aliases = {
        'Cactus Ranch': 'Cactus Ranch Elementary',
        'Great Oaks': 'Great Oak'
    };
    return aliases[school] || school;
};
const splitStudentName = (name = '')=>{
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return {
        firstName: parts[0] || '',
        lastName: ''
    };
    return {
        firstName: parts.slice(0, -1).join(' '),
        lastName: parts.at(-1)
    };
};
const createDemoParentUser = ({ email, fullName, phone })=>({
        id: 'demo-parent',
        email,
        user_metadata: {
            full_name: fullName || email?.split('@')[0] || 'Demo Parent',
            phone: phone || ''
        }
    });
const demoStorageKey = 'glimmer-grove-demo-state-v4';
const legacyDemoStorageKeys = [
    'glimmer-grove-demo-state-v1',
    'glimmer-grove-demo-state-v2'
];
const previousDemoStorageKey = 'glimmer-grove-demo-state-v3';
const demoStateFields = [
    'students',
    'applications',
    'transportRequests',
    'invoices',
    'enrolled',
    'payments',
    'enrollments',
    'messages',
    'homework'
];
function loadDemoState() {
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) return;
    try {
        legacyDemoStorageKeys.forEach((key)=>localStorage.removeItem(key));
        const current = localStorage.getItem(demoStorageKey);
        const previous = localStorage.getItem(previousDemoStorageKey);
        const saved = JSON.parse(current || previous || '{}');
        const migratedFromPrevious = !current && Boolean(previous);
        if (migratedFromPrevious && Array.isArray(saved.applications)) {
            saved.applications = saved.applications.map((app)=>[
                    'withdrawn',
                    'declined'
                ].includes(app.status) ? {
                    ...app,
                    status: 'submitted',
                    paymentOpen: false,
                    notes: '申请已提交，等待学校审核。'
                } : app);
            saved.invoices = [];
            saved.enrolled = [];
        }
        demoStateFields.forEach((field)=>{
            if (Array.isArray(saved[field])) S[field] = saved[field];
        });
        if (!Array.isArray(S.homework)) S.homework = weeklyHomework;
        S.homework = S.homework.map((homework)=>[
                '朗读课文第 3 页两遍，练习“秋、月、家、爱”四个字，并请家长签名。',
                '完成数感练习 1-2 页：10 以内加减、找规律、用图形解释答案。'
            ].includes(homework.summary) ? {
                ...homework,
                summary: ''
            } : homework);
        if (Array.isArray(saved.courses) && saved.courses.length) courses = saved.courses;
        if (migratedFromPrevious) {
            localStorage.removeItem(previousDemoStorageKey);
            saveDemoState();
        }
    } catch  {
        localStorage.removeItem(demoStorageKey);
    }
}
function saveDemoState() {
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) return;
    try {
        const payload = demoStateFields.reduce((state, field)=>{
            state[field] = S[field];
            return state;
        }, {
            courses,
            savedAt: new Date().toISOString()
        });
        localStorage.setItem(demoStorageKey, JSON.stringify(payload));
    } catch  {
        toast('本地浏览器存储不可用，刷新后 demo 数据可能丢失');
    }
}
const $ = (selector)=>document.querySelector(selector);
const $$ = (selector)=>document.querySelectorAll(selector);
const usd = (amount)=>'$' + amount.toFixed(2);
const root = $('#root');
const modeLabel = ()=>__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] ? 'Supabase connected' : 'Demo data';
const payLabel = ()=>__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'stripe' ? 'Stripe Checkout' : __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'zelle' ? 'QuickPay / Zelle manual confirmation' : 'Demo checkout';
const courseById = (id)=>courses.find((course)=>course.id === id);
const courseDisplayTitle = (course)=>{
    if (!course) return '';
    if (course.cat === '中文') return '马立平中文';
    if (course.cat === '数学') return '新加坡数学';
    if (course.cat === 'Camp' && /中秋/i.test(course.title)) return '中秋(09/21/2026) Day Camp';
    return course.title;
};
const courseDisplayTime = (course)=>{
    if (!course) return '';
    if (course.cat === '中文') return '3:45-4:45 PM';
    if ([
        '数学',
        '美术',
        '舞蹈',
        '阅读',
        '课后班',
        'Camp'
    ].includes(course.cat)) return '4:45-5:45 PM';
    return course.time || '时间待定';
};
const gradeLabels = [
    'PreK',
    'Kindergarten',
    'Grade 1',
    'Grade 2',
    'Grade 3',
    'Grade 4',
    'Grade 5'
];
const normalizeGradeLabel = (grade)=>({
        'Pre-K': 'PreK',
        PreK: 'PreK',
        K: 'Kindergarten',
        Kindergarten: 'Kindergarten',
        Kindergarden: 'Kindergarten',
        '1st Grade': 'Grade 1',
        'First Grade': 'Grade 1',
        'Grade 1': 'Grade 1',
        '2nd Grade': 'Grade 2',
        'Second Grade': 'Grade 2',
        'Grade 2': 'Grade 2',
        '3rd Grade': 'Grade 3',
        '3nd Grade': 'Grade 3',
        'Third Grade': 'Grade 3',
        'Grade 3': 'Grade 3',
        '4th Grade': 'Grade 4',
        'Fourth Grade': 'Grade 4',
        'Grade 4': 'Grade 4',
        '5th Grade': 'Grade 5',
        'Fifth Grade': 'Grade 5',
        'Grade 5': 'Grade 5'
    })[grade] || grade || '';
const applicationCourseLevel = (app)=>normalizeGradeLabel(app.notes?.match(/课程级别[:：]\s*([^\n]+)/)?.[1]?.trim() || app.grade);
const applicationPaymentPreference = (app)=>app.paymentPreference || app.notes?.match(/付款偏好[:：]\s*([^\n]+)/)?.[1]?.trim() || '';
const inferredPaymentPlan = (app)=>app.paymentPlan || (S.invoices.find((invoice)=>invoice.applicationId === app.id)?.item?.toLowerCase().includes('monthly') ? 'monthly' : '');
const paymentPlanLabel = (app)=>inferredPaymentPlan(app) === 'monthly' ? 'M' : inferredPaymentPlan(app) === 'semester' ? 'Full' : '';
const courseAllowsMonthly = (course)=>course?.cat === '中文';
const courseBillingUnit = (course)=>courseAllowsMonthly(course) ? ' / month' : ' / semester';
const courseSemesterTuition = (course, months1 = course?.billingMonths || 4.5)=>courseAllowsMonthly(course) ? (course?.price || 0) * months1 : course?.price || 0;
const courseMonthlyTuition = (course)=>courseAllowsMonthly(course) ? course?.price || 0 : course?.price || 0;
const activeTransportForStudent = (studentId)=>S.transportRequests.find((request)=>request.studentId === studentId && [
            'approved',
            'active'
        ].includes(request.status));
const transportAmountForSchool = (schoolName, plan)=>{
    const note = transportPriceForSchool(schoolName);
    const monthly = Number(note.match(/\$(\d+(?:\.\d+)?)\s*per Month/i)?.[1] || 0);
    const semester = Number(note.match(/\$(\d+(?:\.\d+)?)\s*Full Semester/i)?.[1] || 0);
    return plan === 'monthly' ? monthly : semester;
};
const termBillingMonths = (termId)=>{
    const term = S.terms.find((item)=>item.id === termId);
    return Number(term?.billing_months || term?.billingMonths || 4.5);
};
const applicationBillingMonths = (app)=>Number(app?.billingMonths || termBillingMonths(app?.termId) || 4.5);
const applicationAllowsMonthly = (app)=>app.courseIds.some((courseId)=>courseAllowsMonthly(courseById(courseId))) || Boolean(activeTransportForStudent(app.studentId));
const invoiceForApplication = (app)=>S.invoices.find((invoice)=>invoice.applicationId === app?.id);
const invoicePaidForApplication = (app)=>{
    const invoice = invoiceForApplication(app);
    return Boolean(invoice && (invoice.status === 'paid' || (invoice.paid || 0) >= (invoice.total || 0)));
};
const nextMonthLabel = ()=>{
    const date = new Date();
    date.setMonth(date.getMonth() + 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')} 月度提醒`;
};
const estimatedMonthlyAmount = (app)=>{
    const invoice = invoiceForApplication(app);
    if (invoice?.item?.toLowerCase().includes('monthly')) return invoice.total || 0;
    return app.courseIds.reduce((sum, courseId)=>{
        const course = courseById(courseId);
        return sum + courseMonthlyTuition(course);
    }, 0);
};
const parentEstimatedNextMonthDue = ()=>parentApplications().filter((app)=>[
            'payment_open',
            'invoiced',
            'paid',
            'enrolled'
        ].includes(app.status) && inferredPaymentPlan(app) === 'monthly').reduce((sum, app)=>sum + estimatedMonthlyAmount(app), 0);
const billingReminderCard = ()=>{
    const amount = parentEstimatedNextMonthDue();
    return `<section class="billing-reminder card">
    <div>
      <span class="eyebrow">${nextMonthLabel()}</span>
      <strong>Estimated amount due next month ${usd(amount)}</strong>
      <p>预计月费 ${usd(amount)} · 正式金额以月度账单为准</p>
    </div>
    <button class="button secondary" data-page="billing">查看账单</button>
  </section>`;
};
const appLabel = (status)=>applicationLabels[status] || [
        status,
        'pending'
    ];
const parentAppLabel = (status)=>{
    if ([
        'paid',
        'enrolled'
    ].includes(status)) return [
        '付款已完成',
        'paid'
    ];
    if ([
        'payment_open',
        'invoiced'
    ].includes(status)) return [
        '付款已开放',
        'paid'
    ];
    if ([
        'accepted'
    ].includes(status)) return [
        '已通过审核',
        'paid'
    ];
    if (status === 'waitlisted') return [
        'Waitlist',
        'pending'
    ];
    if (status === 'declined') return [
        '待定',
        'pending'
    ];
    if (status === 'under_review') return [
        '学校审核中',
        'pending'
    ];
    return [
        '申请已提交',
        'pending'
    ];
};
const adminAppLabel = (status)=>{
    if ([
        'submitted',
        'under_review',
        'waitlisted'
    ].includes(status)) return [
        'submitted',
        'pending'
    ];
    if (status === 'accepted') return [
        'accepted',
        'paid'
    ];
    if ([
        'payment_open',
        'invoiced',
        'paid'
    ].includes(status)) return [
        'payment open',
        'paid'
    ];
    if (status === 'enrolled') return [
        'enrolled',
        'paid'
    ];
    return [
        status,
        'pending'
    ];
};
const adminStatusLabel = (app)=>{
    const [label, labelClass] = adminAppLabel(app.status);
    const plan = [
        'payment_open',
        'invoiced',
        'paid'
    ].includes(app.status) ? paymentPlanLabel(app) : '';
    return [
        `${label}${plan ? `(${plan})` : ''}`,
        labelClass
    ];
};
const canParentPay = (app)=>[
        'payment_open',
        'invoiced'
    ].includes(app.status);
const parentSchoolStatus = (app)=>{
    return parentAppLabel(app.status)[0];
};
const parentApplicationNote = (app)=>{
    if (invoicePaidForApplication(app) && app.status !== 'enrolled') return '付款已确认，等待学校最终确认入班。';
    if (app.status === 'submitted') return '申请已提交，等待学校审核。';
    if (app.status === 'under_review') return '学校正在审核申请，如需补充信息会主动联系你。';
    if (app.status === 'accepted') return '已录取。学校开放付款后，这张申请会显示付款入口。';
    if (app.status === 'waitlisted') return '已进入候补名单，暂不开放付款。';
    if (app.status === 'declined') return '学校仍在综合评估和排班中，付款暂未开放。';
    if ([
        'paid',
        'enrolled'
    ].includes(app.status)) return '付款已确认，报名已完成。';
    if (canParentPay(app)) return '付款已开放，请查看付款说明并完成付款。';
    return '申请已提交。学校会在有更新时通知你。';
};
const parentNextAction = (app)=>{
    if (invoicePaidForApplication(app) && app.status !== 'enrolled') return '下一步：等待学校确认入班';
    if (canParentPay(app)) return '下一步：完成付款';
    if ([
        'paid',
        'enrolled'
    ].includes(app.status)) return '下一步：等待开课通知';
    if (app.status === 'submitted') return '下一步：等待学校审核';
    if (app.status === 'under_review') return '下一步：等待学校审核';
    if (app.status === 'accepted') return '下一步：等待学校开放付款';
    if (app.status === 'waitlisted') return '下一步：等待候补通知';
    if (app.status === 'declined') return '下一步：等待学校通知';
    return '下一步：等待学校通知';
};
const hasActiveCourseApplication = (studentId, courseId)=>parentApplications().some((app)=>app.studentId === studentId && app.courseIds.includes(courseId) && app.status !== 'declined');
const parentProgress = (app)=>{
    const status = app?.status;
    const order = [
        'submitted',
        'accepted',
        'payment_open',
        'paid'
    ];
    const normalized = status === 'enrolled' ? 'paid' : status === 'invoiced' ? 'payment_open' : status;
    const reviewStatuses = [
        'submitted',
        'under_review'
    ];
    const index = reviewStatuses.includes(status) ? 0 : order.indexOf(normalized);
    return [
        {
            label: '提交申请',
            state: status ? 'done' : 'current',
            note: status ? '已完成' : '待提交'
        },
        {
            label: '学校审核',
            state: index > 0 ? 'done' : status ? 'current' : 'locked',
            note: index > 0 ? '已完成' : '审核中'
        },
        {
            label: '付款开放',
            state: index > 2 ? 'done' : index === 2 ? 'current' : 'locked',
            note: index >= 2 ? '可付款' : '未开放'
        },
        {
            label: '确认入学',
            state: [
                'paid',
                'enrolled'
            ].includes(status) ? 'done' : 'locked',
            note: [
                'paid',
                'enrolled'
            ].includes(status) ? '已完成' : '未完成'
        }
    ];
};
const activeParentEmail = ()=>S.user?.email || 'shenshiqian@outlook.com';
const activeParentName = ()=>S.user?.user_metadata?.full_name || S.user?.email?.split('@')[0] || 'Ian / Shiqian';
const initials = (text)=>(text || 'GG').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part)=>part[0]).join('').toUpperCase();
const defaultPageForRole = (role)=>role === 'admin' ? 'admin' : role === 'teacher' ? 'teacher' : 'home';
const currentTeacher = ()=>S.teachers.find((teacher)=>teacher.profile_id === S.user?.id || teacher.email?.toLowerCase() === S.user?.email?.toLowerCase());
const teacherCourses = ()=>{
    const teacher = currentTeacher();
    return teacher ? courses.filter((course)=>course.teacherId === teacher.id) : [];
};
const teacherEnrollments = ()=>{
    const teacher = currentTeacher();
    return teacher ? S.enrollments.filter((enrollment)=>enrollment.teacherId === teacher.id) : [];
};
const termMatches = (item)=>S.termFilter === 'all' || !item.termId || item.termId === S.termFilter;
const filteredApplications = ()=>S.applications.filter(termMatches);
const termSelector = ()=>{
    if (S.role !== 'admin' || !S.terms.length) return '';
    const options = [
        '<option value="all">全部学期</option>'
    ].concat(S.terms.map((term)=>`<option value="${term.id}" ${S.termFilter === term.id ? 'selected' : ''}>${term.name || `${term.year} ${term.season}`}</option>`)).join('');
    return `<label class="field-label term-select">学期<select class="field-input" id="term-filter">${options}</select></label>`;
};
function normalizeBirthdate(value) {
    if (!value) return '';
    const match = String(value).trim().match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!match) throw new Error('生日格式不正确，请重新选择日期');
    const normalized = `${match[1]}-${match[2]}-${match[3]}`;
    const date = new Date(`${normalized}T00:00:00Z`);
    const isValid = date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() + 1 === Number(match[2]) && date.getUTCDate() === Number(match[3]);
    if (!isValid) throw new Error('生日日期不存在，请重新选择日期');
    return normalized;
}
function safeBirthdate(value) {
    try {
        return normalizeBirthdate(value);
    } catch  {
        return '';
    }
}
const brand = ()=>`<div class="brand"><img class="brand-logo" src="/glimmerlogo.png" alt="拾光中文学校 logo"><div><strong>拾光中文学校</strong><span>Glimmer Grove Academy</span></div></div>`;
const head = (eyebrow, title, subtitle, action = '')=>`<div class="page-header"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
const stat = (icon, label, value, note, color)=>`<div class="stat-card"><div class="stat-icon ${color}">${icon}</div><div><span>${label}</span><strong>${value}</strong><small>${note}</small></div></div>`;
function shell() {
    if (S.loading) return loadingScreen();
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] && S.role === 'parent' && !S.user) return authScreen();
    return `<div class="app-shell">
    <aside class="sidebar">
      <div class="sidebar-head">${brand()}</div>
      <div class="env-card"><span>${modeLabel()}</span><strong>${payLabel()}</strong></div>
      <nav>${nav[S.role].map((item)=>`<button data-page="${item[0]}" class="${S.page === item[0] ? 'active' : ''}"><b>${item[1]}</b><span>${item[2]}</span>${item[0] === 'messages' ? '<i>2</i>' : ''}</button>`).join('')}</nav>
      <div class="sidebar-foot"><button data-toast="设置会在后续开放">⚙ 设置</button><button data-sign-out>↪ ${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] ? '退出登录' : '退出演示'}</button></div>
    </aside>
    <main>
      <header class="topbar">
        <button class="icon-button menu-button" data-menu>☰</button>
        <div class="top-title"><span>${labels[S.role]}</span><small>2026 秋季学期 · ${modeLabel()}</small></div>
        <div class="top-actions">
          <button class="icon-button bell">♢<i></i></button><div class="avatar">${initials(activeParentName())}</div>
        </div>
      </header>
      <div class="page-wrap">${page()}</div>
    </main>
    <nav class="bottom-nav">${nav[S.role].map((item)=>`<button data-page="${item[0]}" class="${S.page === item[0] ? 'active' : ''}"><b>${item[1]}</b><span>${item[2]}</span></button>`).join('')}</nav>
  </div>`;
}
function loadingScreen() {
    return `<div class="auth-shell"><div class="auth-card"><div>${brand()}</div><h1>正在连接 Supabase...</h1><p>正在读取登录状态和申请数据。</p></div></div>`;
}
function authScreen() {
    const isSignup = S.authMode === 'signup';
    return `<div class="auth-shell">
    <div class="auth-card">
      ${brand()}
      <span class="eyebrow">PARENT PORTAL</span>
      <h1>${isSignup ? '家长注册' : '家长登录'}</h1>
      <p>${isSignup ? '创建家长账号后即可提交孩子申请。' : '登录后可以查看申请和付款状态。'}</p>
      <form id="auth-form" class="auth-form">
        ${isSignup ? '<div class="form-grid"><label>Parent first name<input id="auth-first-name" required autocomplete="given-name" placeholder="First name"></label><label>Parent last name<input id="auth-last-name" required autocomplete="family-name" placeholder="Last name"></label></div><label>电话<input id="auth-phone" autocomplete="tel" placeholder="Phone"></label>' : ''}
        <label>Email<input id="auth-email" required type="email" autocomplete="email" placeholder="you@example.com"></label>
        <label>Password<input id="auth-password" required type="password" autocomplete="${isSignup ? 'new-password' : 'current-password'}" minlength="6" placeholder="至少 6 位"></label>
        <button class="button primary wide" type="submit">${isSignup ? '注册' : '登录'}</button>
      </form>
      <button class="text-button auth-toggle" data-auth-mode="${isSignup ? 'login' : 'signup'}">${isSignup ? '已有账号？去登录' : '还没有账号？创建家长账号'}</button>
      ${!isSignup ? '<a class="text-button auth-toggle" href="/forgot-password">忘记密码？</a>' : ''}
      <p class="tiny">${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] ? '如果 Supabase 开启了 email confirmation，注册后需要先点邮件里的确认链接再登录。' : '本地 demo 会创建临时家长账号，方便你完整测试注册到申请流程。'}</p>
    </div>
  </div>`;
}
function page() {
    return (({
        home,
        children: childrenPage,
        'my-applications': parentApplicationsPage,
        courses: coursesPage,
        messages: messagesPage,
        gallery: galleryPage,
        billing: billingPage,
        teacher: teacherPage,
        teachers: teachersPage,
        roster: rosterPage,
        admin: adminPage,
        applications: applicationsPage,
        transport: transportPage,
        enrollments: enrollmentsPage,
        backup: backupPage
    })[S.page] || home)();
}
function parentApplications() {
    return S.applications.filter((app)=>app.parentId === S.user?.id || app.parentEmail === activeParentEmail());
}
function mapRemoteCourse(course) {
    const term = course.terms ? `${course.terms.year} ${course.terms.season}` : '当前学期';
    const time = [
        course.weekday,
        course.starts_at?.slice(0, 5),
        course.ends_at?.slice(0, 5)
    ].filter(Boolean).join(' ');
    return {
        id: course.id,
        termId: course.term_id,
        teacherId: course.teacher_id,
        title: course.title,
        en: course.category,
        cat: course.category,
        teacher: course.teacher_name || 'TBD',
        weekday: course.weekday || '',
        startsAt: course.starts_at?.slice(0, 5) || '',
        endsAt: course.ends_at?.slice(0, 5) || '',
        location: course.location || '',
        status: course.status || 'open',
        capacity: course.capacity || 12,
        time: time || '时间待定',
        term,
        billingMonths: Number(course.terms?.billing_months || course.billing_months || 4.5),
        price: (course.tuition_cents || 0) / 100,
        seats: Math.max(0, (course.capacity || 12) - 1),
        color: course.category === '数学' ? 'sage' : course.category === '美术' ? 'terracotta' : course.category === '舞蹈' ? 'moon' : course.category === '阅读' ? 'sage' : course.category === '课后班' ? 'terracotta' : course.category === 'Camp' ? 'moon' : 'sun',
        icon: course.category === '数学' ? '数' : course.category === '美术' ? '艺' : course.category === '舞蹈' ? '舞' : course.category === '阅读' ? '读' : course.category === '课后班' ? '拾' : course.category === 'Camp' ? '月' : '文',
        desc: course.description || '课程介绍即将更新。',
        bookFee: (course.book_fee_cents || 0) / 100
    };
}
function mapRemoteApplication(app) {
    const choices = app.application_course_choices || [];
    const student = app.students || {};
    const parent = app.parent || {};
    return {
        id: app.id,
        parent: parent.full_name || activeParentName(),
        parentId: app.parent_id,
        parentEmail: activeParentEmail(),
        studentId: app.student_id,
        termId: app.term_id,
        student: student.full_name || 'Student',
        grade: normalizeGradeLabel(student.grade),
        courseIds: choices.length ? choices.map((choice)=>choice.course_id) : [],
        status: app.status,
        notes: app.parent_notes || app.admin_notes || '申请已提交，等待学校审核。',
        paymentPreference: applicationPaymentPreference({
            notes: app.parent_notes || app.admin_notes || ''
        }),
        paymentPlan: app.payment_plan || '',
        paymentOpen: [
            'payment_open',
            'invoiced',
            'paid',
            'enrolled'
        ].includes(app.status),
        createdAt: new Date(app.created_at || app.submitted_at).toLocaleDateString()
    };
}
function mapRemoteInvoice(invoice) {
    return {
        id: invoice.id,
        applicationId: invoice.application_id,
        parent: invoice.parent?.full_name || activeParentName(),
        student: invoice.students?.full_name || 'Student',
        item: invoice.label,
        items: (invoice.invoice_items || []).map((item)=>({
                description: item.description,
                amount: (item.amount_cents || 0) / 100
            })),
        method: invoice.payment_provider || payLabel(),
        total: (invoice.total_cents || 0) / 100,
        paid: (invoice.paid_cents || 0) / 100,
        status: invoice.status,
        due: invoice.due_on || ''
    };
}
function mapRemoteEnrollment(enrollment) {
    const student = enrollment.students || {};
    const course = enrollment.courses || {};
    return {
        id: enrollment.id,
        status: enrollment.status,
        student: student.full_name || 'Student',
        grade: normalizeGradeLabel(student.grade),
        school: student.elementary_school || '',
        allergies: student.allergies || '无',
        courseId: enrollment.course_id,
        termId: enrollment.term_id,
        courseTitle: course.title || '',
        teacherId: course.teacher_id || '',
        teacherName: course.teacher_name || '',
        courseTime: [
            course.weekday,
            course.starts_at?.slice(0, 5),
            course.ends_at?.slice(0, 5)
        ].filter(Boolean).join(' ')
    };
}
function mapRemotePayment(payment) {
    return {
        id: payment.id,
        invoiceId: payment.invoice_id,
        applicationId: payment.invoices?.application_id || '',
        student: payment.invoices?.students?.full_name || '',
        provider: payment.provider,
        amount: (payment.amount_cents || 0) / 100,
        note: payment.note || '',
        reference: payment.reference || '',
        receivedAt: payment.received_at || ''
    };
}
function mapRemoteTransportRequest(request) {
    const student = request.students || {};
    const parent = request.parent || {};
    return {
        id: request.id,
        parentId: request.parent_id,
        parent: parent.full_name || activeParentName(),
        studentId: request.student_id,
        student: student.full_name || 'Student',
        schoolName: request.school_name || '',
        serviceType: request.service_type || '',
        scheduleNote: request.schedule_note || '',
        status: request.status || 'pending',
        adminNotes: request.admin_notes || '',
        createdAt: new Date(request.created_at).toLocaleDateString()
    };
}
function mapRemotePortalMessage(message) {
    const sender = message.sender || {};
    const parent = message.parent || {};
    return {
        id: message.id,
        parentId: message.parent_id,
        parent: parent.full_name || sender.full_name || 'Parent',
        senderId: message.sender_id,
        senderName: sender.full_name || 'Office',
        senderRole: message.sender_role,
        body: message.body,
        createdAt: message.created_at,
        timeLabel: new Date(message.created_at).toLocaleString()
    };
}
async function refreshRemoteData() {
    if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] || !S.user) return;
    const data = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["loadPortalData"])();
    if (data.courses.length) courses = data.courses.map(mapRemoteCourse);
    S.teachers = data.teachers || [];
    S.terms = data.terms || [];
    S.profiles = data.profiles || [];
    S.students = data.students.map((student)=>({
            id: student.id,
            name: student.full_name,
            grade: normalizeGradeLabel(student.grade),
            school: student.elementary_school,
            birthdate: safeBirthdate(student.birthdate),
            allergies: student.allergies || ''
        }));
    S.applications = data.applications.map(mapRemoteApplication);
    S.invoices = data.invoices.map(mapRemoteInvoice);
    S.payments = (data.payments || []).map(mapRemotePayment);
    S.enrollments = (data.enrollments || []).map(mapRemoteEnrollment);
    S.transportRequests = (data.transportRequests || []).map(mapRemoteTransportRequest);
    S.portalMessages = (data.portalMessages || []).map(mapRemotePortalMessage);
}
function home() {
    const apps = parentApplications();
    const children = new Set(apps.map((app)=>app.studentId || app.student).filter(Boolean)).size;
    const paymentOpen = apps.filter(canParentPay);
    const waiting = apps.filter((app)=>[
            'submitted',
            'under_review',
            'accepted',
            'waitlisted'
        ].includes(app.status));
    return `${head('PARENT PORTAL', '申请与付款状态', '每个孩子、每个课程申请都有独立状态和付款入口。')}
    <section class="welcome-card">
      <div><span class="pill light">✦ 下午好，${activeParentName()}</span><h1>${apps.length ? `${apps.length} 个当前申请` : '还没有申请'}</h1><p>${apps.length ? `${children || 1} 个孩子 · ${waiting.length} 个等待学校处理 · ${paymentOpen.length} 个付款待处理` : '请先添加孩子档案，再为孩子添加课程或接送申请。'}</p><button class="button cream" data-page="children">管理孩子 ›</button></div>
      <div class="tree-art"><span>审</span><i></i><i></i><i></i></div>
    </section>
    ${billingReminderCard()}
    <div class="stat-grid parent-stats">
      ${stat('孩', '孩子数量', String(children || S.students.length || 0), '按孩子分组查看申请', 'green')}
      ${stat('审', '等待学校处理', String(waiting.length), '审核 / 决定 / 开放付款', 'gold')}
      ${stat('$', '需要付款', String(paymentOpen.length), '只在对应申请开放', paymentOpen.length ? 'rust' : 'green')}
    </div>
    <section class="parent-todo-grid">
      ${parentTodoCard('当前申请', apps, '查看申请', '还没有申请')}
      ${parentTodoCard('付款', paymentOpen, '完成付款', '没有待付款申请')}
    </section>
    <section class="two-col">
      <div class="card"><div class="section-title"><h2>设计说明</h2><span class="pill">Per application</span></div>
        <div class="notice"><div class="mini-avatar teacher">申</div><div><strong>每个申请单独跟踪</strong><small>多孩子 / 多申请</small><p>审核、录取决定和付款都绑定到具体申请。家长主页只显示摘要，具体操作从对应申请卡进入。</p></div></div>
      </div>
      <div class="card"><div class="section-title"><h2>最新通知</h2><span class="pill">2 条未读</span></div>
        <div class="notice"><div class="mini-avatar teacher">招</div><div><strong>招生办公室</strong><small>今天 3:42 PM</small><p>我们收到申请后会尽快处理。如需补充信息，学校会主动联系你。请先不要付款。</p></div></div>
        <button class="text-button" data-page="messages">打开消息中心 ›</button>
      </div>
    </section>`;
}
function parentTodoCard(title, apps, action, emptyText) {
    const first = apps[0];
    const countText = title === '当前申请' ? `${apps.length} 个当前申请` : `${apps.length} 个待处理`;
    const buttonTarget = title === '付款' ? 'billing' : 'my-applications';
    return `<article class="todo-card">
    <span class="eyebrow">${title}</span>
    <strong>${apps.length ? countText : emptyText}</strong>
    <p>${first ? `${first.student} · ${first.courseIds.map((id)=>courseDisplayTitle(courseById(id))).filter(Boolean).join('、')}` : '所有申请当前都不需要这个动作。'}</p>
    ${first ? `<button class="text-button" data-page="${buttonTarget}">${action} ›</button>` : ''}
  </article>`;
}
function parentApplicationsPage() {
    const apps = parentApplications();
    const paymentOpen = apps.filter(canParentPay);
    const waiting = apps.filter((app)=>[
            'submitted',
            'under_review',
            'accepted',
            'waitlisted'
        ].includes(app.status));
    return `${head('APPLICATIONS', '我的申请', '每个孩子、每个课程申请都有独立状态和付款入口。', '<div class="admin-actions"><button class="button secondary" data-page="messages">联系学校</button><button class="button primary" data-page="courses">添加课程申请</button></div>')}
    <div class="stat-grid parent-stats">
      ${stat('审', '当前申请', String(apps.length), '所有未撤回申请', 'gold')}
      ${stat('◷', '等待学校处理', String(waiting.length), '审核 / 决定 / 开放付款', 'blue')}
      ${stat('$', '需要付款', String(paymentOpen.length), '只在对应申请开放', paymentOpen.length ? 'rust' : 'green')}
    </div>
    <section class="card table-card">
      <div class="section-title"><div><h2>申请列表</h2><p>每张卡对应一个孩子的一次申请，状态互不混淆</p></div><button class="text-button" data-page="children">从孩子档案添加 ›</button></div>
      ${applicationCards(apps)}
    </section>`;
}
function timeline(items) {
    return `<div class="application-flow">${items.map((item, index)=>`<div><b>${index + 1}</b><span>${item}</span></div>`).join('')}</div>`;
}
function statusCountTimeline(counts) {
    const items = [
        [
            'submitted',
            counts.submitted
        ],
        [
            'accepted',
            counts.accepted
        ],
        [
            'payment open',
            counts.paymentOpen
        ],
        [
            'enrolled',
            counts.enrolled
        ]
    ];
    return `<div class="application-flow">${items.map((item)=>`<div><b>${item[1]}</b><span>${item[0]}</span></div>`).join('')}</div>`;
}
function progressTimeline(items) {
    return `<div class="application-flow">${items.map((item, index)=>`<div class="progress-step ${item.state}"><b>${item.state === 'done' ? '✓' : index + 1}</b><span>${item.label}<small>${item.note}</small></span></div>`).join('')}</div>`;
}
function applicationCards(apps) {
    if (!apps.length) return '<p class="muted">暂无申请记录</p>';
    return `<div class="application-list">${apps.map((app)=>{
        const [label, labelClass] = parentAppLabel(app.status);
        const invoice = S.invoices.find((item)=>item.applicationId === app.id);
        const courseNames = app.courseIds.map((id)=>courseDisplayTitle(courseById(id))).filter(Boolean).join('、');
        return `<article class="application-card">
      <div class="application-card-head"><div><p class="item-title">${app.student}</p><p class="item-meta">${app.grade} · ${courseNames || '未选择课程'}</p></div><span class="status ${labelClass}">${label}</span></div>
      <p class="item-meta">付款偏好：${applicationPaymentPreference(app) || '未选择'}</p>
      <p class="application-next">${parentNextAction(app)}</p>
      <p class="item-meta">${parentApplicationNote(app)}</p>
      ${progressTimeline(parentProgress(app))}
      <div class="application-card-actions">
        ${invoice && canParentPay(app) ? `<button class="button primary" data-pay="${invoice.id}">查看付款说明</button>` : '<span class="tiny">付款尚未开放。学校确认后会在这张申请卡里显示入口。</span>'}
      </div>
    </article>`;
    }).join('')}</div>`;
}
function childrenPage() {
    const rows = S.students.map((student)=>{
        const appCount = parentApplications().filter((app)=>app.studentId === student.id).length;
        const transportCount = S.transportRequests.filter((request)=>request.studentId === student.id).length;
        return `<article class="child-card">
      <div class="application-card-head"><div><p class="item-title">${student.name}</p><p class="item-meta">${student.grade || '年级待填'} · ${student.school || '学校待填'}</p></div><div class="mini-avatar">${initials(student.name)}</div></div>
      <div class="child-detail-grid">
        <div><small>生日</small><strong>${student.birthdate || '未填写'}</strong></div>
        <div><small>过敏 / 注意事项</small><strong>${student.allergies || '无'}</strong></div>
        <div><small>课程申请</small><strong>${appCount} 个</strong></div>
        <div><small>接送申请</small><strong>${transportCount} 个</strong></div>
      </div>
      <div class="application-card-actions">
        <button class="button secondary" data-child-edit="${student.id}">编辑档案</button>
        <button class="button primary" data-child-course="${student.id}">添加课程</button>
        <button class="button secondary" data-child-transport="${student.id}">申请接送</button>
      </div>
    </article>`;
    }).join('');
    return `${head('CHILDREN', '孩子档案', '先添加孩子资料，再为孩子添加课程和接送申请。', '<button class="button primary" data-child-new>＋ 添加孩子</button>')}
    <section class="card">
      <div class="section-title"><div><h2>我的孩子</h2><p>学校、年级、生日和注意事项都归属于孩子档案。</p></div></div>
      ${rows ? `<div class="child-grid">${rows}</div>` : '<p class="muted">还没有孩子档案。请先添加孩子，再申请课程或接送服务。</p>'}
    </section>`;
}
function coursesPage() {
    const visibleCourses = courses.filter((course)=>course.cat !== '课后班' && (S.role === 'admin' || course.status !== 'closed'));
    const filterNames = [
        '全部',
        '中文',
        '数学',
        '美术',
        '舞蹈',
        '阅读',
        'Camp'
    ];
    return `${head('APPLICATION', S.role === 'admin' ? '课程管理' : '提交课程申请', S.role === 'admin' ? '管理员维护开放课程、容量、费用，并安排授课老师。' : '选择意向课程后提交申请；不会立即生成账单或付款链接。', S.role === 'admin' ? '<button class="button primary" data-course-new>＋ 新建课程</button>' : '')}
    ${termSelector()}
    ${S.role === 'admin' ? courseEnrollmentSummary(visibleCourses) : ''}
    <div class="toolbar"><div class="search">⌕ <input id="search" placeholder="搜索课程..."></div><div class="filters">${filterNames.map((name, index)=>`<button data-filter="${name}" class="${index ? '' : 'active'}">${name}</button>`).join('')}</div></div>
    <div class="course-grid">${visibleCourses.map(courseCard).join('')}</div>`;
}
function courseEnrollmentSummary(courseList) {
    const groups = new Map();
    courseList.forEach((course)=>{
        if ([
            '中文',
            '数学'
        ].includes(course.cat)) {
            gradeLabels.forEach((grade)=>groups.set(`${course.cat}:${grade}`, {
                    subject: courseDisplayTitle(course),
                    grade,
                    course
                }));
        } else {
            groups.set(`${course.cat}:${course.id}`, {
                subject: courseDisplayTitle(course),
                grade: '-',
                course
            });
        }
    });
    const rows = [
        ...groups.values()
    ].map((group)=>{
        const courseApps = filteredApplications().filter((app)=>app.courseIds.includes(group.course.id) && (group.grade === '-' || applicationCourseLevel(app) === group.grade));
        const pending = courseApps.filter((app)=>[
                'submitted',
                'under_review',
                'waitlisted'
            ].includes(app.status)).length;
        const accepted = courseApps.filter((app)=>[
                'accepted',
                'payment_open',
                'invoiced',
                'paid',
                'enrolled'
            ].includes(app.status)).length;
        const enrolled = S.enrollments.filter((enrollment)=>enrollment.courseId === group.course.id && termMatches(enrollment) && (group.grade === '-' || normalizeGradeLabel(enrollment.grade) === group.grade)).length;
        return [
            group.subject,
            group.grade,
            String(courseApps.length),
            String(pending),
            String(accepted),
            String(enrolled)
        ];
    });
    return `<section class="card table-card"><div class="section-title"><div><h2>课程人数</h2><p>按科目和年级统计，每个孩子算一人。</p></div></div>${table(rows, [
        '科目',
        '年级',
        '总申请',
        '待处理',
        '通过',
        '正式报名'
    ])}</section>`;
}
function courseCard(course) {
    const open = course.status !== 'closed';
    const months1 = course.billingMonths || 4.5;
    const billingNote = courseAllowsMonthly(course) ? `${course.term} · 可按月或整学期付款 · 整学期约 ${usd(courseSemesterTuition(course, months1))}${course.bookFee ? ` · 书本费 ${usd(course.bookFee)}` : ''}` : `${course.term} · 整学期价格${course.bookFee ? ` · 书本费 ${usd(course.bookFee)}` : ''}`;
    return `<article class="course-card" data-cat="${course.cat}" data-key="${course.title} ${course.en}">
    <div class="course-cover ${course.color}"><span>${course.icon}</span><i>${course.cat}</i></div>
    <div class="course-body"><small>${course.en}</small><h2>${courseDisplayTitle(course)}</h2><p>${course.desc}</p>
      <ul><li>▣ ${courseDisplayTime(course)}</li><li>♙ ${course.teacher}</li></ul>
      <div class="course-footer"><div><strong>${usd(course.price)}${courseBillingUnit(course)}</strong><small>${billingNote}</small></div>
        ${S.role === 'admin' ? `<div class="admin-actions"><span class="status ${open ? 'paid' : 'pending'}">${open ? 'open' : 'closed'}</span><button class="button secondary" data-course-toggle="${course.id}">${open ? '关闭报名' : '开放报名'}</button><button class="button secondary" data-course-edit="${course.id}">编辑课程</button></div>` : `<button class="button primary" data-apply="${course.id}">申请</button>`}
      </div>
      ${S.role === 'admin' ? `<div class="seats"><span style="width:${100 - course.seats * 7}%"></span><small>剩余 ${course.seats} 个名额</small></div>` : ''}
    </div>
  </article>`;
}
function messagesPage() {
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) return portalMessagesPage();
    const names = {
        cn1: '马立平中文',
        math2: '新加坡数学',
        office: '招生办公室'
    };
    const msgs = S.messages.filter((message)=>message[0] === S.thread);
    return `${head('MESSAGES', '家校消息', '招生、课程和班级沟通集中在一个安全的地方')}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>对话</h3><button class="icon-button">＋</button></div>${[
        [
            'office',
            '招生办公室',
            '管理员'
        ],
        [
            'cn1',
            '马立平中文',
            '申老师'
        ],
        [
            'math2',
            '新加坡数学',
            '杨老师'
        ]
    ].map((thread)=>`<button data-thread="${thread[0]}" class="${S.thread === thread[0] ? 'active' : ''}"><div class="mini-avatar">${thread[1][0]}</div><div><strong>${thread[1]}</strong><span>${thread[2]} · 点击查看消息</span></div></button>`).join('')}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${names[S.thread][0]}</div><div><strong>${names[S.thread]}</strong><span>${S.thread === 'office' ? '招生沟通' : '12 位家长 · 老师'}</span></div></div><div class="chat-body"><div class="date-chip">今天</div>${msgs.length ? msgs.map((m)=>`<div class="message ${m[4] ? 'mine' : ''}"><small>${m[1]} · ${m[2]}</small><p>${m[3]}</p></div>`).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="输入消息..."><button class="send-button">➤</button></form></section>
    </div>`;
}
function portalMessagesPage() {
    const parentIds = [
        ...new Set(S.portalMessages.map((message)=>message.parentId).filter(Boolean))
    ];
    if (S.role === 'parent') {
        S.thread = S.user?.id || 'office';
    } else if (S.role === 'admin' && (!S.thread || S.thread === 'office' || !parentIds.includes(S.thread))) {
        S.thread = parentIds[0] || '';
    }
    const activeParentId = S.role === 'admin' ? S.thread : S.user?.id;
    const msgs = S.portalMessages.filter((message)=>message.parentId === activeParentId);
    const activeParentName = msgs[0]?.parent || '家长';
    const threads = S.role === 'admin' ? parentIds.map((parentId)=>{
        const latest = [
            ...S.portalMessages
        ].reverse().find((message)=>message.parentId === parentId);
        return [
            parentId,
            latest?.parent || '家长',
            latest?.body || '点击查看消息'
        ];
    }) : [
        [
            'office',
            '招生办公室',
            '招生沟通'
        ]
    ];
    return `${head('MESSAGES', '家校消息', '家长和招生办公室的消息会保存到系统里。')}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>对话</h3></div>${threads.length ? threads.map((thread)=>`<button data-thread="${thread[0]}" class="${(S.role === 'admin' ? S.thread === thread[0] : true) ? 'active' : ''}"><div class="mini-avatar">${initials(thread[1])}</div><div><strong>${thread[1]}</strong><span>${thread[2]}</span></div></button>`).join('') : '<p class="muted" style="padding:18px">暂无消息</p>'}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${S.role === 'admin' ? initials(activeParentName) : '招'}</div><div><strong>${S.role === 'admin' ? activeParentName : '招生办公室'}</strong><span>${S.role === 'admin' ? '家长对话' : '招生沟通'}</span></div></div><div class="chat-body"><div class="date-chip">消息记录</div>${msgs.length ? msgs.map((m)=>`<div class="message ${m.senderId === S.user?.id ? 'mine' : ''}"><small>${m.senderName} · ${m.timeLabel}</small><p>${m.body}</p></div>`).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="${S.role === 'admin' && !activeParentId ? '暂无家长消息' : '输入消息...'}" ${S.role === 'admin' && !activeParentId ? 'disabled' : ''}><button class="send-button" ${S.role === 'admin' && !activeParentId ? 'disabled' : ''}>➤</button></form></section>
    </div>`;
}
function galleryPage() {
    const stock = [
        [
            '月饼制作',
            '#b77c52',
            '月'
        ],
        [
            '中文故事时间',
            '#487565',
            '书'
        ],
        [
            '秋日手工',
            '#c3935b',
            '秋'
        ],
        [
            '户外探索',
            '#557c55',
            '行'
        ],
        [
            '趣味数学',
            '#496b82',
            '数'
        ],
        [
            '点心时间',
            '#a45d4c',
            '点'
        ]
    ];
    const homeworkRows = S.homework.map((homework)=>{
        const course = courseById(homework.courseId);
        const published = Boolean(homework.summary?.trim());
        const body = `${homework.title}\n${course?.title || ''} · ${homework.teacher}\n本周 9/21-9/27\n\n${homework.summary || '老师尚未发布本周作业。'}\n\nVisible after sign-in only; homework is not sent by email.`;
        return `<article class="homework-item">
      <div class="course-symbol ${course?.color || 'sun'}">${course?.icon || '作'}</div>
      <div>
        <strong>${homework.title}</strong>
        <span>${course?.title || '课程'} · ${homework.teacher} · ${homework.due}</span>
        <p>${published ? homework.summary : '老师尚未发布本周作业。发布后家长登录即可查看和下载。'}</p>
      </div>
      ${published ? `<a class="button secondary" href="data:text/plain;charset=utf-8,${encodeURIComponent(body)}" download="${homework.filename}">下载</a>` : '<span class="status pending">未发布</span>'}
    </article>`;
    }).join('');
    const parentHomework = S.role === 'parent' ? `<section class="homework-update card">
        <div>
          <span class="eyebrow">Weekly Homework</span>
          <strong>本周作业下载</strong>
          <p>本周 9/21–9/27 · 仅登录后可见，不通过邮件发送</p>
          <small>Visible after sign-in only; homework is not sent by email</small>
        </div>
      </section>
      <section class="homework-list">
        ${homeworkRows}
      </section>` : '';
    return `${head('CLASS MOMENTS', S.role === 'teacher' ? '发布作业、照片和视频' : '日常学习与汇报', S.role === 'teacher' ? '老师发布后，家长端只显示当前班级的最新内容。' : 'Weekly Learning Update', S.role === 'teacher' ? '<label class="button primary" for="photos">▧ 上传课堂内容</label><input id="photos" hidden multiple accept="image/*" type="file">' : '')}
    ${parentHomework}
    <div class="privacy-banner"><b>✓</b><div><strong>隐私相册</strong><span>照片和作业文件应存放在 Supabase private bucket，通过短期 signed URL 访问。</span></div></div>
    <div class="gallery-grid">${S.uploads.map((file)=>`<figure><img src="${file.url}" alt="${file.name}"><figcaption><strong>${file.name}</strong><span>刚刚上传 · 老师端</span></figcaption></figure>`).join('')}${stock.map((item, index)=>`<figure><div class="photo-placeholder" style="background:${item[1]}"><span>${item[2]}</span><i>Glimmer Grove</i></div><figcaption><strong>${item[0]}</strong><span>9月 ${10 - index}日 · 申老师</span></figcaption></figure>`).join('')}</div>`;
}
function table(rows, heads) {
    return `<div class="table-scroll"><table><thead><tr>${heads.map((head)=>`<th>${head}</th>`).join('')}</tr></thead><tbody>${rows.map((row)=>`<tr>${row.map((cell, index)=>`<td>${index === 0 ? `<b>${cell}</b>` : cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function billingPage() {
    const admin = S.role === 'admin';
    const visibleInvoices = admin ? S.invoices : S.invoices.filter((invoice)=>{
        if (!invoice.applicationId) return true;
        const app = S.applications.find((item)=>item.id === invoice.applicationId);
        return app && [
            'payment_open',
            'invoiced',
            'paid',
            'enrolled'
        ].includes(app.status);
    });
    const paidTotal = visibleInvoices.reduce((sum, invoice)=>sum + (invoice.paid || 0), 0);
    const dueTotal = visibleInvoices.reduce((sum, invoice)=>sum + Math.max(0, (invoice.total || 0) - (invoice.paid || 0)), 0);
    const unpaidCount = visibleInvoices.filter((invoice)=>invoice.status !== 'paid').length;
    const rows = visibleInvoices.map((invoice)=>{
        const paid = invoice.status === 'paid';
        const partial = invoice.status === 'partial' || (invoice.paid || 0) > 0 && (invoice.paid || 0) < (invoice.total || 0);
        const balance = Math.max(0, (invoice.total || 0) - (invoice.paid || 0));
        const actions = `<div class="admin-actions"><button class="icon-button" data-invoice="${invoice.id}">▤</button>${admin && !paid ? `<button class="button rust compact-action" data-invoice-confirm="${invoice.id}">确认收款</button>` : ''}</div>`;
        return [
            invoice.id,
            invoice.due,
            invoice.student,
            invoice.item,
            invoice.method,
            `<b>${usd(invoice.total)}</b>`,
            usd(invoice.paid || 0),
            `<b>${usd(balance)}</b>`,
            `<span class="status ${paid ? 'paid' : 'pending'}">${paid ? '已支付' : partial ? 'Partially paid' : '待支付'}</span>`,
            actions
        ];
    });
    return `${head('BILLING', admin ? '财务与账单' : '账单与付款', admin ? 'Morning Star 风格账单模型：invoice、payment、reminder、import、deposit。' : '只有学校确认并开放付款后，账单和付款说明才会显示。')}
    ${admin ? `<div class="stat-grid">${stat('$', '已收款', usd(paidTotal), '已确认到账', 'green')}${stat('◷', '待收款', usd(dueTotal), `${unpaidCount} 张 invoice`, 'gold')}${stat('▣', '付款方式', payLabel(), 'QuickPay/Zelle 或 Stripe', 'rust')}</div>` : `${billingReminderCard()}${paymentGateCard()}`}
    <section class="card table-card"><div class="section-title"><div><h2>${admin ? '最近交易' : 'Invoice 历史'}</h2><p>${visibleInvoices.length} 条可见账单</p></div><button class="button secondary" data-toast="CSV 导出会在管理后台启用">⇩ 导出</button></div>${table(rows, [
        'Invoice',
        '到期',
        '学生',
        '项目',
        '付款方式',
        '总额',
        '已付',
        '余额',
        '状态',
        ''
    ])}</section>`;
}
function paymentGateCard() {
    const openApp = parentApplications().find(canParentPay);
    if (!openApp) {
        return `<div class="payment-card card"><div><span class="eyebrow">PAYMENT LOCKED</span><h2>付款尚未开放</h2><strong>$0.00</strong><p>学校确认并开放付款时，这里才会显示账单。</p></div><div class="card-visual"><span>LOCK</span><span>Review</span><b>Pending</b></div></div>`;
    }
    const invoice = S.invoices.find((item)=>item.applicationId === openApp.id);
    return `<div class="payment-card card"><div><span class="eyebrow">PAYMENT OPEN</span><h2>${openApp.student} 的付款已开放</h2><strong>${usd(invoice?.total || 0)}</strong><p>${invoice?.item || '课程账单'} · ${payLabel()}</p><button class="button cream" data-pay="${invoice?.id}">查看付款说明</button></div><div class="card-visual"><span>PAY</span><span>${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'stripe' ? 'CARD' : 'QuickPay'}</span><b>${invoice?.id || 'Invoice'}</b></div></div>`;
}
function teacherPage() {
    const teacher = currentTeacher();
    const ownCourses = teacherCourses();
    const ownEnrollments = teacherEnrollments();
    const teacherCourseOptions = (ownCourses.length ? ownCourses : courses.slice(0, 2)).map((course)=>`<option value="${course.id}">${courseDisplayTitle(course)}</option>`).join('');
    const latestHomework = S.homework.filter((homework)=>homework.summary?.trim()).slice().reverse();
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] && !teacher) {
        return `${head('TEACHER WORKSPACE', '老师工作台', '请联系管理员把你的登录邮箱添加到老师管理。')}
      <section class="card"><div class="section-title"><div><h2>未绑定老师资料</h2><p>当前登录邮箱：${S.user?.email || 'unknown'}</p></div></div><p class="tiny">管理员需要在“老师管理”里新增老师，并填写同一个 email，然后在课程管理中把课程分配给这位老师。</p></section>`;
    }
    return `${head('TEACHER WORKSPACE', '老师工作台', `${teacher?.full_name || '老师'} 只能看到自己负责的课程和学生。`)}
    <div class="stat-grid">${stat('册', '我的课程', String(ownCourses.length || courses.slice(0, 2).length), '已分配课程', 'green')}${stat('人', '我的学生', String(ownEnrollments.length || roster.length), '正式报名名单', 'gold')}${stat('◌', '消息', '可用', '家校沟通', 'rust')}</div>
    <section class="two-col"><div class="card"><div class="section-title"><h2>我的课程</h2><span>日</span></div>${(ownCourses.length ? ownCourses : courses.slice(0, 2)).map(compactCourse).join('') || '<p class="muted">暂无分配课程</p>'}</div><div class="card quick-actions"><div class="section-title"><h2>快捷操作</h2></div><button data-page="roster"><b>人</b><strong>查看班级名单</strong><span>只显示我的课程学生</span></button><button data-page="messages"><b>◌</b><strong>打开消息</strong><span>查看家校沟通</span></button></div></section>
    <section class="two-col">
      <form class="card auth-form" id="homework-form">
        <div class="section-title"><div><h2>发布本周作业</h2><p>家长登录后可见，不通过邮件发送。</p></div></div>
        <label>课程<select class="field-input" id="homework-course">${teacherCourseOptions}</select></label>
        <label>标题<input id="homework-title" value="Week 1 作业" required></label>
        <label>完成时间<input id="homework-due" value="9/27 前完成" required></label>
        <label>作业内容<textarea id="homework-summary" class="demo-textarea" placeholder="请老师输入本周作业内容..." required></textarea></label>
        <button class="button primary wide" type="submit">发布作业</button>
      </form>
      <div class="card">
        <div class="section-title"><div><h2>已发布作业</h2><p>${latestHomework.length} 条已发布</p></div></div>
        ${latestHomework.length ? latestHomework.map((homework)=>`<div class="notice"><div class="mini-avatar">作</div><div><strong>${homework.title}</strong><small>${courseById(homework.courseId)?.title || '课程'} · ${homework.due}</small><p>${homework.summary}</p></div></div>`).join('') : '<p class="muted">还没有发布本周作业。</p>'}
      </div>
    </section>`;
}
function teachersPage() {
    const rows = S.teachers.map((teacher)=>[
            teacher.full_name,
            teacher.email || '未填写',
            teacher.profile_id ? '<span class="status paid">已绑定账号</span>' : teacher.email ? '<span class="status pending">邮箱匹配模式</span>' : '<span class="status pending">未填写邮箱</span>',
            courses.filter((course)=>course.teacherId === teacher.id).map(courseDisplayTitle).join('<br>') || '暂未安排',
            `<span class="status ${teacher.active ? 'paid' : 'pending'}">${teacher.active ? 'Active' : 'Inactive'}</span>`
        ]);
    return `${head('TEACHERS', '老师管理', '创建老师资料，并在课程管理中把老师分配到课程。', '<button class="button primary" data-teacher-new>＋ 新增老师</button>')}
    <section class="card table-card"><div class="section-title"><div><h2>老师列表</h2><p>${S.teachers.length} 位老师 · 老师登录邮箱需与这里一致</p></div></div>${table(rows, [
        '老师',
        'Email',
        '账号绑定',
        '负责课程',
        '状态'
    ])}</section>`;
}
function compactCourse(course) {
    return `<div class="compact-course"><div class="course-symbol ${course.color}">${course.icon}</div><div><strong>${courseDisplayTitle(course)}</strong><span>◷ ${courseDisplayTime(course)}</span><small>${course.teacher}</small></div><b>›</b></div>`;
}
function rosterPage() {
    const teacher = currentTeacher();
    const rows = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] && teacher ? teacherEnrollments().map((enrollment)=>[
            enrollment.student,
            enrollment.grade,
            enrollment.courseTitle,
            enrollment.school,
            enrollment.allergies,
            `<span class="status paid">${enrollment.status}</span>`
        ]) : roster.map((row)=>[
            row[0],
            row[1],
            'Demo Course',
            row[3],
            row[4],
            '<span class="status paid">已签到</span>'
        ]);
    return `${head('CLASS ROSTER', '班级名单', '老师端只显示自己负责课程里的正式报名学生。')}<section class="card"><div class="section-title"><div><h2>学生名单</h2><p>${rows.length} 名学生</p></div><button class="button primary" data-toast="今日签到已保存">✓ 完成签到</button></div>${rows.length ? table(rows, [
        '学生',
        '年级',
        '课程',
        '学校',
        '过敏信息',
        '状态'
    ]) : '<p class="muted">暂无正式报名学生。管理员确认收款后会生成 roster。</p>'}</section>`;
}
function adminPage() {
    const apps = filteredApplications();
    const activeApps = apps.filter((app)=>![
            'withdrawn',
            'declined'
        ].includes(app.status));
    const submitted = activeApps.length;
    const accepted = activeApps.filter((app)=>[
            'accepted',
            'payment_open',
            'invoiced',
            'paid',
            'enrolled'
        ].includes(app.status)).length;
    const paymentOpen = activeApps.filter((app)=>[
            'payment_open',
            'invoiced',
            'paid',
            'enrolled'
        ].includes(app.status)).length;
    const enrolled = apps.filter((app)=>app.status === 'enrolled').length;
    return `${head('ADMIN DASHBOARD', '招生与运营总览', '处理申请、开放付款，并确认报名。', '<button class="button primary" data-page="applications">处理申请</button>')}
    ${termSelector()}
    <div class="stat-grid admin-stats">${stat('审', 'submitted', String(submitted), '总有效申请', 'gold')}${stat('✓', 'accepted', String(accepted), '已通过及之后', 'green')}${stat('$', 'payment open', String(paymentOpen), '付款开放及之后', 'rust')}${stat('人', 'enrolled', String(enrolled), '正式报名', 'blue')}</div>
    <section class="two-col"><div class="card enrollment-chart"><div class="section-title"><div><h2>申请状态</h2><p>当前招生漏斗</p></div><span class="pill">Status</span></div>${statusCountTimeline({
        submitted,
        accepted,
        paymentOpen,
        enrolled
    })}</div><div class="card capacity"><div class="section-title"><h2>课程容量</h2><button class="text-button" data-page="courses">管理</button></div>${courses.filter((course)=>course.cat !== '课后班').map((course)=>`<div class="capacity-row"><div><strong>${courseDisplayTitle(course)}</strong><small>${12 - course.seats} / 12</small></div><div><span style="width:${(12 - course.seats) / 12 * 100}%"></span></div></div>`).join('')}</div></section>
    <section class="card table-card"><div class="section-title"><div><h2>最近申请</h2><p>submitted / accepted / payment open / enrolled</p></div><button class="text-button" data-page="applications">查看全部 ›</button></div>${applicationAdminTable()}</section>`;
}
function applicationsPage() {
    return `${head('APPLICATIONS', '申请管理', '管理员在这里通过申请、撤回申请、开放付款，并确认报名。')}
    ${termSelector()}
    <div class="stat-grid admin-stats">${stat('审', '课程申请', String(filteredApplications().length), '课程 / Open Day / 付款', 'gold')}${stat('车', '接送申请', String(S.transportRequests.length), '放学接送服务', 'blue')}${stat('孩', '孩子档案', String(S.students.length), '家长已添加孩子', 'green')}${stat('$', '待付款', String(S.invoices.filter((invoice)=>invoice.status !== 'paid').length), '开放付款后生成', 'rust')}</div>
    <section class="card table-card"><div class="section-title"><div><h2>课程申请队列</h2><p>${filteredApplications().length} 个课程申请</p></div><button class="button secondary" data-toast="生产版会导出 CSV">⇩ 导出</button></div>${applicationAdminTable()}</section>
    <section class="card table-card"><div class="section-title"><div><h2>接送申请队列</h2><p>${S.transportRequests.length} 个接送申请</p></div><button class="button secondary" data-page="transport">打开接送管理</button></div>${adminTransportTable()}</section>`;
}
function transportPage() {
    if (S.role === 'admin') return adminTransportPage();
    const requests = S.transportRequests.filter((request)=>request.parentId === S.user?.id);
    const selectedTransportStudent = S.students.find((student)=>student.id === S.transportStudentId) || S.students[0];
    const studentOptions = S.students.map((student)=>`<option value="${student.id}" ${selectedTransportStudent?.id === student.id ? 'selected' : ''}>${student.name} · ${student.school || '学校待填'}</option>`).join('');
    const firstStudent = selectedTransportStudent;
    const firstSchool = firstStudent?.school || '';
    const firstPrice = firstSchool ? transportPriceForSchool(firstSchool) : '请先补全孩子学校';
    const duplicateTransport = firstStudent ? hasActiveTransportRequest(firstStudent.id) : false;
    const rows = requests.map((request)=>{
        const statusClass = request.status === 'approved' || request.status === 'active' ? 'paid' : 'pending';
        return [
            request.student,
            request.schoolName,
            request.serviceType,
            request.scheduleNote || '无',
            `<span class="status ${statusClass}">${transportStatusLabel(request.status)}</span>`
        ];
    });
    return `${head('TRANSPORT', '接送服务申请', '接送服务单独申请，学校确认后会联系你。')}
    <section class="two-col">
      <form class="card auth-form" id="transport-form">
        <div class="section-title"><div><h2>提交接送申请</h2><p>请选择孩子；学校会自动使用孩子资料里的学校。</p></div></div>
        <label>孩子<select class="field-input" id="transport-student" required>${studentOptions || '<option value="">请先添加孩子</option>'}</select></label>
        <div class="selected-program"><div class="mini-avatar">校</div><div><strong id="transport-school-summary">${firstSchool || '学校待填'}</strong><span>来自孩子资料。学校不对时，请先修改孩子资料。</span></div></div>
        <div class="demo-payment"><b>$</b><div><strong>接送价格</strong><span id="transport-price">${firstPrice}</span></div></div>
        ${duplicateTransport ? '<div class="demo-payment"><b>!</b><div><strong>已有接送申请</strong><span>这个孩子已有待处理、已批准或进行中的接送申请，请勿重复提交。</span></div></div>' : ''}
        <label>接送说明<textarea class="demo-textarea" id="transport-note" placeholder="Dismissal 方式、老师姓名、日期、特殊注意事项..."></textarea></label>
        <button class="button primary wide" type="submit" ${duplicateTransport || !firstStudent ? 'disabled' : ''}>${duplicateTransport ? '已提交申请' : '提交申请'}</button>
      </form>
      <section class="card table-card"><div class="section-title"><div><h2>我的接送申请</h2><p>${requests.length} 条记录</p></div></div>${rows.length ? table(rows, [
        '孩子',
        '学校',
        '类型',
        '说明',
        '状态'
    ]) : '<p class="muted">暂无接送申请。</p>'}</section>
    </section>`;
}
function adminTransportPage() {
    return `${head('TRANSPORT', '接送申请管理', '查看家长提交的接送服务申请，并由管理员审批。')}
    <section class="card table-card"><div class="section-title"><div><h2>接送申请</h2><p>${S.transportRequests.length} 条请求</p></div></div>${adminTransportTable()}</section>`;
}
function adminTransportTable() {
    const sortedRequests = [
        ...S.transportRequests
    ].sort((a, b)=>(a.schoolName || '').localeCompare(b.schoolName || '') || (a.student || '').localeCompare(b.student || ''));
    const rows = sortedRequests.map((request)=>{
        const statusClass = request.status === 'approved' || request.status === 'active' ? 'paid' : 'pending';
        const actions = request.status === 'pending' ? `<div class="admin-actions"><button class="button secondary compact-action" data-transport-action="${request.id}:approved">批准</button><button class="button secondary compact-action" data-transport-action="${request.id}:declined">拒绝</button></div>` : request.status === 'approved' ? `<div class="admin-actions"><button class="button primary compact-action" data-transport-action="${request.id}:active">标记进行中</button></div>` : '';
        return [
            request.parent,
            request.student,
            request.schoolName,
            request.serviceType,
            request.scheduleNote || '无',
            `<span class="status ${statusClass}">${transportStatusLabel(request.status)}</span>`,
            actions
        ];
    });
    return rows.length ? table(rows, [
        '家长',
        '孩子',
        '学校',
        '类型',
        '说明',
        '状态',
        '操作'
    ]) : '<p class="muted">暂无接送申请。</p>';
}
function transportStatusLabel(status) {
    return ({
        pending: '待审批',
        approved: '已批准',
        declined: '已拒绝',
        active: '进行中',
        completed: '已完成'
    })[status] || status;
}
function hasActiveTransportRequest(studentId) {
    return S.transportRequests.some((request)=>request.studentId === studentId && [
            'pending',
            'approved',
            'active'
        ].includes(request.status));
}
function applicationAdminTable() {
    const visibleApps = filteredApplications();
    const rows = visibleApps.map((app)=>{
        const [label, labelClass] = adminStatusLabel(app);
        return [
            app.id,
            app.parent,
            app.student,
            app.courseIds.map((id)=>courseDisplayTitle(courseById(id))).filter(Boolean).join('<br>'),
            applicationPaymentPreference(app) || '未选择',
            `<span class="status ${labelClass}">${label}</span>`,
            adminActions(app)
        ];
    });
    return table(rows, [
        '申请',
        '家长',
        '学生',
        '课程',
        '付款偏好',
        '状态',
        '操作'
    ]);
}
function adminActions(app) {
    const controls = [];
    if (app.status === 'submitted') {
        controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:review">开始审核</button><button class="button danger compact-action" data-app-action="${app.id}:withdraw">撤回</button>`);
    }
    if (app.status === 'under_review') {
        controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:accept">通过</button><button class="button secondary compact-action" data-app-action="${app.id}:waitlist">候补</button><button class="button secondary compact-action" data-app-action="${app.id}:submit">退回待审核</button>`);
    }
    if (app.status === 'waitlisted') {
        controls.push(`<button class="button secondary compact-action" data-app-action="${app.id}:accept">通过</button><button class="button warning compact-action" data-app-action="${app.id}:waitlist">候补</button><button class="button danger compact-action" data-app-action="${app.id}:withdraw">撤回</button>`);
    }
    if (app.status === 'accepted') controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:openpay">开放付款</button>`);
    if (app.status === 'payment_open' && !invoicePaidForApplication(app)) controls.push(`<button class="button rust compact-action" data-app-action="${app.id}:confirm">确认收款</button>`);
    if (app.status !== 'enrolled' && invoicePaidForApplication(app)) controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:finalize">Finalize Enrollment</button>`);
    return `<div class="admin-actions">${controls.join('')}</div>`;
}
function enrollmentsPage() {
    const rows = S.enrollments.map((enrollment)=>[
            enrollment.student,
            enrollment.grade,
            enrollment.courseTitle,
            enrollment.teacherName || 'TBD',
            enrollment.school,
            `<span class="status paid">${enrollment.status}</span>`
        ]);
    return `${head('ENROLLMENTS', '正式报名', '付款确认后生成的真实 enrollment 名单。', '<button class="button secondary" data-backup-csv>⇩ 导出 CSV</button>')}<section class="card table-card"><div class="section-title"><div><h2>正式报名名单</h2><p>${rows.length} 条 enrollment</p></div></div>${rows.length ? table(rows, [
        '学生',
        '年级',
        '课程',
        '老师',
        '学校',
        '状态'
    ]) : '<p class="muted">暂无正式报名。Admin 确认收款后会自动生成。</p>'}</section>`;
}
function backupPage() {
    const counts = [
        [
            '课程',
            courses.length
        ],
        [
            '老师',
            S.teachers.length
        ],
        [
            '学生',
            S.students.length
        ],
        [
            '申请',
            S.applications.length
        ],
        [
            '正式报名',
            S.enrollments.length
        ],
        [
            '账单',
            S.invoices.length
        ],
        [
            '付款',
            S.payments.length
        ]
    ];
    return `${head('BACKUP', '数据备份', '导出当前系统核心数据，适合保存到本地或上传到 Google Drive。', '<div class="admin-actions"><button class="button primary" data-backup-json>⇩ 导出 JSON</button><button class="button secondary" data-backup-csv>⇩ 导出 CSV</button></div>')}
    <div class="stat-grid admin-stats">${counts.map(([label, value], index)=>stat(index % 2 ? '▣' : '✓', label, String(value), '当前已加载记录', index % 3 === 0 ? 'green' : index % 3 === 1 ? 'gold' : 'blue')).join('')}</div>
    <section class="card table-card"><div class="section-title"><div><h2>备份内容</h2><p>这不是数据库恢复工具，但能保留每次误操作前后的完整业务快照。</p></div></div>
      ${table([
        [
            'courses',
            '课程、费用、容量、授课老师'
        ],
        [
            'teachers',
            '老师资料和绑定邮箱'
        ],
        [
            'terms',
            '学期设置'
        ],
        [
            'students',
            '学生资料'
        ],
        [
            'applications',
            '申请状态和审核信息'
        ],
        [
            'enrollments',
            '正式报名名单'
        ],
        [
            'invoices',
            '账单和付款状态'
        ],
        [
            'payments',
            'QuickPay/Zelle/Stripe 收款记录'
        ]
    ], [
        '数据集',
        '说明'
    ])}
    </section>`;
}
function applicationModal(course) {
    const preferred = S.students.find((student)=>student.id === S.applicationStudentId && !hasActiveCourseApplication(student.id, course.id));
    const selectedStudent = preferred || S.students.find((student)=>!hasActiveCourseApplication(student.id, course.id)) || null;
    const months1 = course.billingMonths || 4.5;
    const priceSummary = courseAllowsMonthly(course) ? `${usd(course.price)} / month · 可一次性付清或按月支付 · 整学期约 ${usd(courseSemesterTuition(course, months1))}` : `${usd(course.price)} / semester · 仅整学期付款`;
    const levelOptions = gradeLabels.map((grade)=>`<option value="${grade}">${grade}</option>`).join('');
    const needsCourseLevel = [
        '中文',
        '数学'
    ].includes(course.cat);
    const courseLevelField = needsCourseLevel ? `<label class="field-label">课程级别</label><select class="field-input" id="course-level" required><option value="">请选择课程级别</option>${levelOptions}</select>` : '';
    const studentPicker = S.students.length ? `<label class="field-label">选择孩子</label><div class="student-picker">${S.students.map((student)=>{
        const alreadyApplied = hasActiveCourseApplication(student.id, course.id);
        return `<button class="student-option ${selectedStudent?.id === student.id ? 'selected' : ''}" data-student-pick="${student.id}" ${alreadyApplied ? 'disabled' : ''}><div class="mini-avatar">${initials(student.name)}</div><div><strong>${student.name}</strong><span>${alreadyApplied ? '已申请这门课' : `${student.grade || '年级待填'} · ${student.school || '学校待填'}`}</span></div></button>`;
    }).join('')}</div>` : '<div class="order-box"><h3>请先添加孩子档案</h3><p class="tiny">孩子姓名、年级、学校和注意事项需要先保存在孩子档案里。</p><button class="button primary" data-page="children" data-close>去添加孩子</button></div>';
    return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">APPLICATION</span><h2>提交申请</h2></div><button class="icon-button" data-close>×</button></div>
    <div class="steps"><span class="active">1 学生</span><i></i><span>2 意向</span><i></i><span>3 提交</span></div>
    <div class="modal-content" id="flow"><div class="selected-program"><div class="course-symbol ${course.color}">${course.icon}</div><div><strong>${courseDisplayTitle(course)}</strong><span>${courseDisplayTime(course)} · ${priceSummary}</span></div></div>
      ${studentPicker}
      ${courseLevelField}
    </div>
    <div class="modal-actions"><button class="button secondary" data-close>取消</button><button class="button primary wide" id="next">继续</button></div></div></div>`;
}
function studentModal(student = {}) {
    const { firstName, lastName } = splitStudentName(student.name || '');
    const gradeOptions = gradeLabels.map((grade)=>`<option value="${grade}" ${normalizeGradeLabel(student.grade) === grade ? 'selected' : ''}>${grade}</option>`).join('');
    const selectedSchool = normalizeSchoolName(student.school || '');
    const schoolOptions = transportSchools.map(([school])=>`<option value="${school}" ${selectedSchool === school ? 'selected' : ''}>${school}</option>`).join('');
    return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">CHILD PROFILE</span><h2>${student.id ? '编辑孩子档案' : '添加孩子'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="student-form">
      <input type="hidden" id="profile-student-id" value="${student.id || ''}">
      <div class="form-grid">
        <label>First name<input class="field-input" id="profile-student-first-name" required value="${firstName}" placeholder="First name"></label>
        <label>Last name<input class="field-input" id="profile-student-last-name" required value="${lastName}" placeholder="Last name"></label>
      </div>
      <label>年级<select class="field-input" id="profile-student-grade" required><option value="">请选择年级</option>${gradeOptions}</select></label>
      <label>学校<select class="field-input" id="profile-student-school" required><option value="">请选择学校</option>${schoolOptions}</select></label>
      <label>生日<input class="field-input" id="profile-student-birthdate" type="date" value="${student.birthdate || ''}"></label>
      <label>过敏 / 注意事项<input class="field-input" id="profile-student-allergies" value="${student.allergies || ''}" placeholder="None"></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存孩子</button></div>
    </form></div></div>`;
}
function courseModal(course = {}) {
    const teacherOptions = [
        '<option value="">TBD</option>'
    ].concat(S.teachers.map((teacher)=>`<option value="${teacher.id}" ${course.teacherId === teacher.id ? 'selected' : ''}>${teacher.full_name}</option>`)).join('');
    const termOptions = S.terms.map((term)=>`<option value="${term.id}" ${course.termId === term.id ? 'selected' : ''}>${term.name || `${term.year} ${term.season}`}</option>`).join('');
    const selectedTerm = S.terms.find((term)=>term.id === course.termId) || S.terms[0];
    const billingMonths = course.billingMonths || selectedTerm?.billing_months || selectedTerm?.billingMonths || 4.5;
    return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">COURSE</span><h2>${course.id ? '编辑课程' : '新建课程'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="course-form">
      <input type="hidden" id="course-id" value="${course.id || ''}">
      <label>课程名称<input class="field-input" id="course-title" required value="${courseDisplayTitle(course) || ''}" placeholder="马立平中文"></label>
      <label>类别<select class="field-input" id="course-category"><option ${course.cat === '中文' ? 'selected' : ''}>中文</option><option ${course.cat === '数学' ? 'selected' : ''}>数学</option><option ${course.cat === '美术' ? 'selected' : ''}>美术</option><option ${course.cat === '舞蹈' ? 'selected' : ''}>舞蹈</option><option ${course.cat === '阅读' ? 'selected' : ''}>阅读</option><option ${course.cat === 'Camp' ? 'selected' : ''}>Camp</option></select></label>
      <label>授课老师<select class="field-input" id="course-teacher">${teacherOptions}</select></label>
      <div class="form-grid"><label>学期<select class="field-input" id="course-term">${termOptions}</select></label><label>本学期月数<input class="field-input" id="term-billing-months" type="number" min="1" max="12" step="0.5" value="${billingMonths}"></label></div>
      <label>星期<input class="field-input" id="course-weekday" value="${course.weekday || ''}" placeholder="周六"></label>
      <div class="form-grid"><label>开始时间<input class="field-input" id="course-starts" type="time" value="${course.startsAt || ''}"></label><label>结束时间<input class="field-input" id="course-ends" type="time" value="${course.endsAt || ''}"></label></div>
      <div class="form-grid"><label>容量<input class="field-input" id="course-capacity" type="number" min="1" value="${course.capacity || 12}"></label><label>状态<select class="field-input" id="course-status"><option value="open" ${course.status !== 'closed' ? 'selected' : ''}>open</option><option value="closed" ${course.status === 'closed' ? 'selected' : ''}>closed</option></select></label></div>
      <div class="form-grid"><label>学费（中文为月费，其他为整学期）<input class="field-input" id="course-tuition" type="number" min="0" step="1" value="${course.price || 0}"></label><label>书本费<input class="field-input" id="course-book-fee" type="number" min="0" step="1" value="${course.bookFee || 0}"></label></div>
      <label>地点<input class="field-input" id="course-location" value="${course.location || ''}" placeholder="教室 / 校区"></label>
      <label>课程介绍<textarea id="course-description" class="demo-textarea" placeholder="课程简介...">${course.desc || ''}</textarea></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存课程</button></div>
    </form></div></div>`;
}
function teacherModal() {
    return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">TEACHER</span><h2>新增老师</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="teacher-form">
      <label>老师姓名<input class="field-input" id="teacher-name" required placeholder="Teacher full name"></label>
      <label>Email<input class="field-input" id="teacher-email" type="email" placeholder="teacher@example.com"></label>
      <label class="check-row"><input id="teacher-active" type="checkbox" checked><div><strong>Active</strong><span>启用后可安排到课程。</span></div></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存老师</button></div>
    </form></div></div>`;
}
function paymentPlanModal(applicationId) {
    const app = S.applications.find((item)=>item.id === applicationId);
    const months1 = applicationBillingMonths(app);
    const canMonthly = app && applicationAllowsMonthly(app);
    const courseSummary = app?.courseIds.map((courseId)=>courseDisplayTitle(courseById(courseId))).filter(Boolean).join('、') || '课程';
    return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">PAYMENT</span><h2>开放付款</h2></div><button class="icon-button" data-close>×</button></div>
    <div class="modal-content">
      <p class="muted">${courseSummary}。中文课价格按月保存，Full Semester 会按 ${months1} 个月计算；其他课程价格为整学期。</p>
      <div class="student-picker">
        <button class="student-option" data-payment-plan="${applicationId}:semester"><div class="mini-avatar">$</div><div><strong>Full Semester</strong><span>中文课按月费 × 学期月数；其他课程按整学期价格；包含一次性费用。</span></div></button>
        ${canMonthly ? `<button class="student-option" data-payment-plan="${applicationId}:monthly"><div class="mini-avatar">$</div><div><strong>Monthly</strong><span>中文课按月费生成月度账单；其他课程仍按整学期收费。</span></div></button>` : '<div class="student-option disabled"><div class="mini-avatar">$</div><div><strong>Monthly 不适用</strong><span>这个申请没有中文课或已批准接送服务。</span></div></div>'}
      </div>
    </div>
    <div class="modal-actions"><button class="button secondary" data-close>取消</button></div></div></div>`;
}
function invoiceModal(invoice) {
    const app = invoice.applicationId ? S.applications.find((item)=>item.id === invoice.applicationId) : null;
    const locked = app && !canParentPay(app);
    const lineItems = invoice.items?.length ? invoice.items.map((item)=>[
            item.description,
            '1',
            usd(item.amount)
        ]) : [
        [
            invoice.item,
            '1',
            usd(invoice.total)
        ]
    ];
    const confirmAction = S.role === 'admin' && invoice.status !== 'paid' ? `<button class="button rust" data-invoice-confirm="${invoice.id}">确认收款</button>` : '';
    return `<div class="modal-layer" id="modal"><div class="modal invoice-modal"><div class="modal-head no-print"><h2>Invoice</h2><button class="icon-button" data-close>×</button></div><div class="invoice-paper"><div class="invoice-brand">${brand()}<div><b>${invoice.id}</b><span>${invoice.status.toUpperCase()}</span></div></div><div class="invoice-meta"><div><small>BILL TO</small><strong>${invoice.parent}</strong><span>${invoice.student} · Family Account</span></div><div><small>DUE</small><strong>${invoice.due}</strong><span>${locked ? 'Payment locked' : 'Payment open'}</span></div></div>${table(lineItems, [
        'Description',
        'Qty',
        'Amount'
    ])}<div class="invoice-total"><span>Total</span><b>${usd(invoice.total)}</b><span>Amount paid</span><b>${usd(invoice.paid)}</b><span>Amount due</span><b>${usd(Math.max(0, invoice.total - invoice.paid))}</b></div>${locked ? '<p class="tiny">付款尚未开放。请等待学校通知。</p>' : paymentPanel(invoice.total, invoice.id)}<footer><p>Thank you for learning and growing with us.</p><span>Glimmer Grove Academy · QuickPay/Zelle memo must include invoice id</span></footer></div><div class="modal-actions no-print"><button class="button secondary" data-close>关闭</button>${confirmAction}<button class="button primary" onclick="print()">打印 / 保存 PDF</button></div></div></div>`;
}
function paymentConfirmModal(invoice) {
    const balance = Math.max(0, (invoice?.total || 0) - (invoice?.paid || 0));
    return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">PAYMENT</span><h2>记录收款</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="payment-confirm-form">
      <input type="hidden" id="payment-invoice-id" value="${invoice?.id || ''}">
      <div class="order-box">
        <div><span>Invoice</span><b>${invoice?.id || ''}</b></div>
        <div><span>Total</span><b>${usd(invoice?.total || 0)}</b></div>
        <div><span>已付</span><b>${usd(invoice?.paid || 0)}</b></div>
        <div><span>剩余</span><b>${usd(balance)}</b></div>
      </div>
      <label>本次收款金额<input class="field-input" id="payment-amount" type="number" min="0.01" max="${balance}" step="0.01" value="${balance}" required></label>
      <label>Reference / Confirmation<input class="field-input" id="payment-reference" placeholder="BOA confirmation, Zelle reference, email hash..."></label>
      <label>备注<textarea class="demo-textarea" id="payment-note" placeholder="例如：BOA email import / parent split payment / 第 1 笔付款"></textarea></label>
      <p class="tiny">如果本次金额小于剩余金额，invoice 会标记为 partially paid；付清后才会显示 Finalize Enrollment。</p>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">确认这笔收款</button></div>
    </form></div></div>`;
}
function toast(text) {
    const element = document.createElement('div');
    element.className = 'toast';
    element.textContent = '✓ ' + text;
    document.body.append(element);
    setTimeout(()=>element.remove(), 2400);
}
function render() {
    saveDemoState();
    root.innerHTML = shell();
    bind();
}
function bind() {
    $('[data-auth-mode]')?.addEventListener('click', (event)=>{
        S.authMode = event.currentTarget.dataset.authMode;
        render();
    });
    $('#auth-form')?.addEventListener('submit', handleAuthSubmit);
    $('[data-sign-out]')?.addEventListener('click', handleSignOut);
    $$('[data-page]').forEach((button)=>button.onclick = ()=>{
            S.page = button.dataset.page;
            render();
        });
    $$('[data-toast]').forEach((button)=>button.onclick = ()=>toast(button.dataset.toast));
    $('[data-menu]')?.addEventListener('click', ()=>$('.sidebar').classList.toggle('open'));
    $$('[data-thread]').forEach((button)=>button.onclick = ()=>{
            S.thread = button.dataset.thread;
            render();
        });
    $('#term-filter')?.addEventListener('change', (event)=>{
        S.termFilter = event.target.value;
        render();
    });
    $('.composer')?.addEventListener('submit', async (event)=>{
        event.preventDefault();
        const input = $('#msg');
        const body = input.value.trim();
        if (!body) return;
        if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
            try {
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["sendPortalMessage"])({
                    parentId: S.role === 'admin' ? S.thread : S.user?.id,
                    body
                });
                await refreshRemoteData();
                render();
            } catch (error) {
                toast(error.message || '消息发送失败');
            }
        } else {
            S.messages.push([
                S.thread,
                S.role === 'teacher' ? '申老师' : S.role === 'admin' ? '学校管理员' : 'Ian',
                '刚刚',
                input.value,
                1
            ]);
            render();
        }
    });
    $('#homework-form')?.addEventListener('submit', (event)=>{
        event.preventDefault();
        const courseId = $('#homework-course').value;
        const course = courseById(courseId);
        const title = $('#homework-title').value.trim();
        const due = $('#homework-due').value.trim();
        const summary = $('#homework-summary').value.trim();
        if (!courseId || !title || !due || !summary) {
            toast('请填写完整作业内容');
            return;
        }
        const homework = {
            courseId,
            title: title.includes(course?.title || '') ? title : `${course?.title || ''} ${title}`.trim(),
            teacher: course?.teacher || currentTeacher()?.full_name || '老师',
            due,
            summary,
            filename: `${courseId}-weekly-homework.txt`
        };
        const index = S.homework.findIndex((item)=>item.courseId === courseId);
        if (index >= 0) S.homework[index] = homework;
        else S.homework.push(homework);
        toast('作业已发布到家长端');
        render();
    });
    $$('[data-filter]').forEach((button)=>button.onclick = ()=>{
            $$('[data-filter]').forEach((item)=>item.classList.remove('active'));
            button.classList.add('active');
            filterCourses();
        });
    $('#search')?.addEventListener('input', filterCourses);
    $$('[data-apply]').forEach((button)=>button.onclick = ()=>{
            if (!S.students.length) {
                S.page = 'children';
                render();
                toast('请先添加孩子档案');
                return;
            }
            const course = courseById(button.dataset.apply);
            document.body.insertAdjacentHTML('beforeend', applicationModal(course));
            modalBind(course);
        });
    $('[data-child-new]')?.addEventListener('click', ()=>{
        document.body.insertAdjacentHTML('beforeend', studentModal());
        modalBind();
    });
    $$('[data-child-edit]').forEach((button)=>button.onclick = ()=>{
            const student = S.students.find((item)=>item.id === button.dataset.childEdit);
            document.body.insertAdjacentHTML('beforeend', studentModal(student));
            modalBind();
        });
    $$('[data-child-course]').forEach((button)=>button.onclick = ()=>{
            S.applicationStudentId = button.dataset.childCourse;
            S.page = 'courses';
            render();
            toast('请选择要添加的课程');
        });
    $$('[data-child-transport]').forEach((button)=>button.onclick = ()=>{
            S.transportStudentId = button.dataset.childTransport;
            S.page = 'transport';
            render();
        });
    $('[data-course-new]')?.addEventListener('click', ()=>{
        document.body.insertAdjacentHTML('beforeend', courseModal());
        modalBind();
    });
    $$('[data-course-edit]').forEach((button)=>button.onclick = ()=>{
            const course = courseById(button.dataset.courseEdit);
            document.body.insertAdjacentHTML('beforeend', courseModal(course));
            modalBind();
        });
    $$('[data-course-toggle]').forEach((button)=>button.onclick = ()=>toggleCourseRegistration(button.dataset.courseToggle));
    $('[data-teacher-new]')?.addEventListener('click', ()=>{
        document.body.insertAdjacentHTML('beforeend', teacherModal());
        modalBind();
    });
    $('#course-form')?.addEventListener('submit', handleCourseSubmit);
    $('#teacher-form')?.addEventListener('submit', handleTeacherSubmit);
    $('#student-form')?.addEventListener('submit', handleStudentSubmit);
    $('#payment-confirm-form')?.addEventListener('submit', handlePaymentConfirmSubmit);
    $('#transport-form')?.addEventListener('submit', handleTransportSubmit);
    $('#transport-student')?.addEventListener('change', (event)=>{
        S.transportStudentId = event.target.value;
        render();
    });
    updateTransportPrice();
    $$('[data-invoice]').forEach((button)=>button.onclick = ()=>{
            const invoice = S.invoices.find((item)=>item.id === button.dataset.invoice);
            document.body.insertAdjacentHTML('beforeend', invoiceModal(invoice));
            modalBind();
        });
    $$('[data-pay]').forEach((button)=>button.onclick = ()=>{
            const invoice = S.invoices.find((item)=>item.id === button.dataset.pay);
            document.body.insertAdjacentHTML('beforeend', invoiceModal(invoice));
            modalBind();
        });
    $$('[data-app-action]').forEach((button)=>button.onclick = ()=>updateApplication(button.dataset.appAction));
    $$('[data-invoice-confirm]').forEach((button)=>button.onclick = ()=>{
            const invoice = S.invoices.find((item)=>item.id === button.dataset.invoiceConfirm);
            if (!invoice) return toast('找不到这张 invoice');
            $('#modal')?.remove();
            document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice));
            modalBind();
        });
    $$('[data-payment-plan]').forEach((button)=>button.onclick = ()=>{
            $('#modal')?.remove();
            updateApplication(`openpay:${button.dataset.paymentPlan}`);
        });
    $$('[data-transport-action]').forEach((button)=>button.onclick = ()=>updateTransportRequest(button.dataset.transportAction));
    $('[data-backup-json]')?.addEventListener('click', exportBackupJson);
    $('[data-backup-csv]')?.addEventListener('click', exportBackupCsv);
    $('#photos')?.addEventListener('change', (event)=>{
        S.uploads.unshift(...[
            ...event.target.files
        ].slice(0, 6).map((file)=>({
                name: file.name,
                url: URL.createObjectURL(file)
            })));
        render();
        toast('课堂内容已添加到演示相册');
    });
}
function backupDatasets() {
    return {
        courses: courses.map((course)=>({
                id: course.id,
                title: courseDisplayTitle(course),
                category: course.cat,
                teacher: course.teacher,
                term: course.term,
                time: courseDisplayTime(course),
                tuition: course.price,
                billing_months: course.billingMonths || 4.5,
                book_fee: course.bookFee,
                status: course.status || 'open'
            })),
        teachers: S.teachers.map((teacher)=>({
                id: teacher.id,
                full_name: teacher.full_name,
                email: teacher.email,
                active: teacher.active
            })),
        students: S.students.map((student)=>({
                id: student.id,
                name: student.name,
                grade: normalizeGradeLabel(student.grade),
                school: student.school,
                birthdate: student.birthdate
            })),
        applications: S.applications.map((app)=>({
                id: app.id,
                parent: app.parent,
                student: app.student,
                grade: normalizeGradeLabel(app.grade),
                courses: app.courseIds.map((id)=>courseDisplayTitle(courseById(id)) || id).join('; '),
                status: app.status,
                notes: app.notes,
                created_at: app.createdAt
            })),
        enrollments: S.enrollments.map((enrollment)=>({
                id: enrollment.id,
                student: enrollment.student,
                grade: normalizeGradeLabel(enrollment.grade),
                course: enrollment.courseTitle,
                teacher: enrollment.teacherName,
                status: enrollment.status
            })),
        invoices: S.invoices.map((invoice)=>({
                id: invoice.id,
                parent: invoice.parent,
                student: invoice.student,
                item: invoice.item,
                method: invoice.method,
                total: invoice.total,
                paid: invoice.paid,
                status: invoice.status,
                due: invoice.due
            })),
        payments: S.payments.map((payment)=>({
                id: payment.id,
                invoice_id: payment.invoiceId,
                application_id: payment.applicationId,
                student: payment.student,
                provider: payment.provider,
                amount: payment.amount,
                reference: payment.reference,
                note: payment.note,
                received_at: payment.receivedAt
            })),
        transport_requests: S.transportRequests.map((request)=>({
                id: request.id,
                parent: request.parent,
                student: request.student,
                school_name: request.schoolName,
                service_type: request.serviceType,
                schedule_note: request.scheduleNote,
                status: request.status,
                admin_notes: request.adminNotes,
                created_at: request.createdAt
            }))
    };
}
function toCsv(rows) {
    if (!rows.length) return '';
    const headers = Object.keys(rows[0]);
    const escape = (value)=>`"${String(value ?? '').replaceAll('"', '""')}"`;
    return [
        headers.map(escape).join(','),
        ...rows.map((row)=>headers.map((header)=>escape(row[header])).join(','))
    ].join('\n');
}
function downloadTextFile(filename, content, type) {
    const blob = new Blob([
        content
    ], {
        type
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
function exportBackupJson() {
    const exportedAt = new Date().toISOString();
    const datasets = backupDatasets();
    const payload = {
        exportedAt,
        source: 'glimmer-grove-mvp',
        version: 1,
        counts: {
            courses: courses.length,
            teachers: S.teachers.length,
            terms: S.terms.length,
            students: S.students.length,
            applications: S.applications.length,
            enrollments: S.enrollments.length,
            invoices: S.invoices.length,
            payments: S.payments.length,
            transport_requests: S.transportRequests.length
        },
        data: {
            courses: datasets.courses,
            teachers: datasets.teachers,
            terms: S.terms,
            students: datasets.students,
            applications: datasets.applications,
            enrollments: datasets.enrollments,
            invoices: datasets.invoices,
            payments: datasets.payments,
            transport_requests: datasets.transport_requests
        }
    };
    downloadTextFile(`glimmer-grove-backup-${exportedAt.slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
    toast('备份文件已下载');
}
function exportBackupCsv() {
    const exportedAt = new Date().toISOString().slice(0, 10);
    const datasets = backupDatasets();
    Object.entries(datasets).forEach(([name, rows])=>{
        downloadTextFile(`glimmer-grove-${name}-${exportedAt}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
    });
    toast('CSV 备份文件已下载');
}
async function handleCourseSubmit(event) {
    event.preventDefault();
    try {
        const coursePayload = {
            id: $('#course-id')?.value || '',
            title: $('#course-title')?.value.trim(),
            category: $('#course-category')?.value,
            teacherId: $('#course-teacher')?.value || '',
            termId: $('#course-term')?.value || '',
            termBillingMonths: $('#term-billing-months')?.value || 4.5,
            weekday: $('#course-weekday')?.value.trim(),
            startsAt: $('#course-starts')?.value || '',
            endsAt: $('#course-ends')?.value || '',
            capacity: $('#course-capacity')?.value,
            status: $('#course-status')?.value,
            tuition: $('#course-tuition')?.value,
            bookFee: $('#course-book-fee')?.value,
            location: $('#course-location')?.value.trim(),
            description: $('#course-description')?.value.trim()
        };
        if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["saveCourse"])(coursePayload);
            await refreshRemoteData();
        } else {
            const existing = courseById(coursePayload.id);
            const term = S.terms.find((item)=>item.id === coursePayload.termId);
            if (term) term.billingMonths = Number(coursePayload.termBillingMonths || 4.5);
            const localCourse = {
                id: existing?.id || `course-${Math.floor(Math.random() * 9000 + 1000)}`,
                title: coursePayload.title,
                en: coursePayload.category,
                cat: coursePayload.category,
                teacher: existing?.teacher || 'TBD',
                teacherId: coursePayload.teacherId,
                weekday: coursePayload.weekday,
                startsAt: coursePayload.startsAt,
                endsAt: coursePayload.endsAt,
                time: [
                    coursePayload.startsAt,
                    coursePayload.endsAt
                ].filter(Boolean).join('-') || existing?.time || '',
                termId: coursePayload.termId,
                term: term?.name || existing?.term || '当前学期',
                price: Number(coursePayload.tuition || 0),
                seats: Number(coursePayload.capacity || 12),
                capacity: Number(coursePayload.capacity || 12),
                status: coursePayload.status,
                color: existing?.color || (coursePayload.category === '数学' ? 'sage' : coursePayload.category === 'Camp' ? 'moon' : 'sun'),
                icon: existing?.icon || (coursePayload.category === '数学' ? '数' : coursePayload.category === 'Camp' ? '月' : '文'),
                desc: coursePayload.description,
                bookFee: Number(coursePayload.bookFee || 0),
                billingMonths: Number(coursePayload.termBillingMonths || 4.5)
            };
            if (existing) Object.assign(existing, localCourse);
            else courses.push(localCourse);
        }
        $('#modal')?.remove();
        S.page = 'courses';
        render();
        toast('课程已保存');
    } catch (error) {
        toast(error.message || '课程保存失败');
    }
}
async function toggleCourseRegistration(courseId) {
    const course = courseById(courseId);
    if (!course) return;
    const nextStatus = course.status === 'closed' ? 'open' : 'closed';
    try {
        if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["saveCourse"])({
                ...course,
                category: course.cat,
                tuition: course.price,
                status: nextStatus
            });
            await refreshRemoteData();
        } else {
            course.status = nextStatus;
        }
        render();
        toast(nextStatus === 'open' ? '课程报名已开放' : '课程报名已关闭');
    } catch (error) {
        toast(error.message || '课程状态更新失败');
    }
}
async function handleTeacherSubmit(event) {
    event.preventDefault();
    try {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["saveTeacher"])({
            fullName: $('#teacher-name')?.value.trim(),
            email: $('#teacher-email')?.value.trim(),
            active: $('#teacher-active')?.checked
        });
        $('#modal')?.remove();
        await refreshRemoteData();
        S.page = 'teachers';
        render();
        toast('老师已保存');
    } catch (error) {
        toast(error.message || '老师保存失败');
    }
}
async function handleTransportSubmit(event) {
    event.preventDefault();
    const studentId = $('#transport-student')?.value;
    const student = S.students.find((item)=>item.id === studentId);
    try {
        if (!student) throw new Error('请先选择孩子');
        if (!student.school) throw new Error('请先在孩子资料里填写学校');
        if (hasActiveTransportRequest(studentId)) throw new Error('这个孩子已有接送申请，不能重复提交');
        const payload = {
            studentId,
            schoolName: student.school,
            serviceType: '放学接送',
            scheduleNote: $('#transport-note')?.value.trim()
        };
        const price = transportPriceForSchool(payload.schoolName);
        payload.scheduleNote = [
            `价格：${price}`,
            payload.scheduleNote
        ].filter(Boolean).join('\n');
        if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["saveTransportRequest"])(payload);
            await refreshRemoteData();
        } else {
            S.transportRequests.unshift({
                id: `tr-${Math.floor(Math.random() * 9000 + 1000)}`,
                parentId: S.user?.id,
                parent: activeParentName(),
                studentId,
                student: student.name,
                schoolName: payload.schoolName,
                serviceType: payload.serviceType,
                scheduleNote: payload.scheduleNote,
                status: 'pending',
                adminNotes: '',
                createdAt: '刚刚'
            });
        }
        render();
        toast('接送申请已提交');
    } catch (error) {
        toast(error.message || '接送申请提交失败');
    }
}
async function handlePaymentConfirmSubmit(event) {
    event.preventDefault();
    const invoiceId = $('#payment-invoice-id')?.value;
    const invoice = S.invoices.find((item)=>item.id === invoiceId);
    try {
        if (!invoice) throw new Error('找不到这张 invoice');
        const balance = Math.max(0, (invoice.total || 0) - (invoice.paid || 0));
        const amount = Number($('#payment-amount')?.value || 0);
        if (amount <= 0) throw new Error('请输入有效收款金额');
        if (amount > balance) throw new Error(`本次金额不能超过剩余金额 ${usd(balance)}`);
        const reference = $('#payment-reference')?.value.trim();
        const note = $('#payment-note')?.value.trim() || 'Admin manual partial payment';
        if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] && invoice.applicationId) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["confirmManualPaymentForApplication"])({
                applicationId: invoice.applicationId,
                invoiceId: invoice.id,
                provider: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'stripe' ? 'stripe' : 'quickpay',
                amountCents: Math.round(amount * 100),
                reference,
                note
            });
            await refreshRemoteData();
        } else {
            invoice.paid = Math.min(invoice.total, (invoice.paid || 0) + amount);
            invoice.status = invoice.paid >= invoice.total ? 'paid' : 'partial';
            S.payments.unshift({
                id: `pay-${Math.floor(Math.random() * 9000 + 1000)}`,
                invoiceId: invoice.id,
                applicationId: invoice.applicationId || '',
                student: invoice.student,
                provider: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'stripe' ? 'stripe' : 'quickpay',
                amount,
                reference: reference || `manual-${invoice.id}-${Date.now()}`,
                note,
                receivedAt: new Date().toISOString()
            });
            const app = S.applications.find((item)=>item.id === invoice.applicationId);
            if (app) app.notes = invoice.status === 'paid' ? '财务已确认收款，等待学校最终确认入班。' : `已部分收款 ${usd(invoice.paid)}，剩余 ${usd(Math.max(0, invoice.total - invoice.paid))}。`;
        }
        $('#modal')?.remove();
        render();
        toast(invoice.status === 'paid' ? '收款已确认，invoice 已付清' : '已记录部分收款');
    } catch (error) {
        toast(error.message || '收款确认失败');
    }
}
async function handleStudentSubmit(event) {
    event.preventDefault();
    const modal = $('#modal');
    const firstName = $('#profile-student-first-name')?.value.trim();
    const lastName = $('#profile-student-last-name')?.value.trim();
    const student = {
        id: $('#profile-student-id')?.value || '',
        fullName: [
            firstName,
            lastName
        ].filter(Boolean).join(' '),
        grade: normalizeGradeLabel($('#profile-student-grade')?.value.trim()),
        school: normalizeSchoolName($('#profile-student-school')?.value.trim()),
        birthdate: normalizeBirthdate($('#profile-student-birthdate')?.value || ''),
        allergies: $('#profile-student-allergies')?.value.trim()
    };
    try {
        if (!firstName || !lastName || !student.grade || !student.school) throw new Error('请填写孩子 First name、Last name、年级和学校');
        if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["saveStudentProfile"])({
                student
            });
            await refreshRemoteData();
        } else {
            const existing = S.students.find((item)=>item.id === student.id);
            const payload = {
                id: student.id || `stu-${Math.floor(Math.random() * 9000 + 1000)}`,
                name: student.fullName,
                grade: student.grade,
                school: student.school,
                birthdate: student.birthdate,
                allergies: student.allergies
            };
            if (existing) Object.assign(existing, payload);
            else S.students.push(payload);
        }
        modal?.remove();
        S.page = 'children';
        render();
        toast('孩子档案已保存');
    } catch (error) {
        toast(error.message || '孩子档案保存失败');
    }
}
function transportPriceForSchool(schoolName) {
    return transportSchools.find(([school])=>school === schoolName)?.[1] || '请联系学校确认价格';
}
function updateTransportPrice() {
    const priceBox = $('#transport-price');
    const schoolBox = $('#transport-school-summary');
    const studentId = $('#transport-student')?.value;
    const student = S.students.find((item)=>item.id === studentId);
    const school = student?.school || '';
    if (schoolBox) schoolBox.textContent = school || '学校待填';
    if (priceBox) priceBox.textContent = school ? transportPriceForSchool(school) : '请先补全孩子学校';
}
async function handleAuthSubmit(event) {
    event.preventDefault();
    const email = $('#auth-email')?.value.trim();
    const password = $('#auth-password')?.value;
    const firstName = $('#auth-first-name')?.value.trim();
    const lastName = $('#auth-last-name')?.value.trim();
    const fullName = [
        firstName,
        lastName
    ].filter(Boolean).join(' ');
    const phone = $('#auth-phone')?.value.trim();
    const wasSignup = S.authMode === 'signup';
    try {
        if (wasSignup && (!firstName || !lastName)) {
            throw new Error('请填写家长 First name 和 Last name');
        }
        if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
            const demoFullName = fullName || email?.split('@')[0] || 'Demo Parent';
            S.user = createDemoParentUser({
                email,
                fullName: demoFullName,
                phone
            });
            S.role = 'parent';
            S.page = 'home';
            S.authMode = 'login';
            render();
            toast(wasSignup ? '家长账号已创建' : '登录成功');
            return;
        }
        S.loading = true;
        render();
        const result = S.authMode === 'signup' ? await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["signUpParent"])({
            email,
            password,
            fullName,
            phone
        }) : await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["signInParent"])(email, password);
        S.user = result.session?.user || (result.session ? result.user : null);
        if (!result.session) {
            S.loading = false;
            S.authMode = 'login';
            render();
            toast('注册成功，请先检查邮箱完成确认后再登录');
            return;
        }
        const profile = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["ensureCurrentUserProfile"])(S.user);
        await refreshRemoteData();
        S.loading = false;
        S.role = profile?.role || 'parent';
        S.page = defaultPageForRole(S.role);
        render();
        toast(S.authMode === 'signup' ? '家长账号已创建' : '登录成功');
    } catch (error) {
        S.loading = false;
        render();
        toast(error.message || '登录失败');
    }
}
async function handleSignOut() {
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["signOutParent"])();
        S.user = null;
        S.page = 'home';
        render();
        toast('已退出登录');
        return;
    }
    toast('演示账号已退出');
    S.user = null;
    S.role = 'parent';
    S.page = 'home';
    S.authMode = 'login';
    render();
}
function filterCourses() {
    const cat = $('[data-filter].active')?.dataset.filter || '全部';
    const query = ($('#search')?.value || '').toLowerCase();
    $$('.course-card').forEach((card)=>{
        card.style.display = (cat === '全部' || card.dataset.cat === cat) && card.dataset.key.toLowerCase().includes(query) ? '' : 'none';
    });
}
function paymentPanel(total, invoiceId) {
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'stripe') {
        return `<div class="demo-payment"><b>↗</b><div><strong>Stripe Checkout</strong><span>生产环境会调用 /api/create-checkout-session。后端必须检查 application 状态是 payment_open。</span><button class="button secondary" data-toast="Stripe Checkout 会在连接真实 invoice 后启用">前往 Stripe</button></div></div>`;
    }
    return `<div class="quickpay-box">
    <div><strong>QuickPay / Zelle</strong><span>请按以下信息付款，学校确认到账后报名完成。</span></div>
    <div class="quickpay-grid">
      <div><small>收款人</small><b>${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].zelleRecipientName}</b></div>
      <div><small>收款账号</small><b>${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].zelleRecipientEmail}</b></div>
      <div><small>付款金额</small><b>${usd(total)}</b></div>
      <div><small>Memo</small><b>${invoiceId}</b></div>
    </div>
    <p class="tiny">付款后请保留银行 reference / confirmation。管理员会在财务页手动确认收款。</p>
  </div>`;
}
function modalBind(course) {
    const modal = $('#modal');
    $$('[data-close]').forEach((button)=>button.onclick = ()=>modal.remove());
    $('#course-form')?.addEventListener('submit', handleCourseSubmit);
    $('#teacher-form')?.addEventListener('submit', handleTeacherSubmit);
    $('#student-form')?.addEventListener('submit', handleStudentSubmit);
    $$('[data-payment-plan]').forEach((button)=>button.onclick = ()=>{
            $('#modal')?.remove();
            updateApplication(`openpay:${button.dataset.paymentPlan}`);
        });
    $$('[data-invoice-confirm]').forEach((button)=>button.onclick = ()=>{
            const invoice = S.invoices.find((item)=>item.id === button.dataset.invoiceConfirm);
            if (!invoice) return toast('找不到这张 invoice');
            $('#modal')?.remove();
            document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice));
            modalBind();
        });
    if (!course) return;
    let step = 1;
    const initialStudent = S.students.find((student)=>student.id === S.applicationStudentId && !hasActiveCourseApplication(student.id, course.id)) || S.students.find((student)=>!hasActiveCourseApplication(student.id, course.id));
    const draft = {
        student: {},
        selectedStudentId: initialStudent?.id || '',
        courseLevel: '',
        paymentPreference: '一次性付清',
        note: '',
        busService: false,
        includeBookFee: Boolean(course.bookFee)
    };
    $$('[data-student-pick]').forEach((button)=>{
        button.onclick = ()=>{
            const student = S.students.find((item)=>item.id === button.dataset.studentPick);
            if (!student) return;
            draft.selectedStudentId = student.id;
            $$('[data-student-pick]').forEach((item)=>item.classList.toggle('selected', item === button));
        };
    });
    $('#next').onclick = async ()=>{
        step += 1;
        $$('.steps span').forEach((item, index)=>item.classList.toggle('active', index < step));
        if (step === 2) {
            const selected = S.students.find((student)=>student.id === draft.selectedStudentId);
            draft.student = {
                id: selected?.id,
                fullName: selected?.name,
                grade: normalizeGradeLabel(selected?.grade),
                birthdate: normalizeBirthdate(selected?.birthdate || ''),
                school: selected?.school || '',
                allergies: selected?.allergies || ''
            };
            draft.courseLevel = $('#course-level')?.value.trim() || '';
            if (!draft.student.id || !draft.student.fullName || !draft.student.grade || !draft.student.school || [
                '中文',
                '数学'
            ].includes(course.cat) && !draft.courseLevel) {
                step = 1;
                $$('.steps span').forEach((item, index)=>item.classList.toggle('active', index < step));
                toast('请先选择已填写姓名、年级和学校的孩子；中文/数学还需要课程级别');
                return;
            }
            if (draft.student.id && hasActiveCourseApplication(draft.student.id, course.id)) {
                step = 1;
                $$('.steps span').forEach((item, index)=>item.classList.toggle('active', index < step));
                toast('这个孩子已经申请过这门课，请选择另一个孩子或添加新孩子');
                return;
            }
            const bookChoice = course.bookFee ? `<label class="check-row"><input id="book" type="checkbox" checked><div><strong>需要教材</strong><span>${usd(course.bookFee)} · 确认后计入账单</span></div></label>` : '';
            const priceInfo = courseAllowsMonthly(course) ? `<div><span>学费</span><b>${usd(course.price)} / month</b></div><div><span>整学期估算</span><b>${usd(courseSemesterTuition(course, months))}</b></div>` : `<div><span>学费</span><b>${usd(course.price)} / semester</b></div>`;
            const preferenceOptions = courseAllowsMonthly(course) ? '<option value="一次性付清">一次性付清</option><option value="按月支付">按月支付</option>' : '<option value="一次性付清">一次性付清</option>';
            $('#flow').innerHTML = `<h3>申请信息</h3><div class="order-box">${draft.courseLevel ? `<div><span>课程级别</span><b>${draft.courseLevel}</b></div>` : ''}${priceInfo}</div>${bookChoice}<label class="field-label">付款偏好</label><select class="field-input" id="payment-preference" required>${preferenceOptions}</select><label class="field-label">家长备注</label><textarea id="parent-note" class="demo-textarea" placeholder="过敏、注意事项、学习背景或需要学校了解的信息...">${draft.student.allergies ? `过敏 / 注意事项：${draft.student.allergies}` : ''}</textarea>`;
        } else if (step === 3) {
            draft.busService = false;
            draft.includeBookFee = $('#book')?.checked || false;
            draft.paymentPreference = $('#payment-preference')?.value || '一次性付清';
            draft.note = [
                `课程级别：${draft.courseLevel || 'N/A'}`,
                `付款偏好：${draft.paymentPreference}`,
                $('#parent-note')?.value.trim() || '家长已提交申请，等待学校确认。'
            ].filter(Boolean).join('\n');
            const confirmPrice = courseAllowsMonthly(course) ? `${usd(course.price)} / month；一次性付清会按 ${months} 个月计算` : `${usd(course.price)} / semester`;
            $('#flow').innerHTML = `<div class="order-box"><h3>提交前确认</h3><div><span>${courseDisplayTitle(course)}</span><b>申请</b></div>${draft.courseLevel ? `<div><span>课程级别</span><b>${draft.courseLevel}</b></div>` : ''}<div><span>价格</span><b>${confirmPrice}</b></div><div><span>付款偏好</span><b>${draft.paymentPreference}</b></div><div><span>付款</span><b>暂不开放</b></div><hr><p class="tiny">提交后学校会处理申请。学校确认并开放付款后，系统才会显示 invoice 和 QuickPay/Zelle/Stripe 入口。</p></div>`;
            $('#next').textContent = '提交申请';
        } else {
            try {
                $('#next').disabled = true;
                $('#next').textContent = '提交中...';
                if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"] && !S.user) {
                    throw new Error('请先登录家长账号');
                }
                if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
                    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["submitParentApplication"])({
                        user: S.user,
                        student: draft.student,
                        course,
                        note: draft.note,
                        busService: draft.busService,
                        includeBookFee: draft.includeBookFee
                    });
                    await refreshRemoteData();
                } else {
                    S.applications.unshift({
                        id: `app-${Math.floor(Math.random() * 9000 + 1000)}`,
                        parent: activeParentName(),
                        parentId: S.user?.id,
                        parentEmail: activeParentEmail(),
                        studentId: draft.student.id,
                        termId: S.terms[0]?.id,
                        student: draft.student.fullName,
                        grade: draft.student.grade,
                        courseIds: [
                            course.id
                        ],
                        status: 'submitted',
                        notes: draft.note,
                        paymentPreference: draft.paymentPreference,
                        paymentOpen: false,
                        createdAt: '刚刚'
                    });
                }
                modal.remove();
                S.page = 'home';
                render();
                toast('申请已提交，未生成付款链接');
            } catch (error) {
                $('#next').disabled = false;
                $('#next').textContent = '提交申请';
                toast(error.message || '申请提交失败');
            }
        }
    };
}
async function updateApplication(payload) {
    const parts = payload.split(':');
    let [id, action, paymentPlan] = parts;
    if (parts[0] === 'openpay' && parts.length === 3) {
        action = 'openpay';
        id = parts[1];
        paymentPlan = parts[2];
    }
    const app = S.applications.find((item)=>item.id === id);
    if (!app) return;
    const statusByAction = {
        submit: 'submitted',
        review: 'under_review',
        accept: 'accepted',
        waitlist: 'waitlisted',
        decline: 'declined',
        openpay: 'payment_open',
        confirm: 'payment_open',
        finalize: 'enrolled',
        withdraw: 'withdrawn'
    };
    const nextStatus = statusByAction[action];
    if (!nextStatus) return;
    if (action === 'openpay' && !paymentPlan) {
        document.body.insertAdjacentHTML('beforeend', paymentPlanModal(id));
        modalBind();
        return;
    }
    if (action === 'confirm') {
        const invoice = invoiceForApplication(app);
        if (!invoice) return toast('请先生成 invoice');
        document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice));
        modalBind();
        return;
    }
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
        try {
            if (action === 'openpay') {
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["openPaymentForApplication"])({
                    applicationId: id,
                    paymentPlan
                });
            } else if (action === 'confirm') {
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["confirmManualPaymentForApplication"])({
                    applicationId: id,
                    provider: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].paymentMode === 'stripe' ? 'stripe' : 'quickpay'
                });
            } else if (action === 'finalize') {
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["finalizeEnrollmentForApplication"])({
                    applicationId: id
                });
            } else {
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["updateApplicationStatus"])({
                    applicationId: id,
                    status: nextStatus
                });
            }
            await refreshRemoteData();
            render();
            toast('申请状态已更新');
        } catch (error) {
            toast(error.message || '申请状态更新失败');
        }
        return;
    }
    if (action === 'review') {
        app.status = 'under_review';
        app.notes = '学校正在审核申请。';
    }
    if (action === 'submit') {
        app.status = 'submitted';
        app.paymentOpen = false;
        app.notes = '申请已退回待审核队列。';
    }
    if (action === 'accept') {
        app.status = 'accepted';
        app.notes = '已录取。下一步由管理员开放付款。';
    }
    if (action === 'waitlist') {
        app.status = 'waitlisted';
        app.notes = '进入候补名单，暂不开放付款。';
    }
    if (action === 'decline') {
        app.status = 'declined';
        app.notes = '本期暂不匹配，未开放付款。';
    }
    if (action === 'withdraw') {
        app.status = 'withdrawn';
        app.paymentOpen = false;
        app.notes = '管理员已撤回此申请。';
    }
    if (action === 'openpay') {
        app.status = 'payment_open';
        app.paymentOpen = true;
        const plan = paymentPlan === 'monthly' && applicationAllowsMonthly(app) ? 'monthly' : 'semester';
        const months1 = applicationBillingMonths(app);
        app.paymentPlan = plan;
        const total = app.courseIds.reduce((sum, courseId)=>{
            const course = courseById(courseId);
            const tuition = plan === 'monthly' && courseAllowsMonthly(course) ? courseMonthlyTuition(course) : courseSemesterTuition(course, months1);
            const bookFee = plan === 'semester' ? course?.bookFee || 0 : 0;
            return sum + tuition + bookFee;
        }, plan === 'semester' ? 50 : 0);
        const transport = activeTransportForStudent(app.studentId);
        const transportTotal = transport ? transportAmountForSchool(transport.schoolName, plan) : 0;
        S.invoices.unshift({
            id: `INV-2026-${Math.floor(Math.random() * 9000 + 1000)}`,
            applicationId: app.id,
            parent: app.parent,
            student: app.student,
            item: plan === 'monthly' ? 'Monthly invoice（课程 + 接送）' : 'Full semester invoice（课程 + 接送 + 一次性费用）',
            method: payLabel(),
            total: total + transportTotal,
            paid: 0,
            status: 'unpaid',
            due: 'Sep 25, 2026'
        });
        app.notes = '付款已开放，家长端可见账单。';
    }
    if (action === 'confirm') {
        const invoice = S.invoices.find((item)=>item.applicationId === app.id);
        if (invoice) {
            invoice.paid = invoice.total;
            invoice.status = 'paid';
        }
        app.notes = '财务已确认收款，等待学校最终确认入班。';
    }
    if (action === 'finalize') {
        if (!invoicePaidForApplication(app)) {
            toast('Invoice 尚未付清，不能确认入班');
            return;
        }
        app.status = 'enrolled';
        app.courseIds.forEach((courseId)=>{
            if (!S.enrolled.includes(courseId)) S.enrolled.push(courseId);
            const course = courseById(courseId);
            if (!S.enrollments.some((enrollment)=>enrollment.applicationId === app.id && enrollment.courseId === courseId)) {
                S.enrollments.push({
                    id: `enr-${Math.floor(Math.random() * 9000 + 1000)}`,
                    applicationId: app.id,
                    student: app.student,
                    grade: app.grade,
                    courseId,
                    termId: app.termId,
                    courseTitle: courseDisplayTitle(course),
                    teacherName: course?.teacher || 'TBD',
                    school: S.students.find((student)=>student.id === app.studentId)?.school || '',
                    allergies: S.students.find((student)=>student.id === app.studentId)?.allergies || '无',
                    status: 'active'
                });
            }
        });
        app.notes = '学校已确认入班，报名完成。';
    }
    render();
    toast('申请状态已更新');
}
async function updateTransportRequest(payload) {
    const [id, status] = payload.split(':');
    const request = S.transportRequests.find((item)=>item.id === id);
    if (!request) return;
    if (__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
        try {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["updateTransportRequestStatus"])({
                requestId: id,
                status
            });
            await refreshRemoteData();
            render();
            toast('接送申请状态已更新');
        } catch (error) {
            toast(error.message || '接送申请更新失败');
        }
        return;
    }
    request.status = status;
    render();
    toast('接送申请状态已更新');
}
async function init() {
    if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) {
        loadDemoState();
        S.loading = false;
        render();
        return;
    }
    try {
        const { user } = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getAuthState"])();
        S.user = user;
        if (user) {
            const profile = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$supabaseClient$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["ensureCurrentUserProfile"])(user);
            S.role = profile?.role || 'parent';
            S.page = defaultPageForRole(S.role);
            await refreshRemoteData();
        }
    } catch (error) {
        toast(error.message || 'Supabase 连接失败');
    } finally{
        S.loading = false;
        render();
    }
}
init();
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/config.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "config",
    ()=>config,
    "isProductionConnected",
    ()=>isProductionConnected
]);
const config = {
    supabaseUrl: window.GLIMMER_ENV?.SUPABASE_URL || '',
    supabaseAnonKey: window.GLIMMER_ENV?.SUPABASE_ANON_KEY || '',
    paymentMode: window.GLIMMER_ENV?.PAYMENT_MODE || 'demo',
    defaultRole: window.GLIMMER_ENV?.DEFAULT_ROLE || 'parent',
    defaultPage: window.GLIMMER_ENV?.DEFAULT_PAGE || '',
    zelleRecipientName: window.GLIMMER_ENV?.ZELLE_RECIPIENT_NAME || 'Glimmer Grove Academy',
    zelleRecipientEmail: window.GLIMMER_ENV?.ZELLE_RECIPIENT_EMAIL || 'payments@example.com'
};
const isProductionConnected = Boolean(config.supabaseUrl && config.supabaseAnonKey);
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/supabaseClient.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "confirmManualPaymentForApplication",
    ()=>confirmManualPaymentForApplication,
    "ensureCurrentUserProfile",
    ()=>ensureCurrentUserProfile,
    "ensureParentProfile",
    ()=>ensureParentProfile,
    "finalizeEnrollmentForApplication",
    ()=>finalizeEnrollmentForApplication,
    "getAuthState",
    ()=>getAuthState,
    "getSupabase",
    ()=>getSupabase,
    "loadPortalData",
    ()=>loadPortalData,
    "openPaymentForApplication",
    ()=>openPaymentForApplication,
    "saveCourse",
    ()=>saveCourse,
    "saveStudentProfile",
    ()=>saveStudentProfile,
    "saveTeacher",
    ()=>saveTeacher,
    "saveTransportRequest",
    ()=>saveTransportRequest,
    "sendPasswordReset",
    ()=>sendPasswordReset,
    "sendPortalMessage",
    ()=>sendPortalMessage,
    "signInParent",
    ()=>signInParent,
    "signOutParent",
    ()=>signOutParent,
    "signUpParent",
    ()=>signUpParent,
    "submitParentApplication",
    ()=>submitParentApplication,
    "updateApplicationStatus",
    ()=>updateApplicationStatus,
    "updateCurrentUserPassword",
    ()=>updateCurrentUserPassword,
    "updateTransportRequestStatus",
    ()=>updateTransportRequestStatus
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/config.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$supabase$2f$supabase$2d$js$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@supabase/supabase-js/dist/index.mjs [app-client] (ecmascript) <locals>");
;
;
let client;
const REGISTRATION_FEE_CENTS = 5000;
const SEMESTER_MONTHS = 4.5;
async function getSupabase() {
    if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isProductionConnected"]) return null;
    if (!client) {
        client = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$supabase$2f$supabase$2d$js$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["createClient"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].supabaseUrl, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$config$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["config"].supabaseAnonKey);
    }
    return client;
}
async function loadPortalData() {
    const supabase = await getSupabase();
    if (!supabase) return null;
    const [{ data: courses }, { data: teachers }, { data: terms }, { data: profiles }, { data: students }, { data: applications }, { data: invoices }, { data: payments }, { data: enrollments }, { data: transportRequests }, { data: portalMessages }] = await Promise.all([
        supabase.from('courses').select('*, terms(name, season, year, billing_months)').order('created_at'),
        supabase.from('teachers').select('*').order('full_name'),
        supabase.from('terms').select('*').order('starts_on', {
            ascending: false
        }),
        supabase.from('profiles').select('id, role, full_name, phone'),
        supabase.from('students').select('*').order('created_at'),
        supabase.from('applications').select('*, parent:profiles!applications_parent_id_fkey(id, full_name, phone), students(*), application_course_choices(course_id, include_book_fee, courses(*))').order('created_at', {
            ascending: false
        }),
        supabase.from('invoices').select('*, invoice_items(*), parent:profiles!invoices_parent_id_fkey(full_name), students(full_name), applications(status)').order('created_at', {
            ascending: false
        }),
        supabase.from('payments').select('*, invoices(id, application_id, parent_id, students(full_name))').order('received_at', {
            ascending: false
        }),
        supabase.from('enrollments').select('*, students(*), courses(id, title, teacher_id, teacher_name, weekday, starts_at, ends_at)').order('created_at', {
            ascending: false
        }),
        supabase.from('transport_requests').select('*, parent:profiles!transport_requests_parent_id_fkey(id, full_name, phone), students(*)').order('created_at', {
            ascending: false
        }),
        supabase.from('portal_messages').select('*, parent:profiles!portal_messages_parent_id_fkey(id, full_name), sender:profiles!portal_messages_sender_id_fkey(id, full_name, role)').order('created_at')
    ]);
    return {
        courses: courses || [],
        teachers: teachers || [],
        terms: terms || [],
        profiles: profiles || [],
        students: students || [],
        applications: applications || [],
        invoices: invoices || [],
        payments: payments || [],
        enrollments: enrollments || [],
        transportRequests: transportRequests || [],
        portalMessages: portalMessages || []
    };
}
async function sendPortalMessage({ parentId, body }) {
    const supabase = await getSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('请先登录账号');
    if (!parentId) throw new Error('请选择一个家长对话');
    const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (profileError) throw profileError;
    const { data, error } = await supabase.from('portal_messages').insert({
        parent_id: profile.role === 'admin' ? parentId : user.id,
        sender_id: user.id,
        sender_role: profile.role,
        body
    }).select('id').single();
    if (error) throw error;
    return data;
}
async function saveTransportRequest({ studentId, schoolName, serviceType, scheduleNote = '' }) {
    const supabase = await getSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('请先登录家长账号');
    const { data, error } = await supabase.from('transport_requests').insert({
        parent_id: user.id,
        student_id: studentId,
        school_name: schoolName,
        service_type: serviceType,
        schedule_note: scheduleNote
    }).select('id, status').single();
    if (error) throw error;
    return data;
}
async function saveStudentProfile({ student }) {
    const supabase = await getSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('请先登录家长账号');
    await ensureParentProfile({
        user,
        fullName: user.user_metadata?.full_name,
        phone: user.user_metadata?.phone
    });
    const payload = {
        parent_id: user.id,
        full_name: student.fullName,
        grade: student.grade,
        birthdate: student.birthdate || null,
        elementary_school: student.school || '',
        allergies: student.allergies || '',
        notes: student.notes || ''
    };
    const query = student.id ? supabase.from('students').update(payload).eq('id', student.id).eq('parent_id', user.id) : supabase.from('students').insert(payload);
    const { data, error } = await query.select('*').single();
    if (error) throw error;
    return data;
}
async function updateTransportRequestStatus({ requestId, status }) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.from('transport_requests').update({
        status,
        updated_at: new Date().toISOString()
    }).eq('id', requestId).select('id, status').single();
    if (error) throw error;
    return data;
}
async function saveTeacher({ fullName, email, active = true }) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.from('teachers').insert({
        full_name: fullName,
        email: email || '',
        active: Boolean(active)
    }).select('*').single();
    if (error) throw error;
    return data;
}
async function saveCourse(course) {
    const supabase = await getSupabase();
    let termId = course.termId;
    if (!termId) {
        const { data: term, error: termError } = await supabase.from('terms').select('id').eq('status', 'active').order('starts_on', {
            ascending: false
        }).limit(1).single();
        if (termError) throw termError;
        termId = term.id;
    }
    const teacher = course.teacherId ? await supabase.from('teachers').select('id, full_name').eq('id', course.teacherId).maybeSingle() : {
        data: null,
        error: null
    };
    if (teacher.error) throw teacher.error;
    if (course.termBillingMonths) {
        const { error: termUpdateError } = await supabase.from('terms').update({
            billing_months: Number(course.termBillingMonths || 4.5),
            updated_at: new Date().toISOString()
        }).eq('id', termId);
        if (termUpdateError) throw termUpdateError;
    }
    const payload = {
        term_id: termId,
        title: course.title,
        category: course.category,
        teacher_id: teacher.data?.id || null,
        teacher_name: teacher.data?.full_name || course.teacherName || 'TBD',
        weekday: course.weekday || '',
        starts_at: course.startsAt || null,
        ends_at: course.endsAt || null,
        location: course.location || '',
        description: course.description || '',
        tuition_cents: Math.round(Number(course.tuition || 0) * 100),
        book_fee_cents: Math.round(Number(course.bookFee || 0) * 100),
        capacity: Number(course.capacity || 12),
        status: course.status || 'open',
        updated_at: new Date().toISOString()
    };
    const query = course.id ? supabase.from('courses').update(payload).eq('id', course.id) : supabase.from('courses').insert(payload);
    const { data, error } = await query.select('*').single();
    if (error) throw error;
    return data;
}
async function updateApplicationStatus({ applicationId, status }) {
    const supabase = await getSupabase();
    const now = new Date().toISOString();
    const timestampByStatus = {
        under_review: {
            review_started_at: now
        },
        accepted: {
            decided_at: now
        },
        waitlisted: {
            decided_at: now
        },
        declined: {
            decided_at: now
        },
        payment_open: {
            payment_opened_at: now
        },
        enrolled: {
            enrolled_at: now
        }
    };
    const { data, error } = await supabase.from('applications').update({
        status,
        updated_at: now,
        ...timestampByStatus[status] || {}
    }).eq('id', applicationId).select('id, status').single();
    if (error) throw error;
    return data;
}
async function openPaymentForApplication({ applicationId, paymentPlan = 'semester' }) {
    const supabase = await getSupabase();
    const now = new Date().toISOString();
    const plan = paymentPlan === 'monthly' ? 'monthly' : 'semester';
    const periodKey = plan === 'monthly' ? `${new Date().toISOString().slice(0, 7)}:month-1` : 'full-semester';
    const { data: existingInvoice, error: existingInvoiceError } = await supabase.from('invoices').select('id, invoice_items(id)').eq('application_id', applicationId).eq('invoice_type', plan).eq('period_key', periodKey).maybeSingle();
    if (existingInvoiceError) throw existingInvoiceError;
    const { data: application, error: applicationError } = await supabase.from('applications').select('id, parent_id, student_id, term_id, status, terms(billing_months), application_course_choices(include_book_fee, courses(id, title, category, tuition_cents, book_fee_cents))').eq('id', applicationId).single();
    if (applicationError) throw applicationError;
    if (![
        'accepted',
        'payment_open',
        'invoiced'
    ].includes(application.status)) {
        throw new Error('只有已录取的申请可以开放付款');
    }
    const { data: transportRequests, error: transportError } = await supabase.from('transport_requests').select('school_name, schedule_note, status').eq('student_id', application.student_id).in('status', [
        'approved',
        'active'
    ]);
    if (transportError) throw transportError;
    const courseChoices = application.application_course_choices || [];
    const billingMonths = Number(application.terms?.billing_months || SEMESTER_MONTHS);
    const monthlyAllowed = courseChoices.some((choice)=>choice.courses?.category === '中文') || Boolean(transportRequests?.[0]);
    if (plan === 'monthly' && !monthlyAllowed) {
        throw new Error('这个申请不支持月付：只有中文课或接送服务可以按月付款');
    }
    const items = courseChoices.flatMap((choice)=>{
        const course = choice.courses || {};
        const rows = [];
        if (course.tuition_cents) {
            const monthlyCourse = course.category === '中文';
            const amount = monthlyCourse && plan === 'semester' ? Math.round(course.tuition_cents * billingMonths) : course.tuition_cents;
            rows.push({
                description: `${course.title || 'Course'} ${plan === 'monthly' && monthlyCourse ? 'monthly tuition' : 'semester tuition'}`,
                amount_cents: amount
            });
        }
        if (plan === 'semester' && choice.include_book_fee && course.book_fee_cents) {
            rows.push({
                description: `${course.title || 'Course'} book fee`,
                amount_cents: course.book_fee_cents
            });
        }
        return rows;
    });
    if (plan === 'semester') {
        items.push({
            description: 'Registration fee',
            amount_cents: REGISTRATION_FEE_CENTS
        });
    }
    const transportItem = transportInvoiceItem(transportRequests?.[0], plan);
    if (transportItem) items.push(transportItem);
    const totalCents = items.reduce((sum, item)=>sum + item.amount_cents, 0);
    if (totalCents <= 0) throw new Error('无法创建账单：课程金额为空');
    if (existingInvoice) {
        if (!existingInvoice.invoice_items?.length) {
            await insertInvoiceItems(supabase, existingInvoice.id, items);
        }
        await updateApplicationStatus({
            applicationId,
            status: 'payment_open'
        });
        return existingInvoice;
    }
    const dueOn = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { data: invoice, error: invoiceError } = await supabase.from('invoices').insert({
        parent_id: application.parent_id,
        student_id: application.student_id,
        application_id: application.id,
        term_id: application.term_id,
        invoice_category: 'course',
        item_key: `application:${application.id}:${plan}`,
        invoice_type: plan,
        period_key: periodKey,
        label: plan === 'monthly' ? 'Monthly invoice（课程 + 接送）' : 'Full semester invoice（课程 + 接送 + 一次性费用）',
        base_amount_cents: totalCents,
        total_cents: totalCents,
        status: 'unpaid',
        due_on: dueOn,
        payment_provider: 'quickpay',
        payment_opened_at: now
    }).select('id').single();
    if (invoiceError) throw invoiceError;
    await insertInvoiceItems(supabase, invoice.id, items);
    await updateApplicationStatus({
        applicationId,
        status: 'payment_open'
    });
    return invoice;
}
async function confirmManualPaymentForApplication({ applicationId, invoiceId = '', provider = 'quickpay', amountCents = null, note = 'Admin manual confirmation', reference = '' }) {
    const supabase = await getSupabase();
    const now = new Date().toISOString();
    let invoiceQuery = supabase.from('invoices').select('id, application_id, total_cents, paid_cents, status');
    invoiceQuery = invoiceId ? invoiceQuery.eq('id', invoiceId) : invoiceQuery.eq('application_id', applicationId);
    const { data: invoice, error: invoiceError } = await invoiceQuery.single();
    if (invoiceError) throw invoiceError;
    if (invoice.status === 'paid') return invoice;
    const amountDue = Math.max(0, (invoice.total_cents || 0) - (invoice.paid_cents || 0));
    if (amountDue <= 0) throw new Error('账单没有待确认金额');
    const paymentAmount = Math.min(Number(amountCents || amountDue), amountDue);
    if (paymentAmount <= 0) throw new Error('请输入有效收款金额');
    const nextPaidCents = Math.min((invoice.paid_cents || 0) + paymentAmount, invoice.total_cents || 0);
    const nextStatus = nextPaidCents >= (invoice.total_cents || 0) ? 'paid' : 'partial';
    const { error: paymentError } = await supabase.from('payments').insert({
        invoice_id: invoice.id,
        provider,
        amount_cents: paymentAmount,
        note,
        reference: reference || `manual-${invoice.id}-${Date.now()}`,
        received_at: now
    });
    if (paymentError) throw paymentError;
    const { error: invoiceUpdateError } = await supabase.from('invoices').update({
        paid_cents: nextPaidCents,
        status: nextStatus,
        updated_at: now
    }).eq('id', invoice.id);
    if (invoiceUpdateError) throw invoiceUpdateError;
    return invoice;
}
async function finalizeEnrollmentForApplication({ applicationId }) {
    const supabase = await getSupabase();
    const { data: invoice, error: invoiceError } = await supabase.from('invoices').select('id, total_cents, paid_cents, status').eq('application_id', applicationId).order('created_at', {
        ascending: false
    }).limit(1).single();
    if (invoiceError) throw invoiceError;
    if (invoice.status !== 'paid' && (invoice.paid_cents || 0) < (invoice.total_cents || 0)) {
        throw new Error('Invoice 尚未付清，不能确认入班');
    }
    const { data: application, error: applicationError } = await supabase.from('applications').select('id, student_id, term_id, application_course_choices(course_id, include_book_fee)').eq('id', applicationId).single();
    if (applicationError) throw applicationError;
    const enrollmentRows = (application.application_course_choices || []).map((choice)=>({
            application_id: application.id,
            student_id: application.student_id,
            course_id: choice.course_id,
            term_id: application.term_id,
            include_book_fee: Boolean(choice.include_book_fee),
            status: 'active'
        }));
    if (enrollmentRows.length) {
        const { error: enrollmentError } = await supabase.from('enrollments').upsert(enrollmentRows, {
            onConflict: 'student_id,course_id,term_id',
            ignoreDuplicates: true
        });
        if (enrollmentError) throw enrollmentError;
    }
    await updateApplicationStatus({
        applicationId,
        status: 'enrolled'
    });
    return {
        applicationId,
        invoiceId: invoice.id
    };
}
async function insertInvoiceItems(supabase, invoiceId, items) {
    const { error } = await supabase.from('invoice_items').insert(items.map((item)=>({
            invoice_id: invoiceId,
            description: item.description,
            amount_cents: item.amount_cents
        })));
    if (error) throw error;
}
function transportInvoiceItem(request, plan) {
    if (!request?.schedule_note) return null;
    const note = request.schedule_note;
    const semesterMatch = note.match(/\$(\d+(?:\.\d+)?)\s*Full Semester/i);
    const monthlyMatch = note.match(/\$(\d+(?:\.\d+)?)\s*per Month/i);
    const amount = plan === 'monthly' ? Number(monthlyMatch?.[1] || 0) : Number(semesterMatch?.[1] || 0);
    if (!amount) return null;
    return {
        description: `${request.school_name || 'Transport'} ${plan === 'monthly' ? 'monthly transport' : 'semester transport'}`,
        amount_cents: Math.round(amount * 100)
    };
}
async function getAuthState() {
    const supabase = await getSupabase();
    if (!supabase) return {
        user: null,
        session: null
    };
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return {
        user: data.session?.user || null,
        session: data.session || null
    };
}
async function ensureCurrentUserProfile(user) {
    const supabase = await getSupabase();
    if (!user) return null;
    const { data: profile, error } = await supabase.from('profiles').select('id, role, full_name, phone').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (profile) return profile;
    await ensureParentProfile({
        user,
        fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent',
        phone: user.user_metadata?.phone || ''
    });
    return {
        id: user.id,
        role: 'parent',
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent',
        phone: user.user_metadata?.phone || ''
    };
}
async function signInParent(email, password) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });
    if (error) throw error;
    if (data.user) await ensureCurrentUserProfile(data.user);
    return data;
}
async function signUpParent({ email, password, fullName, phone }) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: {
                full_name: fullName,
                phone,
                role: 'parent'
            }
        }
    });
    if (error) throw error;
    if (data.user && data.session) {
        await ensureParentProfile({
            user: data.user,
            fullName,
            phone
        });
    }
    return data;
}
async function sendPasswordReset(email) {
    const supabase = await getSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
    });
    if (error) throw error;
}
async function updateCurrentUserPassword(password) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.auth.updateUser({
        password
    });
    if (error) throw error;
    return data;
}
async function signOutParent() {
    const supabase = await getSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}
async function ensureParentProfile({ user, fullName, phone }) {
    const supabase = await getSupabase();
    const fallbackName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent';
    const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        role: 'parent',
        full_name: fullName || fallbackName,
        phone: phone || user.user_metadata?.phone || ''
    });
    if (error) throw error;
}
async function submitParentApplication({ user, student, course, note, busService, includeBookFee }) {
    const supabase = await getSupabase();
    await ensureParentProfile({
        user,
        fullName: user.user_metadata?.full_name,
        phone: user.user_metadata?.phone
    });
    const { data: term, error: termError } = await supabase.from('terms').select('id, name').eq('status', 'active').eq('application_open', true).order('starts_on', {
        ascending: false
    }).limit(1).maybeSingle();
    if (termError) throw termError;
    if (!term) throw new Error('No active term found. Run supabase/seed.sql in Supabase SQL Editor first.');
    let existingStudentQuery = supabase.from('students').select('id').eq('parent_id', user.id);
    existingStudentQuery = student.id ? existingStudentQuery.eq('id', student.id) : existingStudentQuery.eq('full_name', student.fullName);
    const { data: existingStudent, error: existingStudentError } = await existingStudentQuery.maybeSingle();
    if (existingStudentError) throw existingStudentError;
    let studentId = existingStudent?.id;
    if (studentId) {
        const { error: updateStudentError } = await supabase.from('students').update({
            full_name: student.fullName,
            grade: student.grade,
            birthdate: student.birthdate || null,
            elementary_school: student.school || '',
            allergies: student.allergies || '',
            bus_service: Boolean(busService)
        }).eq('id', studentId).eq('parent_id', user.id);
        if (updateStudentError) throw updateStudentError;
    } else {
        const { data: newStudent, error: studentError } = await supabase.from('students').insert({
            parent_id: user.id,
            full_name: student.fullName,
            grade: student.grade,
            birthdate: student.birthdate || null,
            elementary_school: student.school || '',
            allergies: student.allergies || '',
            notes: student.notes || '',
            bus_service: Boolean(busService)
        }).select('id').single();
        if (studentError) throw studentError;
        studentId = newStudent.id;
    }
    const { data: existingApplication, error: existingApplicationError } = await supabase.from('applications').select('id, status').eq('student_id', studentId).eq('term_id', term.id).maybeSingle();
    if (existingApplicationError) throw existingApplicationError;
    if (existingApplication && ![
        'submitted',
        'withdrawn'
    ].includes(existingApplication.status)) {
        throw new Error('这个孩子本学期的申请已进入审核流程，请联系学校调整课程');
    }
    const courseTitle = course.title || course.id;
    let application = existingApplication;
    if (!application) {
        const { data: newApplication, error: applicationError } = await supabase.from('applications').insert({
            parent_id: user.id,
            student_id: studentId,
            term_id: term.id,
            requested_bus_service: Boolean(busService),
            parent_notes: [
                note,
                `Requested course: ${courseTitle}`
            ].filter(Boolean).join('\n')
        }).select('id, status, created_at').single();
        if (applicationError) throw applicationError;
        application = newApplication;
    } else if (application.status === 'withdrawn') {
        const { data: restoredApplication, error: restoreError } = await supabase.from('applications').update({
            status: 'submitted',
            requested_bus_service: Boolean(busService),
            parent_notes: [
                note,
                `Requested course: ${courseTitle}`
            ].filter(Boolean).join('\n'),
            updated_at: new Date().toISOString()
        }).eq('id', application.id).eq('parent_id', user.id).select('id, status, created_at').single();
        if (restoreError) throw restoreError;
        application = restoredApplication;
    }
    if (course.id && /^[0-9a-f-]{36}$/i.test(course.id)) {
        const { data: existingChoice, error: existingChoiceError } = await supabase.from('application_course_choices').select('id').eq('application_id', application.id).eq('course_id', course.id).maybeSingle();
        if (existingChoiceError) throw existingChoiceError;
        if (!existingChoice) {
            const { error: choiceError } = await supabase.from('application_course_choices').insert({
                application_id: application.id,
                course_id: course.id,
                include_book_fee: Boolean(includeBookFee),
                priority: 1
            });
            if (choiceError) throw choiceError;
        }
    }
    return {
        application,
        studentId,
        term
    };
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
]);

//# sourceMappingURL=_1jqvrc_._.js.map
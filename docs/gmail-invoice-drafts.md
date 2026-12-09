# 学校 Gmail 账单草稿配置

管理员打开已生成账单后，点击“生成邮件草稿（附 PDF）”。系统在 `glimmergroveacademy@gmail.com` 的 Gmail 草稿箱创建英文邮件，收件人来自账单保存的家长邮箱，附件为同一账单的英文 PDF。不会自动发送。

每次主动点击“重新生成邮件草稿”均可创建新草稿，旧草稿不会被覆盖。生成过程中按钮会禁用；网络失败重试会沿用同一请求标识，先核对结果，避免重复创建。发送前请检查账单版本。

账单从未成功生成邮件草稿时显示“待发送”，成功后显示“待支付”；实际付款状态单独保留，已付款或部分付款会相应标注。这里只记录草稿生成，不表示已经在 Gmail 发出。生成草稿后再修改，会提示“修改后待重新生成草稿”。

生成后的账单仍可反复编辑名称、账期、金额，新增、移除和恢复项目，并修改到期日、备注和 EIN 选项。每次保存递增版本并保留管理员修改记录，沿用原账单号及报名关联。已有收款及抵扣金额不受修改影响，新总额不得低于已收款及抵扣金额。

全额付款确认后，重新下载 PDF 或生成草稿会使用当前付款状态，显示 Paid、已付金额和 $0 待付；沿用原账单编号，不会再次开账收费。

合并账单预览支持新增英文收费项目、移除和恢复项目。移除的原始费用在本张账单中免收，不显示在 PDF 或邮件明细中；数据库保留零金额的原始费用审计记录、报名关联和免收标记，避免重复计费及丢失入班关联。

## 家长端账单版本

每次生成账单、保存修改、收款或抵扣导致文件内容变化时，数据库会保存一个固定版本。新版本一律默认不公开。管理员打开账单 →“家长端版本”，选择账单月份后勾选“家长端可见”；公开过的版本月份固定，如需改变月份应编辑后公开新版本。

除仅包含 Camp 的账单外，每个学生每月最多一份公开有效的账单（包含跨账单、跨版本的检查），数据库唯一索引同时拦截并发公开。更换同月账单时先取消原版公开，再公开新版。Camp 与常规课程或校车合并的账单仍受此限制。管理端和家长端均按账单月份从新到旧排列，同月再按生成时间排列。

已被新版本替代且未公开的无效版本，可在管理端确认后删除。该操作彻底删除版本数据、对应的修改历史（含其他修改记录中引用此版本的前后快照）和公开历史，不保留删除记录，无法恢复。实际收款和有效账单保留。最新版本及公开中的版本不能直接删除。

账单名称、金额及收费项目的特殊调整只修改该账单及其版本，不会写回课程目录，不改变家长选课时看到的课程内容、公开单价、申请或入班记录。

家长端只读取已公开版本，默认使用最新公开版，账单历史中也可查看仍公开的旧版。PDF 根据该版本的数据现场生成，网站不保存每一版 PDF 文件。生成 Gmail 草稿也使用最新固定版本，但不会自动向家长端公开。已有邮件和已下载文件不能撤回。

家长没有访问当前可编辑账单和未公开版本的数据库权限；下载时再次核对版本公开状态和学生共享权限。费用修改后如果尚未公开新版，旧版不能用于收取新金额。付款和抵扣余额变化不改变已经公开的文件内容，新的 Paid 版本需由管理员自行公开。

## 一次性 Google 配置

1. 使用学校账号进入 [Google Cloud Console](https://console.cloud.google.com/)，新建或选择学校项目，在“API 和服务 → 库”启用 **Gmail API**。
2. 打开 **Google Auth Platform**。在 **Branding** 填写应用名称 `Glimmer Grove Academy Billing`、学校支持邮箱和开发者联系邮箱。
3. 在 **Audience** 选择 **External**（普通 Gmail 账号适用）。测试阶段将 `glimmergroveacademy@gmail.com` 加到 **Test users**。
4. 在 **Data Access** 添加 `openid`、`https://www.googleapis.com/auth/userinfo.email` 和 `https://www.googleapis.com/auth/gmail.compose`。Google 的草稿权限名称包含“管理草稿和发送邮件”；本网站只调用创建、查询草稿接口，没有发送接口。
5. 在 **Clients → Create client → Web application** 创建客户端。将以下地址加入 **Authorized redirect URIs**，必须完全一致：

   `https://glimmer-grove-mvp.vercel.app/api/invoice-email/gmail/callback`

6. 在 Vercel 当前项目的 **Settings → Environment Variables** 中添加服务器变量：

   - `GOOGLE_GMAIL_CLIENT_ID`：刚创建的 Client ID。
   - `GOOGLE_GMAIL_CLIENT_SECRET`：刚创建的 Client secret。

   使用 Production 环境。不要使用 `NEXT_PUBLIC_` 前缀，不要把密钥发到聊天或提交进 GitHub。已有 `NEXT_PUBLIC_SITE_URL` 必须指向正式域名，已有 `SUPABASE_SERVICE_ROLE_KEY` 仅保留在服务器。
7. 发布代码并依次应用 `20261208010000_editable_english_invoices.sql`、`20261208020000_invoice_gmail_drafts.sql`、`20261208030000_invoice_add_remove_items.sql`、`20261208040000_invoice_revisions_and_delivery.sql`、`20261208050000_published_invoice_versions.sql`、`20261208060000_invoice_publication_months.sql`、`20261208070000_delete_invalid_invoice_history.sql` 和 `20261208080000_admin_course_changes.sql` 数据库更新。已应用的更新无需重复执行；环境变量修改后需要重新部署。
8. 登录网站管理员账号，打开有效账单 → **连接学校 Gmail**，在 Google 页面选择 `glimmergroveacademy@gmail.com` 并授权。其他 Google 账号会被拒绝。返回账单点击 **检查连接**，再点 **生成邮件草稿（附 PDF）**。

Google External 应用保留在 Testing 状态时，包含 Gmail 权限的 refresh token 通常 7 天过期。长期使用请在 Audience 处理发布状态及 Google 要求的验证；失效后也可在网站重新连接。是否需要进一步验证由 Google 对应用用途和范围的要求决定。参见 [Google 授权及令牌有效期说明](https://developers.google.com/identity/protocols/oauth2#expiration)。

## 保存与权限

- Google refresh token 在服务器加密后保存于启用 RLS 的专用表；普通用户及管理员浏览器均不能直接读取。
- Client secret 同时用于推导加密密钥，轮换它后需要重新连接学校 Gmail。
- 所有邮件、PDF 和连接接口验证管理员身份。家长和教师无法操作。
- PDF 和邮件内容在服务器从真实账单读取，浏览器不能覆盖收件人、金额或附件。
- SMTP 的 Gmail 发信配置用于邀请邮件，与 Gmail 草稿授权独立，不会自动赋予创建草稿的权限。
- 字体使用 Noto Sans CJK（`assets/fonts/OFL.txt`）；保留姓名的原始拼写，支持中文姓名，账单固定文字与项目为英文。

接口依据：[Gmail 创建草稿](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.drafts/create)、[Google Web Server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)。

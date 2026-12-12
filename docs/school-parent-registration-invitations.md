# 学校发出的家长注册邀请

管理员从侧栏“家长邀请”或总览的注册设置进入。填写邮箱可先“加入待邀请”，也可点击“添加并发送邀请”。只有手动发送才会发邮件，支持重发、按姓名/邮箱搜索、状态筛选，每页 10 位。

状态为待邀请、已发送、已激活、已过期、发送失败。邀请页面有效期 7 天；邮件中的邮箱验证链接仍受 Supabase Auth 自身有效期限制，失效时由学校重发。重发成功会替换上次邀请凭据；发送失败保留仍有效的上次邀请，不会误标为已发送。

新家长从邮件验证邮箱后设置并确认密码，再回到登录页。已导入的无密码账号仍须设置密码，不能仅凭已有 profile 跳过。已有密码或 Google 登录的账号继续使用原方式，不重设密码、不替换身份和资料。首次登录仍按现有要求查看本人资料并补全学生资料。

此功能与家长之间的学生共享邀请完全独立，不创建 student_guardians 或 parent_invitations 记录。邀请必须匹配已验证邮箱、正确邀请编号和发送凭据、未过期。仅列入待邀请并不会绕过注册关闭或 QA 测试名单；实际发送时的短暂服务器预留及仍有效的已发送邀请才作为注册例外。

## 环境与发布

- 本地使用模拟资料，不连接数据库、不发邮件。
- QA 只使用 QA 数据库和 SMTP。依次运行普通 QA migrations、`supabase/qa/registration-testing.sql`、`supabase/qa/school-registration-invitation-fixtures.sql`，每次明确 `--remote=jkboexrgrmdrejabbood`。两个 QA 邮箱是学校 Gmail 的专用别名，只有管理员手动发送才会收到邮件；不复制正式的 24 位家长。
- QA Auth 回跳地址须允许 `https://glimmer-grove-qa.vercel.app/school-parent-activate**`，因为链接附有邀请编号与随机凭据。原有回跳地址和 SMTP 保留。
- 用户确认后才执行正式发布。新的 migration 若发现**该数据库自身**存在已完成的 `spring-2027-responses-20261211` 导入批次，会将其中家长加入待邀请；不创建账号，不发送邮件，不将其标记已验证。此流程直接复用正式版既有账号、学生和申请。
- 正式上线同时须为正式 Auth 增加对应 `/school-parent-activate**` 回跳地址。不要把 QA 配置或测试名单复制到正式版。
- 正式版验证邮件使用 `supabase/templates/account-welcome.html`，保留已确认的中英双语正文并移除 QA 标识。主题为全英文 `Glimmer Grove Academy | Verify Your Email`。仅更新 confirmation / magic_link 主题和正文及新增邀请回跳地址，保持正式版自己的 SMTP、注册开关和认证 Hook 配置。

后台发信使用 Supabase OTP 邮件，不使用学校 Gmail API 或账单草稿功能。所有新增、预留、发信和完成 RPC 均检查管理员身份；邮箱及密码仍由 Supabase Auth 验证。Token 不出现在管理员列表接口中。验证测试使用本地数据库和模拟发信，不向真实家长发送邮件。

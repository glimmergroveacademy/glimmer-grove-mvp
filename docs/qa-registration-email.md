# QA 注册发信设置

QA 的注册确认邮件和邮箱登录邀请邮件统一使用 `supabase/qa/templates/account-welcome.html`，邮件主题全英文：`Glimmer Grove Academy | Verify Your Email (QA)`。正文中的问候、学校介绍、验证按钮、首次设置密码、已有账号操作说明和署名均为中英双语，并明确标记 QA。按钮始终使用 Supabase 的 `{{ .ConfirmationURL }}`，不写死或替换邀请参数。仅在 QA Auth 的 confirmation / magic_link 邮件模板中配置，禁止直接同步到正式环境；更新模板本身不会发送邮件。更新后除回读管理配置，还需核对实际模板端点 `.../templates/confirmation` 和 `.../templates/magic-link`；发信服务自身可能短暂缓存旧正文，收到新邮件后再核验最终投递内容。

目标只有 QA：Supabase `jkboexrgrmdrejabbood`，网址 `https://glimmer-grove-qa.vercel.app`。生产配置不随此操作改变。按用户 2026-12-10 的明确要求，QA 已取消 Vercel 登录保护；应用账号登录、测试邮箱名单和数据库权限规则继续生效，邮件验证链接可直接打开。

## 发信服务

学校已选择继续使用 `glimmergroveacademy@gmail.com` 发信。可以使用同一 Gmail 账号，建议单独生成名为“Supabase QA”的应用专用密码，方便单独撤销。密码由用户直接填写到 QA 的 Supabase SMTP 页面，不发到聊天里、不写进仓库。

| 字段 | 值 |
|---|---|
| Sender email / Username | `glimmergroveacademy@gmail.com` |
| Sender name | `拾光中文学校 QA` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Password | Gmail 应用专用密码 |

## 注册保护

1. 在 QA 应用 `supabase/qa/registration-testing.sql`。它校验 QA 专用 schema 存在，创建私有测试邮箱名单、邮件就绪状态和外层认证 Hook。
2. Before User Created 必须指向 `pg-functions://postgres/public/hook_qa_registration_policy`，不能只保留基础的 `hook_registration_policy`。外层检查通过后仍调用基础 Hook，学校管理员开关关闭时依然阻止注册。
3. 全局与 Email provider 的 signup 需要开启；保持 Confirm Email。邮件未配置或名单为空时，外层 Hook 拦截账号创建，避免开放底层 Auth API。
4. 将用户明确指定的测试邮箱以小写写入 `qa_environment.registration_testers`，`enabled=true`。不按域名广泛放行，也不自动导入正式用户。现有 QA 账号仍可正常登录。
5. 确认 QA SMTP 保存成功后，将 `qa_environment.registration_control.email_ready` 设为 true。未就绪时前端只展示表单，并禁用发送按钮；后台同时拒绝新注册。
6. 测试正常收信、验证链接跳转、两次密码校验、设置密码后登录，以及名单外邮箱被拒绝。新账号测试须使用尚未在 QA 注册的邮箱；已有账号会保留密码，不出现首次设置密码表单。

`qa_registration_email_ready()` 只返回是否就绪；名单与 SMTP 凭据都不向浏览器公开。用户可以使用 Gmail 的 `+qa1` 邮箱别名作为新测试地址，但仍需明确列入允许名单。

QA 允许教师与共享家长邀请，使用 QA Supabase SMTP，链接返回 QA。有效邀请（教师 7 天、共享家长 7 天，以及发信前 2 分钟的服务端预留）可作为测试邮箱名单与普通注册窗口的例外；过期、撤销、已接受或停用的邀请不能用于首次创建账号。普通注册仍仅允许测试名单邮箱，Google 登录继续关闭。账单邮件、学校 Gmail 草稿与真实支付仍由 QA 环境策略禁止。

更新 QA 邀请注册规则时，仅对 `jkboexrgrmdrejabbood` 执行 `supabase/qa/registration-testing.sql`；该文件含 QA 专属校验，重复执行不会修改现有 SMTP、测试邮箱名单或注册开关。

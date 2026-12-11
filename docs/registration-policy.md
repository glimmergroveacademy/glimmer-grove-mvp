# 注册开关与邮箱确认

管理员在“总览 → 新账号注册”勾选或取消“开放新账号注册”，再保存。默认关闭，没有定时任务。关闭时显示“本学期注册暂未开放，如需报名请联系学校。”已有账号继续登录。

数据库的 `hook_registration_policy` 在创建账号前检查设置，覆盖普通邮箱注册、直接 Auth API 和 Google 首次注册。它只能由 Supabase Auth 调用；客户端不能修改注册设置或伪造邀请标记。

教师和共享家长邀请按数据库中匹配邮箱的有效记录例外放行。邀请发送时的预约可放行两分钟，已发送的未接受邀请可放行七天；停用、撤销、已接受和过期记录不再放行。此例外只允许创建账号，不会自动授予教师身份或共享学生权限；仍须邮箱验证及接受对应邀请。旧账号使用原登录方式。

邮箱注册只填姓名、电话和邮箱，不在注册页填写密码。系统发送验证链接，验证邮箱后进入 `/complete-registration` 设置密码并重复确认，密码至少 8 位且两次一致。完成后返回登录。已有密码的账号不通过这个流程改密；Google 用户继续使用 Google 登录。Google 和邀请用户仍须在“我的资料”补齐本人姓名、电话、邮箱后才能继续报名。没有新增短信验证。

`20261210010000_email_first_registration.sql` 增加只向当前已登录用户返回布尔值的 `registration_password_required()`，按真实密码是否已设置和邮箱身份判断，不信任可编辑的用户资料标记，也不向客户端暴露密码哈希。邮箱已验证但未设置密码的账号进入首页时会转至设置密码页。

实测发现 Supabase Email OTP 会生成内部随机密码，不能仅凭密码哈希非空判断首次设置已完成。`20261210020000_registration_password_completion.sql` 增加私有的 `registration_password_setup`，新注册带 `registration_flow=email_first_v1` 时由 Auth 数据库触发器建立待完成记录；只有邮箱验证后真正变更密码才清除待完成状态。用户修改资料标记不能跳过步骤，已有账号不会因重新请求邮件被标记为首次注册。该更新也须先应用到目标数据库，再发布新代码。

## 认证配置是发布的一部分

SQL 更新 `20261209010000_registration_policy.sql` 安装后，必须在目标项目的 Supabase Authentication → Hooks 中启用 Before User Created，选择 `public.hook_registration_policy`，并在 Email provider 中保持 Confirm Email 开启。不能只发布前端或 SQL。

也可以使用官方 CLI 的局部配置，仅声明下列字段后先 `config diff`，再指定明确的 `--remote=<project-ref>` 执行 `config push --yes`：

```toml
[auth.email]
enable_confirmations = true
[auth.hook.before_user_created]
enabled = true
uri = "pg-functions://postgres/public/hook_registration_policy"
```

正式项目需要保持全局及 Email provider 的 signup 启用，让上述 Hook 区分普通注册和邀请。平时关闭注册应使用网站管理员开关，不要关闭 Supabase 全局 signup，否则新受邀账号也可能无法建立。

邮件验证使用 Supabase Email OTP 的链接流程（`signInWithOtp`，`shouldCreateUser:true`），链接由 Supabase 验证后才建立会话；不是在浏览器中伪造“已验证”。目标项目的 Redirect URLs 必须允许本环境的 `/complete-registration`。邮件模板应保留有效的 ConfirmationURL，不能只链接首页。注册关闭仍由相同的 Before User Created Hook 执行；新页面不自动开启注册。

QA 注册入口同样跟随管理员开关。只有发信服务配置好、`qa_environment.registration_control.email_ready=true` 时才启用验证邮件按钮，否则明确显示表单预览和未配置提示。QA 教师与共享家长邀请允许发送，有效邀请可在测试邮箱名单和普通注册窗口外建立账号；普通注册仍受名单限制。Google 登录、账单邮件和真实支付在 QA 继续关闭。QA 的开关与正式库完全独立，发布时不复制开关值。

完整邮件测试的 QA 专用步骤见 [QA 注册发信设置](qa-registration-email.md)。只在 QA 安装 `supabase/qa/registration-testing.sql` 并把 Before User Created 指向 `public.hook_qa_registration_policy`，该 Hook 先检查发信就绪及测试邮箱名单，再调用原来的学校注册开关校验。不能把 QA 专用 SQL 或 Hook 配置用于正式环境。

邮箱确认由 Supabase Auth 服务强制执行；前端同时拒绝意外的未确认邮箱会话。修改开关不会更改已有密码、邮箱、课程、单价或报名数据。正式发布仍需先获得当前 QA 版本的确认。

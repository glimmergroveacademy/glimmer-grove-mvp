# 注册开关与邮箱确认

管理员在“总览 → 新账号注册”勾选或取消“开放新账号注册”，再保存。默认关闭，没有定时任务。关闭时显示“本学期注册暂未开放，如需报名请联系学校。”已有账号继续登录。

数据库的 `hook_registration_policy` 在创建账号前检查设置，覆盖普通邮箱注册、直接 Auth API 和 Google 首次注册。它只能由 Supabase Auth 调用；客户端不能修改注册设置或伪造邀请标记。

教师和共享家长邀请按数据库中匹配邮箱的有效记录例外放行。邀请发送时的预约可放行两分钟，已发送的未接受邀请可放行七天；停用、撤销、已接受和过期记录不再放行。此例外只允许创建账号，不会自动授予教师身份或共享学生权限；仍须邮箱验证及接受对应邀请。旧账号使用原登录方式。

邮箱密码注册必填姓名、电话和邮箱。Google 和邀请用户仍须在“我的资料”补齐本人姓名、电话、邮箱后才能继续报名。没有新增短信验证。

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

QA 维持原有全局禁注册、禁 Google 登录和禁发信的保护；网站开关可用于测试保存及后台策略，但不会解除这些独立环境限制。QA 的开关与正式库完全独立，发布时不复制开关值。

邮箱确认由 Supabase Auth 服务强制执行；前端同时拒绝意外的未确认邮箱会话。修改开关不会更改已有密码、邮箱、课程、单价或报名数据。正式发布仍需先获得当前 QA 版本的确认。

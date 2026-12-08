# 学校 Gmail 账单草稿配置

管理员打开已生成账单后，点击“生成邮件草稿（附 PDF）”。系统在 `glimmergroveacademy@gmail.com` 的 Gmail 草稿箱创建英文邮件，收件人来自账单保存的家长邮箱，附件为同一账单的英文 PDF。不会自动发送。

同一账单版本重复点击会复用草稿。账单金额、项目或付款状态变更后再次生成，会创建新版本，旧草稿不会被覆盖；发送前请检查版本。创建结果不确定时，系统先核对 Gmail，不会直接重发创建请求。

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
7. 发布代码并应用 `20261208010000_editable_english_invoices.sql` 和 `20261208020000_invoice_gmail_drafts.sql` 数据库更新。环境变量修改后需要重新部署。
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

# 发布约定

- 默认开发分支是 `qa`。每次修改先更新独立 QA 环境，等待用户明确确认该版本后才能更新正式环境；之前的上线授权不自动延续到新版本。
- 正式分支 `main` 及正式数据库不得因普通 QA 修改而更新。正式项目的 Git 自动部署已关闭。
- QA 数据库：`jkboexrgrmdrejabbood`；正式数据库：`vsohkelhkuevrfvfwsfq`。任何数据库命令都明确指定目标，禁止把 QA 更新指向正式库。
- QA Vercel 项目：`glimmer-grove-qa` (`prj_2y0IN6bLsuRxFuFDfTmudREEYQQC`)；正式项目：`glimmer-grove-mvp` (`prj_Rpgl8mPqnsoIx5GHPfGwyGBGRklD`)。
- 用户于 2026-12-10 明确要求取消 QA 的 Vercel 登录保护，QA 登录页及邮件验证页面可直接访问。QA 新账号仍必须通过测试邮箱名单、注册开关和邮箱验证；应用登录及数据库权限规则保留。不得创建权限绕过链接或复制正式邮件/支付密钥。
- 本地 `npm run dev` 使用模拟数据，不连接任何数据库。`npm run db:qa` 只更新 QA 数据库；`npm run deploy:qa` 只发布 QA。
- 发布到 QA 前先应用 QA 数据库更新；QA 构建会验证所需数据库更新均已应用。保留现有公开课程内容及价格，除非用户明确要求修改它们。
- 用户已要求把原测试账号及相关学生、报名、账单迁入 QA；正式环境保留学校管理员和学校配置。迁移期间的加密备份不得提交到 Git。
- 本地 `.vercel/project.json` 默认链接 QA。正式发布需使用独立导出目录并显式检查项目 ID、数据库目标、所批准的提交。

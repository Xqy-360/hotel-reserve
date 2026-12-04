# 栖岸酒店预订系统

## 双击打开

直接双击 index.html 可打开浏览器演示版。使用同一份文件打开两个标签页，分别登录旅客和管理员进行展示。

## 本地运行

安装 Node.js 22 或以上版本。Windows 双击「启动酒店系统.cmd」，或在本目录运行 `node server.mjs` 后浏览 `http://127.0.0.1:8080/`。关闭运行窗口停止服务。应用绑定本机地址。客房照片和 ECharts 来自网络，离线时可继续办理订单，仪表盘显示数值。

| 角色 | 账号 | 密码 |
|---|---|---|
| 旅客 | guest | Guest123! |
| 管理员 | admin | Admin123! |

用两个独立浏览器会话分别登录，例如普通窗口和 InPrivate 窗口。旅客选择房间和日期，提交订单后模拟支付。管理员在订单页确认，仪表盘接收 SSE 消息，开启语音后可播报。取消订单会释放日期。付款是课程演示，无真实扣款。请使用虚构资料。

房型和客房可新增、编辑和删除，图片上传接受 950 KB 以内的 PNG、JPEG、WebP 或 GIF。用户被禁用后无法登录或继续办理订单。本地服务保存数据至 hotel-data.json，重启后仍可读取，登录会话需重新建立。

## GitHub Pages

上传 index.html、app.mjs、core.mjs、style.css、.nojekyll、server.mjs、.gitignore 和本说明到自己的仓库。GitHub 仓库设置 → Pages → Deploy from a branch → main → /(root) → Save。部署成功后打开 Pages 页面显示的网址，同时保留仓库地址。个人资料、报告、交互记录及 hotel-data.json 应留在本地。

Pages 版自动切换至浏览器数据存储，可在同一浏览器的两个标签页分别登录角色完成流程。数据随浏览器和站点隔离，通知使用跨标签消息。本地完整版运行真实 SSE 服务。技术栈为原生 JavaScript、Node.js、ECharts 和 Web Speech API。

## 发布状态

当前交付包含 Pages 源码。仓库和站点地址由 GitHub 账号实际发布后生成。

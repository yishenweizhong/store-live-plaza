# 门店内容广场

公开入口：https://yishenweizhong.github.io/store-live-plaza/

页面由 GitHub Pages 的 main /docs 发布。真实直播观测由本机采集器每分钟写入 status 分支的独立时间文件，提前发布下一分钟快照，避免可变链接缓存及未发布文件的缓存。页面每 15 秒读取，数据为分钟级更新。观测超过四分钟即失效；关闭本机或采集失败时显示待确认。短视频来自核验后的 CRM 明细，每日更新。

GitHub Pages 不运行 Node 后台，也不代理直播视频；直播通过抖音房间链接打开。国内运营商对 GitHub 的连通性可能不同。

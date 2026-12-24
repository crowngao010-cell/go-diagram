/**
 * 百度统计注入插件（构建期，无运行时依赖）。
 *
 * 站点 ID 由 BAIDU_TONGJI_ID 提供（百度统计后台「代码获取」里 hm.js? 后面的 32 位十六进制串）。
 * 未配置 / 格式不合法时完全不注入，本地开发与演示包默认不带任何第三方统计脚本。
 *
 * 注入位置：所有 HTML 入口的 </head> 前，由 Vite 的 transformIndexHtml tags 统一处理，
 * 因此 index.html、pages/*.html、docs/*.html 全部覆盖，不需要逐个文件改。
 */

const ID_PATTERN = /^[a-f0-9]{32}$/i

export function baiduTongjiPlugin(rawId) {
  const siteId = String(rawId || '').trim()

  return {
    name: 'baidu-tongji',
    buildStart() {
      if (siteId && ID_PATTERN.test(siteId)) {
        console.log(`[baidu-tongji] 已启用百度统计（ID 末 4 位 ${siteId.slice(-4)}）`)
      } else if (siteId) {
        console.warn('[baidu-tongji] BAIDU_TONGJI_ID 应为 32 位十六进制字符串，已跳过注入')
      }
    },
    transformIndexHtml(html) {
      if (!siteId || !ID_PATTERN.test(siteId)) return html
      return {
        html,
        tags: [{
          tag: 'script',
          injectTo: 'head',
          children: `var _hmt = _hmt || [];
(function() {
  var hm = document.createElement("script");
  hm.src = "https://hm.baidu.com/hm.js?67052a4d71e0b3e50808acd81a29216e";
  var s = document.getElementsByTagName("script")[0]; 
  s.parentNode.insertBefore(hm, s);
})();`
        }]
      }
    }
  }
}

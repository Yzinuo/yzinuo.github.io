// 相对图片地址 => 完整的图片路径, 用于本地文件上传
// - 如果包含 http 说明是 Web 图片资源
// - 否则是服务器上的图片，需要拼接服务器路径
// 生产构建里 VITE_BACKEND_URL 仍是开发地址（http://localhost:8765）时，
// 相对路径图片会被拼成访问者自己机器上的地址并必然加载失败，这里回退到同源。
const SERVER_URL = (() => {
  const configured = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured) ? '' : configured
})()

/**
 * 将相对地址转换为完整的图片路径
 * @param {string} imgUrl
 * @returns {string} 完整的图片路径
 */
export function convertImgUrl(imgUrl) {
  if (!imgUrl) {
    return 'http://dummyimage.com/400x400'
  }
  // 网络资源
  if (imgUrl.startsWith('http')) {
    return imgUrl
  }
  // 服务器资源
  return `${SERVER_URL}/${imgUrl}`
}

export * from './local'
export * from './http'

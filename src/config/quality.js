/**
 * 画质档位（config 驱动）：改这里即可调整阴影/像素比/抗锯齿
 * quality: 'auto' | 'high' | 'medium' | 'low'
 */
export const QUALITY_PRESETS = {
  high: { shadowMapSize: 2048, pixelRatioCap: 2, antialias: true },
  medium: { shadowMapSize: 1024, pixelRatioCap: 1.5, antialias: true },
  low: { shadowMapSize: 512, pixelRatioCap: 1.25, antialias: false },
};

export function resolveQuality(setting = 'auto') {
  if (setting !== 'auto' && QUALITY_PRESETS[setting]) return { level: setting, ...QUALITY_PRESETS[setting] };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || Math.min(w, h) < 640;
  const cores = navigator.hardwareConcurrency || 4;
  if (mobile) return { level: 'low', ...QUALITY_PRESETS.low };
  // 本机软件光栅（SwiftShader / 无 GPU 的远程会话）帧率很低，自动降档保证可交互
  let software = false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      software = /SwiftShader|llvmpipe|Software|Basic Render|Microsoft Basic/i.test(name);
      // 探测用的临时上下文用完立即释放（显式销毁，避免浏览器上下文配额被占满）
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch (e) {
    /* 探测失败按硬件环境处理 */
  }
  if (software) return { level: 'low', ...QUALITY_PRESETS.low };
  if (w * h * dpr * dpr > 4.2e6 && cores >= 8) return { level: 'high', ...QUALITY_PRESETS.high };
  return { level: 'medium', ...QUALITY_PRESETS.medium };
}
import { AnimationLibrary } from './AnimationLibrary'
import { animationClassName } from './types'

/** 生成一段透明度动画 CSS，方便快速注册自定义动画。 */
export function opacityKeyframes(name: string, duration: number, keyframes: string): string {
  return `@keyframes go-${name}{${keyframes}} .${animationClassName(name)}{animation:go-${name} ${duration}s ease-in-out infinite}`
}

/** 注册内置动画到指定注册表。 */
export function registerBuiltins(library: AnimationLibrary): void {
  library.register({ builtin: true,
    name: 'flow',
    label: '数据流动',
    description: '沿连线方向流动的虚线，模拟数据包传输',
    target: 'link',
    duration: 1,
    color: '#38bdf8',
    flowDash: '8 8',
    css: `@keyframes go-flow{to{stroke-dashoffset:-16}} .${animationClassName('flow')}{animation:go-flow 1s linear infinite}`
  })

  library.register({ builtin: true,
    name: 'march',
    label: '行进虚线',
    description: '快速行进的蚂蚁线，适合强调活跃链路',
    target: 'link',
    duration: 0.6,
    color: '#f59e0b',
    flowDash: '5 5',
    css: `@keyframes go-march{to{stroke-dashoffset:-10}} .${animationClassName('march')}{animation:go-march .6s linear infinite}`
  })

  library.register({ builtin: true,
    name: 'pulse',
    label: '呼吸脉冲',
    description: '节点透明度周期性呼吸',
    target: 'node',
    duration: 1.6,
    css: opacityKeyframes('pulse', 1.6, '0%,100%{opacity:1}50%{opacity:.45}')
  })

  library.register({ builtin: true,
    name: 'blink',
    label: '闪烁',
    description: '节点明暗快速切换，适合告警态',
    target: 'node',
    duration: 0.8,
    css: opacityKeyframes('blink', 0.8, '0%,49%{opacity:1}50%,100%{opacity:.12}')
  })

  library.register({ builtin: true,
    name: 'glow',
    label: '发光',
    description: '节点或连线周期性发光',
    target: 'both',
    duration: 1.4,
    css: `@keyframes go-glow{0%,100%{filter:drop-shadow(0 0 2px rgba(56,189,248,.35))}50%{filter:drop-shadow(0 0 10px rgba(56,189,248,.95))}} .${animationClassName('glow')}{animation:go-glow 1.4s ease-in-out infinite}`
  })

  // ---- 连线动画 ----
  library.register({ builtin: true,
    name: 'neon',
    label: '霓虹流动',
    description: '加粗发光的数据流，适合主干链路',
    target: 'link',
    duration: 0.9,
    color: '#a78bfa',
    flowDash: '14 10',
    css: `@keyframes go-neon{to{stroke-dashoffset:-24}} .${animationClassName('neon')}{animation:go-neon .9s linear infinite}`
  })

  library.register({ builtin: true,
    name: 'comet',
    label: '彗星拖尾',
    description: '短亮段加长间隔，像彗星划过',
    target: 'link',
    duration: 1.2,
    color: '#f472b6',
    flowDash: '6 26',
    css: `@keyframes go-comet{to{stroke-dashoffset:-32}} .${animationClassName('comet')}{animation:go-comet 1.2s linear infinite}`
  })

  library.register({ builtin: true,
    name: 'dash',
    label: '缓慢虚线',
    description: '均匀慢速行进的虚线',
    target: 'link',
    duration: 2,
    color: '#34d399',
    flowDash: '10 6',
    css: `@keyframes go-dash{to{stroke-dashoffset:-16}} .${animationClassName('dash')}{animation:go-dash 2s linear infinite}`
  })

  library.register({ builtin: true,
    name: 'energy',
    label: '能量脉冲',
    description: '连线亮度周期性脉冲',
    target: 'link',
    duration: 1.1,
    css: `@keyframes go-energy{0%,100%{opacity:.25}50%{opacity:1}} .${animationClassName('energy')}{animation:go-energy 1.1s ease-in-out infinite}`
  })

  // ---- 节点常驻动画 ----
  library.register({ builtin: true,
    name: 'shake',
    label: '抖动',
    description: '左右轻微抖动，适合异常态',
    target: 'node',
    duration: 0.5,
    css: `@keyframes go-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-3px)}75%{transform:translateX(3px)}} .${animationClassName('shake')}{animation:go-shake .5s ease-in-out infinite}`
  })

  library.register({ builtin: true,
    name: 'float',
    label: '漂浮',
    description: '上下缓慢漂浮',
    target: 'node',
    duration: 2.4,
    css: `@keyframes go-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}} .${animationClassName('float')}{animation:go-float 2.4s ease-in-out infinite}`
  })

  library.register({ builtin: true,
    name: 'swing',
    label: '摇摆',
    description: '轻微旋转摇摆',
    target: 'node',
    duration: 2,
    css: `@keyframes go-swing{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}} .${animationClassName('swing')}{animation:go-swing 2s ease-in-out infinite}`
  })

  library.register({ builtin: true,
    name: 'scale',
    label: '缩放呼吸',
    description: '节点周期性放大缩小',
    target: 'node',
    duration: 1.6,
    css: `@keyframes go-scale{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}} .${animationClassName('scale')}{animation:go-scale 1.6s ease-in-out infinite}`
  })

  library.register({ builtin: true,
    name: 'fade',
    label: '明暗渐变',
    description: '节点柔和地明暗交替',
    target: 'node',
    duration: 2,
    css: opacityKeyframes('fade', 2, '0%,100%{opacity:1}50%{opacity:.6}')
  })

  library.register({ builtin: true,
    name: 'spin',
    label: '旋转',
    description: '节点持续旋转，适合齿轮类图标节点',
    target: 'node',
    duration: 4,
    css: `@keyframes go-spin{to{transform:rotate(360deg)}} .${animationClassName('spin')}{animation:go-spin 4s linear infinite}`
  })

  // ---- 入场动画（一次性）----
  library.register({ builtin: true,
    name: 'pop-in',
    label: '弹入',
    description: '新节点从缩放到 1 弹出',
    target: 'enter',
    duration: 0.45,
    css: `@keyframes go-pop-in{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:scale(1)}} .${animationClassName('pop-in')}{animation:go-pop-in .45s cubic-bezier(.34,1.56,.64,1) both}`
  })

  library.register({ builtin: true,
    name: 'fade-in',
    label: '淡入',
    description: '新节点渐显',
    target: 'enter',
    duration: 0.5,
    css: `@keyframes go-fade-in{from{opacity:0}to{opacity:1}} .${animationClassName('fade-in')}{animation:go-fade-in .5s ease-out both}`
  })

  library.register({ builtin: true,
    name: 'slide-in',
    label: '滑入',
    description: '新节点从上方滑入',
    target: 'enter',
    duration: 0.5,
    css: `@keyframes go-slide-in{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:translateY(0)}} .${animationClassName('slide-in')}{animation:go-slide-in .5s ease-out both}`
  })

  // ---- 出场动画（一次性）----
  library.register({ builtin: true,
    name: 'pop-out',
    label: '弹出消失',
    description: '删除节点时缩小消失',
    target: 'exit',
    duration: 0.35,
    css: `@keyframes go-pop-out{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.5)}} .${animationClassName('pop-out')}{animation:go-pop-out .35s ease-in both}`
  })

  library.register({ builtin: true,
    name: 'fade-out',
    label: '淡出',
    description: '删除节点时渐隐',
    target: 'exit',
    duration: 0.4,
    css: `@keyframes go-fade-out{from{opacity:1}to{opacity:0}} .${animationClassName('fade-out')}{animation:go-fade-out .4s ease-in both}`
  })

  library.register({ builtin: true,
    name: 'slide-out',
    label: '滑出',
    description: '删除节点时向下滑走',
    target: 'exit',
    duration: 0.4,
    css: `@keyframes go-slide-out{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(24px)}} .${animationClassName('slide-out')}{animation:go-slide-out .4s ease-in both}`
  })
}

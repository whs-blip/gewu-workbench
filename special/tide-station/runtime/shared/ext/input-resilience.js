export function pad() {
  let p = Array.from(navigator.getGamepads?.() || []).find(Boolean)
  const axis = (i) => {
    let v = p?.axes[i] || 0
    return (Math.sign(v) * Math.max(0, Math.abs(v) - 0.18)) / 0.82
  }
  return {
    x: axis(0),
    y: axis(1),
    yaw: axis(2),
    pitch: axis(3),
    buttons: p?.buttons.map((x) => x.pressed) || [],
  }
}
export function bind(signal) {
  return (target, name, handler, opts = {}) => target.addEventListener(name, handler, { ...opts, signal })
}

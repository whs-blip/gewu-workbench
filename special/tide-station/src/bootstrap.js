const base = '../../vendor/three/',
  external = new URLSearchParams(location.search).get('base') === 'project'
window.vendorRoot = external ? base : './runtime/vendor/three/'
let url = (p) => new URL(window.vendorRoot + p, document.baseURI).href
const im = document.createElement('script')
im.type = 'importmap'
im.textContent = JSON.stringify({
  imports: {
    three: url('build/three.module.js'),
    'three/webgpu': url('build/three.webgpu.js'),
    'three/tsl': url('build/three.tsl.js'),
    'three/addons/': url('examples/jsm/'),
  },
})
document.head.append(im)
await import(external ? '../../portal/brand.js' : '../runtime/portal/brand.js').catch(
  () => import('../runtime/portal/brand.js'),
)
await import('./main.js')

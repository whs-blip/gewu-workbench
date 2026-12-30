// Five world-space anchors, with separate materials for each inspection target.
export async function clues(T, loader) {
  const {scene: root} = await loader.loadAsync(new URL('../assets/clues/artifacts.glb', import.meta.url).href)
  root.name = '案上器玩'
  const targets = {}, sets = {}, materials = new Set(), maps = new Set(), geometries = new Set()
  for (const id of ['ledger','seal','ash']) {
    targets[id] = root.getObjectByName(id)
    sets[id] = []
  }
  const active = new Set()
  for (const group of root.children) {
    const id = group.name
    group.traverse(mesh => {
      if (!mesh.isMesh) return
      mesh.receiveShadow = true
      const mat = mesh.material
      if (active.has(mat)) mesh.material = mat.clone()
      active.add(mat)
      if (sets[id]) {
        mesh.userData.clue = id
        sets[id].push(mesh.material)
      }
      materials.add(mesh.material)
      geometries.add(mesh.geometry)
      for (const p of Object.values(mesh.material)) if (p?.isTexture) maps.add(p)
    })
  }
  for (const t of maps) if (t.colorSpace === T.SRGBColorSpace) t.anisotropy = 4
  const embers = root.getObjectByName('brazier_ember').material
  const glint = new T.Color(0xffa43c)
  function update(t, selected) {
    embers.emissiveIntensity = 1.8 + 0.25*Math.sin(4.15*t) + 0.11*Math.cos(13*t)
    for (const [id, batch] of Object.entries(sets)) for (const m of batch) {
      m.emissive.copy(glint)
      m.emissiveIntensity = id === selected ? 0.085 + 0.024*Math.sin(3.1*t) : 0
    }
  }
  function dispose() {
    root.removeFromParent()
    for (const t of maps) {t.dispose();t.image?.close?.()}
    for (const m of materials) m.dispose()
    for (const g of geometries) g.dispose()
    root.clear()
  }
  update(0, null)
  return {root,targets,update,dispose}
}

import * as T from 'three'

const base=T.Object3D.prototype.updateMatrixWorld

// Same as Object3D.updateMatrixWorld, except that hidden subtrees are not
// walked. The renderer never reads the world matrix of a hidden object, and
// the crowd keeps a large pool of hidden people in the scene, so walking them
// every render cost more than everything that is actually drawn. Only roots
// marked userData.lazyMatrix are skipped: trains and station parts are
// shown and hidden by code that relies on the normal update. A skipped
// object is flagged so that its whole subtree is recomputed on the first
// update after it becomes visible again.
function update(o:T.Object3D,force:boolean){
  if(o.matrixAutoUpdate)o.updateMatrix()
  if(o.matrixWorldNeedsUpdate||force){
    if(o.matrixWorldAutoUpdate){
      if(o.parent===null)o.matrixWorld.copy(o.matrix)
      else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix)
    }
    o.matrixWorldNeedsUpdate=false
    force=true
  }
  const children=o.children
  for(let i=0,l=children.length;i<l;i++){
    const c=children[i]
    if(!c.visible && c.userData.lazyMatrix){c.matrixWorldNeedsUpdate=true;continue}
    // Cameras, skinned meshes and similar classes extend the update with
    // their own work, so they keep their own method.
    if(c.updateMatrixWorld!==base)c.updateMatrixWorld(force)
    else update(c,force)
  }
}

export function skipHiddenMatrixUpdates(scene:T.Scene){
  scene.updateMatrixWorld=function(force?:boolean){update(this,!!force)}
}

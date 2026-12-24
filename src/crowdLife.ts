import * as T from 'three'

// Small touches that make the people standing about look less like
// mannequins, done on the bones after the animation has posed them: the head
// turns to look at something (a friend, the train coming, the player), tips
// down over a phone, and one forearm comes up to hold that phone.

type Bones={neck:T.Object3D|null,neck1:T.Object3D|null,head:T.Object3D|null,
  arms:{arm:T.Object3D|null,fore:T.Object3D|null,hand:T.Object3D|null,finger:T.Object3D|null}[]}
const cache=new WeakMap<T.Object3D,Bones>()
function bonesOf(root:T.Object3D):Bones {
  let b=cache.get(root)
  if (!b) {
    const by=(n:string)=>root.getObjectByName(n)??null
    b={neck:by('Neck'),neck1:by('Neck1'),head:by('Head'),
      arms:['Left','Right'].map(s=>({arm:by(s+'Arm'),fore:by(s+'ForeArm'),hand:by(s+'Hand'),finger:by(s+'HandFinger1')}))}
    cache.set(root,b)
  }
  return b
}

const UP=new T.Vector3(0,1,0)
const qW=new T.Quaternion(), qP=new T.Quaternion(), qR=new T.Quaternion(), qOld=new T.Quaternion()
const qy=new T.Quaternion(), qp=new T.Quaternion()
const v0=new T.Vector3(), v1=new T.Vector3(), v2=new T.Vector3(), axis=new T.Vector3()

// Turn a bone in world space by q, keeping it on its parent.
function rotateWorld(bone:T.Object3D, q:T.Quaternion) {
  bone.getWorldQuaternion(qW).premultiply(q)
  bone.parent!.getWorldQuaternion(qP).invert()
  bone.quaternion.copy(qP.multiply(qW))
  bone.updateMatrixWorld(true)
}

// Point a bone (from its joint towards its child joint) at a world target,
// blended with the pose the animation gave it by w.
function aim(bone:T.Object3D, child:T.Object3D|null, target:T.Vector3, w:number) {
  qOld.copy(bone.quaternion)
  bone.getWorldPosition(v0)
  if (child) child.getWorldPosition(v1).sub(v0).normalize()
  else v1.set(0,1,0).applyQuaternion(bone.getWorldQuaternion(qW))
  v2.copy(target).sub(v0).normalize()
  qR.setFromUnitVectors(v1,v2)
  bone.getWorldQuaternion(qW).premultiply(qR)
  bone.parent!.getWorldQuaternion(qP).invert()
  bone.quaternion.copy(qP.multiply(qW))
  if (w<1) bone.quaternion.copy(qOld.slerp(bone.quaternion,w))
  bone.updateMatrixWorld(true)
}

// Head turned by yaw (radians, to the left is positive, about the vertical)
// and tipped forward by pitch, shared out over the neck and the head so the
// whole neck bends instead of the head swivelling on a stiff column.
const SHARE:[keyof Bones,number][]=[['neck',.3],['neck1',.25],['head',.45]]
export function turnHead(root:T.Object3D, heading:number, yaw:number, pitch:number) {
  if (Math.abs(yaw)<.01 && Math.abs(pitch)<.01) return
  const b=bonesOf(root)
  if (!b.head) return
  b.head.parent!.updateWorldMatrix(true,false)
  const face=heading+yaw
  // Axis that tips the face down: up × forward.
  axis.set(Math.sin(face),0,Math.cos(face))
  axis.crossVectors(UP,axis).normalize()
  for (const [key,share] of SHARE) {
    const bone=b[key] as T.Object3D|null
    if (!bone) continue
    qy.setFromAxisAngle(UP,yaw*share)
    qp.setFromAxisAngle(axis,pitch*share)
    rotateWorld(bone,qp.multiply(qy))
  }
}

// One hand holds a phone a forearm's length in front of the chest, the elbow
// tucked in at the side. hand: 0 left, 1 right. w eases it in and out.
const shoulder=new T.Vector3(), neckAt=new T.Vector3(), inward=new T.Vector3(), fwd=new T.Vector3()
const elbowAt=new T.Vector3(), handAt=new T.Vector3(), tipAt=new T.Vector3()
export function holdPhone(root:T.Object3D, heading:number, scale:number, hand:number, w:number, phone:T.Object3D|null) {
  const b=bonesOf(root), s=b.arms[hand]
  if (!s.arm || !s.fore || !s.hand || !b.neck || w<.01) return false
  s.arm.getWorldPosition(shoulder)
  b.neck.getWorldPosition(neckAt)
  fwd.set(Math.sin(heading),0,Math.cos(heading))
  inward.set(neckAt.x-shoulder.x,0,neckAt.z-shoulder.z)
  inward.addScaledVector(fwd,-inward.dot(fwd))
  if (inward.lengthSq()<1e-6) return false
  inward.normalize()
  // Elbow by the side and a touch forward; hand in front of the lower chest.
  elbowAt.copy(shoulder).addScaledVector(UP,-.27*scale).addScaledVector(fwd,.09*scale).addScaledVector(inward,-.03*scale)
  handAt.copy(shoulder).addScaledVector(UP,-.13*scale).addScaledVector(fwd,.3*scale).addScaledVector(inward,.1*scale)
  aim(s.arm,s.fore,elbowAt,w)
  aim(s.fore,s.hand,handAt,w)
  if (s.finger) {
    // The hand carries on forward and a little up, palm towards the face.
    tipAt.copy(handAt).addScaledVector(fwd,.1*scale).addScaledVector(UP,.03*scale)
    aim(s.hand,s.finger,tipAt,w)
  }
  if (phone && s.finger) {
    // Turn the palm up towards the face (the arm aim leaves it facing out):
    // roll the hand half a turn about its own length.
    s.hand.getWorldPosition(v0); s.finger.getWorldPosition(v1)
    v1.sub(v0).normalize()
    qR.setFromAxisAngle(v1,Math.PI*w)
    s.hand.getWorldQuaternion(qW).premultiply(qR)
    s.hand.parent!.getWorldQuaternion(qP).invert()
    s.hand.quaternion.copy(qP.multiply(qW))
    s.hand.updateMatrixWorld(true)
  }
  if (phone) {
    s.hand.getWorldPosition(v0)
    if (s.finger) s.finger.getWorldPosition(v1); else v1.copy(v0).addScaledVector(fwd,.08)
    // Lying on the palm (between wrist and knuckles), not out past the fingers.
    phone.position.copy(v0).lerp(v1,.5).addScaledVector(UP,.022*scale)
    // Fingers close up round the far edge of the phone.
    if (s.finger) {
      tipAt.copy(v1).addScaledVector(UP,.06*scale).addScaledVector(inward,.015*scale).addScaledVector(fwd,.015*scale)
      aim(s.finger,null,tipAt,w)
    }
    // Screen tilted up towards the eyes.
    b.head!.getWorldPosition(v2)
    phone.up.copy(fwd)
    phone.lookAt(v2)
    phone.scale.setScalar(scale)
    phone.visible=w>.6
  }
  return true
}

// A phone: a dark slab with a dimly lit screen on the side facing +z.
export function makePhone() {
  const g=new T.Group()
  const body=new T.Mesh(new T.BoxGeometry(.072,.148,.009),new T.MeshStandardMaterial({color:'#121315',roughness:.35,metalness:.2}))
  const screen=new T.Mesh(new T.PlaneGeometry(.064,.136),new T.MeshBasicMaterial({color:'#8fa6c4'}))
  screen.position.z=.0052
  g.add(body,screen)
  g.visible=false
  for (const m of [body,screen]) {m.castShadow=false; m.frustumCulled=false}
  return g
}

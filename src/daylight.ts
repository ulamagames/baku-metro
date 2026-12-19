import * as T from 'three'
import { asin, atan, clamp, float, renderGroup, smoothstep, texture, uniform, vec2 } from 'three/tsl'

export const sunDir = new T.Vector3(.55,.245,-.8).normalize()
// Underground: no sunlight reaches the station.
export const solarPower = new T.Color(0,0,0)
// The summer sun sits high behind the viewer's right shoulder. Keep its
// direction identical in the HDR sky, probe bake, shadows and water.
export const summerSun = new T.Vector3(.729,1,.534).normalize()
export const summerPower = new T.Color(9.6,9.26,8.12)
// Probe grid over the whole underground station: 28 x 9 x 116 m.
export const cells = new T.Vector3(56,18,232)
export const origin = new T.Vector3(-13.75,-1.75,-57.75)
export const pitch = .5
// Baku Metro: five-car trains on the 100 m platforms.
export const trainLength = 100
export const trainSpeed = 14.85
export const nose = uniform(-180).setGroup(renderGroup)
// Baku: actual world-space z speeds of the left train (A) and the right
// train (B), and the z of B's front, for motion vectors. Both trains stop.
export const trainMotion = { speedA:uniform(0).setGroup(renderGroup), speedB:uniform(0).setGroup(renderGroup), noseB:uniform(1e4).setGroup(renderGroup) }

// Align the solar disc with the key light, preserving the panorama's horizon.
export const skyGLSL=/*glsl*/`
  uniform sampler2D panorama;
  uniform vec3 sunDir;
  vec3 skyRadiance(vec3 ray) {
    float elev = asin(clamp(ray.y,-1.,1.));
    float azi = atan(ray.z,ray.x)-atan(sunDir.z,sunDir.x);
    #ifdef SUMMER
    return textureLod(panorama,vec2(.595+azi*.15915494,.5+elev*.31830989),0.).rgb;
    #else
    float sunHeight = asin(sunDir.y);
    float tilt = (sunHeight-.0399)*(1.-smoothstep(sunHeight,1.55,elev));
    vec2 uv = vec2(.60034+azi*.15915494,.5+(elev-tilt)*.31830989);
    return textureLod(panorama,uv,0.).rgb;
    #endif
  }
`

export function skyRadianceTSL(panorama:T.Texture, sun:T.Vector3, ray:any, summer:boolean) {
  const elev=asin(clamp(ray.y,-1,1))
  const azi=atan(ray.z,ray.x).sub(Math.atan2(sun.z,sun.x))
  const lod0=float(0)
  if(summer) {
    const uv=vec2(azi.mul(.15915494).add(.595),elev.mul(.31830989).add(.5))
    return texture(panorama,uv).level(lod0).rgb
  }
  const sunHeight=Math.asin(sun.y)
  const tilt=float(sunHeight-.0399).mul(smoothstep(sunHeight,1.55,elev).oneMinus())
  const uv=vec2(azi.mul(.15915494).add(.60034),elev.sub(tilt).mul(.31830989).add(.5))
  return texture(panorama,uv).level(lod0).rgb
}

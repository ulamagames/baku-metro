// Piston wind: a train pushing air ahead of it through the tunnel blows hard
// across Nizami's platforms just before it arrives, and a steady draught
// comes down the escalator shaft. Set by the trains, read by sound and camera.
export const wind={piston:0}

export function draught(x:number,z:number){
  // Around the foot of the escalators and in the shaft.
  const foot=Math.max(0,1-Math.hypot(Math.max(0,Math.abs(x)-3),Math.max(0,40-z,z-48))/8)
  return Math.max(foot*.55,z>47?.35:0)
}

export function windAt(x:number,z:number){
  // The gust is strongest on the platforms and fades into the central hall.
  const side=Math.min(1,.35+Math.max(0,Math.abs(x)-4)/3)
  return Math.min(1,wind.piston*side+draught(x,z))
}

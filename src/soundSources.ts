// Live references the soundscape listens to, filled in by the systems that
// own them. Kept separate so audio code does not import heavy scene modules.
export type Audible={mode:string,x:number,z:number,train:number}
export const soundSources:{crowd:readonly Audible[]}={crowd:[]}

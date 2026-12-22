import sys,math
for f in sys.argv[1:]:
    L=open(f).read().split('\n'); i=next(k for k,l in enumerate(L) if l.startswith('MOTION'))
    n=int(L[i+1].split(':')[1]); ft=float(L[i+2].split(':')[1]); rows=L[i+3:i+3+n]
    P=[list(map(float,r.split()[:3])) for r in rows if r.strip()]
    fps=round(1/ft); out=[]
    for s in range(0,len(P)//fps):
        a=P[s*fps]; b=P[min(len(P)-1,(s+1)*fps)]
        out.append(f"{s}:{a[1]:.0f}/{math.hypot(b[0]-a[0],b[2]-a[2]):.0f}")
    print(f, f"{len(P)/fps:.0f}s", ' '.join(out[:60]))

"""Small modelling kit used by side39.py (meshes from win36, solids from left37)."""
from win36 import *
A=lambda *v:np.array(v,float)
def nrm(v):v=np.asarray(v,float);return v/max(np.linalg.norm(v),1e-12)
def quad(m,a,b,c,e,out):m.sheet(np.array([[a,b],[e,c]],float),False,np.asarray(out,float))
def frame(o,n,up=(0,1,0)):n=nrm(n);u=nrm(np.asarray(up,float)-n*(n@np.asarray(up,float)));return np.asarray(o,float),np.cross(u,n),u,n
def lathe(m,F,prof,seg=20,sx=1.,sy=1.):
    o,x,y,n=F;a=np.linspace(0,2*np.pi,seg,endpoint=False);D_=np.cos(a)[:,None]*x*sx+np.sin(a)[:,None]*y*sy;G=np.stack([o+r*D_+h*n for r,h in prof],1);t=np.gradient(np.array(prof,float),axis=0);m.sheet(G,True,D_[:,None,:]*t[None,:,1:2]-n*t[None,:,:1])
def tube(m,Q,r,seg=8,caps=True):
    Q=np.asarray(Q,float);T=np.gradient(Q,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);u=nrm(np.cross(T[0],[.3,.9,.2]));U=[]
    for t in T:u=nrm(u-t*(u@t));U.append(u)
    U=np.array(U);W=np.cross(T,U);a=np.linspace(0,2*np.pi,seg,endpoint=False);D_=np.cos(a)[:,None,None]*U+np.sin(a)[:,None,None]*W;m.sheet(Q+r*D_,True,D_)
    if caps:
        for e,s in((0,-1),(-1,1)):lathe(m,(Q[e],U[e],W[e],T[e]*s),[(r,0),(.0001,0)],seg)
def box(m,F,x0,x1,y0,y1,h0,h1,b=.0015):
    o,x,y,n=F;p=lambda u,v,h:o+u*x+v*y+h*n;quad(m,p(x0+b,y0+b,h1),p(x1-b,y0+b,h1),p(x1-b,y1-b,h1),p(x0+b,y1-b,h1),n)
    for (ax,ay),(bx,by),v in(((x0,y0),(x1,y0),-y),((x1,y0),(x1,y1),x),((x1,y1),(x0,y1),y),((x0,y1),(x0,y0),-x)):
        ia=lambda q:(q[0]+(b if q[0]==x0 else -b),q[1]+(b if q[1]==y0 else -b));quad(m,p(ax,ay,h0),p(bx,by,h0),p(bx,by,h1-b),p(ax,ay,h1-b),v);quad(m,p(ax,ay,h1-b),p(bx,by,h1-b),p(*ia((bx,by)),h1),p(*ia((ax,ay)),h1),v+n)
def scr(m,F,u=0,v=0,h=0,r=.004,seg=8):o,x,y,n=F;lathe(m,(o+u*x+v*y,x,y,n),[(r,h),(r*.86,h+.0012),(.0001,h+.0015)],seg)
def ears(P):
    P=[tuple(p) for p in P];ar=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(P,P[1:]+P[:1]));ix=list(range(len(P)));ix=ix if ar>0 else ix[::-1];T=[]
    cr=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    while len(ix)>3:
        for k in range(len(ix)):
            i,j,l=ix[k-1],ix[k],ix[(k+1)%len(ix)];a,b,c=P[i],P[j],P[l]
            if cr(a,b,c)<=1e-12 or any(cr(a,b,P[q])>=0 and cr(b,c,P[q])>=0 and cr(c,a,P[q])>=0 for q in ix if q not in(i,j,l)):continue
            T.append((i,j,l));ix.pop(k);break
        else:break
    return T+[tuple(ix)]
def plate(m,F,poly,h0,h1):   # flat plate of any outline
    o,x,y,n=F;p=lambda q,h:o+q[0]*x+q[1]*y+h*n;poly=np.array(poly,float);c=poly.mean(0);V=np.array([p(q,h1) for q in poly]);T=np.array(ears(poly));f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])@n<0;T[f]=T[f][:,::-1]
    m.V.append(V);m.N.append(np.tile(n,(len(V),1)));m.J.append(T+m.n);m.n+=len(V);ar=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,np.roll(poly,-1,0)))
    for a,b in zip(poly,np.roll(poly,-1,0)):t=(b-a)*np.sign(ar);quad(m,p(a,h0),p(b,h0),p(b,h1),p(a,h1),t[1]*x-t[0]*y)
def strap(m,Q,side,w,t):   # flat bar along a path; side = direction of its width
    Q=np.asarray(Q,float);T=np.gradient(Q,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);s=nrm(side);N=np.cross(T,s);N/=np.linalg.norm(N,axis=1,keepdims=True);b=.0022;c=[(-w/2,-t/2+b),(-w/2+b,-t/2),(w/2-b,-t/2),(w/2,-t/2+b),(w/2,t/2-b),(w/2-b,t/2),(-w/2+b,t/2),(-w/2,t/2-b)]
    G=np.array([Q+u*s+v*N for u,v in c]);D=np.array([np.tile(u*s,(len(Q),1))/w+v*N/t for u,v in c]);m.sheet(G,True,D)
    for e,k in((0,-1),(-1,1)):
        V=G[:,e];n=T[e]*k;J=np.array([(0,i,i+1) for i in range(1,7)]);f=np.cross(V[J[:,1]]-V[J[:,0]],V[J[:,2]]-V[J[:,0]])@n<0;J[f]=J[f][:,::-1];m.V.append(V);m.N.append(np.tile(n,(8,1)));m.J.append(J+m.n);m.n+=8
def cr(P0,n_):   # smooth curve through points
    P0=np.array(P0,float);o_=[]
    for v in np.linspace(0,len(P0)-1,n_):
        i=min(int(v),len(P0)-2);f=v-i;a_,b_,c1,e=P0[max(i-1,0)],P0[i],P0[i+1],P0[min(i+2,len(P0)-1)];o_.append(.5*((2*b_)+(-a_+c1)*f+(2*a_-5*b_+4*c1-e)*f*f+(-a_+3*b_-3*c1+e)*f**3))
    return np.array(o_)
def mirror(m):
    q=Mesh();q.V=[v*[-1,1,1] for v in m.V];q.N=[v*[-1,1,1] for v in m.N];q.J=[j[:,::-1] for j in m.J];q.n=m.n;return q

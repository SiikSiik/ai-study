import AppKit
import simd
typealias V=SIMD3<Float>
@inline(__always) func smin(_ a:Float,_ b:Float,_ k:Float)->Float{let h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*0.25}
@inline(__always) func smax(_ a:Float,_ b:Float,_ k:Float)->Float{ -smin(-a,-b,k)}
@inline(__always) func ell(_ p:V,_ c:V,_ r:V)->Float{let q=p-c;let k0=length(q/r);let k1=length(q/(r*r));return k1<1e-6 ? -min(r.x,min(r.y,r.z)) : k0*(k0-1)/k1}
@inline(__always) func cap(_ p:V,_ a:V,_ b:V,_ ra:Float,_ rb:Float)->Float{let pa=p-a,ba=b-a;let h=simd_clamp(dot(pa,ba)/dot(ba,ba),0,1);return length(pa-ba*h)-(ra+(rb-ra)*h)}
func rotY(_ p:V,_ a:Float)->V{let c=cos(a),s=sin(a);return V(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)}
func rotX(_ p:V,_ a:Float)->V{let c=cos(a),s=sin(a);return V(p.x,c*p.y-s*p.z,s*p.y+c*p.z)}
func rotZ(_ p:V,_ a:Float)->V{let c=cos(a),s=sin(a);return V(c*p.x-s*p.y,s*p.x+c*p.y,p.z)}
struct Curl{var c:V;var n:V;var u:V;var v:V;var r:Float;var ph:Float;var dir:Float}
var curls:[Curl]=[]
var seed:UInt64=11
func rnd()->Float{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Float((seed>>33)&0xffffff)/Float(0xffffff)}
let sc=V(0,0.30,-0.10),sr=V(0.70,0.72,0.82),hr=V(0.75,0.80,0.87)
func buildCurls(){
 var pts:[V]=[]
 for _ in 0..<6000{
  let z=rnd()*2-1,a=rnd()*6.28318;let q=(1-z*z).squareRoot()
  let d=V(q*cos(a),z,q*sin(a));let p=sc+d*hr*1.02
  // 이마선: 앞은 높고 옆은 귀 앞까지 내려온다
  let front=p.z
  let line:Float = front>0.35 ? 0.56-0.12*abs(p.x)/0.4+0.05*sin(p.x*9) : (front>0.02 ? 0.18+(front-0.02)/0.33*0.32 : -0.42)
  if p.y<line{continue}
  if front>0.02 && front<0.3 && p.y<0.1{continue}
  if pts.contains(where:{length($0-p)<0.165}){continue}
  pts.append(p)
  let n=normalize(d/sr);let t=normalize(cross(n,V(0.3,1,0.2)));let b=cross(n,t)
  curls.append(Curl(c:p,n:n,u:t,v:b,r:0.105+rnd()*0.105,ph:rnd()*6.28,dir:rnd()>0.5 ? 1 : -1))
 }
}
func hair(_ p:V)->Float{
 let base=ell(p,sc,hr)
 if base>0.45{return base-0.24}
 var d:Float=9
 for c in curls{
  let q=p-c.c;let l=length(q)
  if l>0.42{continue}
  let x=dot(q,c.u),y=dot(q,c.v),z=dot(q,c.n)
  let rr=(x*x+y*y).squareRoot()
  let e=length(V(x,y,z*1.15))-c.r
  let sw=sin(atan2(y,x)*c.dir+rr*(6.6/c.r)+c.ph)
  d=smin(d,e-0.024*sw*min(1,rr*14),0.035)
 }
 return d
}
func head(_ p0:V)->Float{
 let p=p0;let a=V(abs(p.x),p.y,p.z)
 var d=ell(p,sc,sr)
 d=smin(d,ell(p,V(0,0.34,0.30),V(0.50,0.42,0.43)),0.18)
 d=smin(d,ell(p,V(0,-0.24,0.16),V(0.50,0.70,0.52)),0.20)
 d=smin(d,cap(a,V(0.45,-0.40,0.00),V(0.13,-0.84,0.46),0.13,0.12),0.20)      // 턱선
 d=smin(d,ell(p,V(0,-0.86,0.54),V(0.17,0.12,0.15)),0.12)                      // 턱
 d=smin(d,ell(a,V(0.33,-0.16,0.42),V(0.17,0.13,0.17)),0.24)                   // 광대
 d=smin(d,ell(p,V(0,-0.47,0.52),V(0.25,0.21,0.20)),0.14)                      // 입 둘레
 d=smax(d,-ell(a,V(0.235,0.03,0.76),V(0.17,0.105,0.21)),0.10)                 // 눈구멍
 d=smin(d,cap(a,V(0.10,0.165,0.700),V(0.30,0.200,0.640),0.056,0.052),0.07)    // 눈썹뼈
 d=smin(d,cap(a,V(0.30,0.205,0.625),V(0.45,0.10,0.44),0.045,0.035),0.08)
 // 눈알, 눈꺼풀, 파낸 눈동자
 let ec=V(0.235,0.005,0.505)
 let R:Float=0.168
 var eye=length(a-ec)-R
 let gz=normalize(V(p.x>0 ? -0.16:0.16,0.03,1))
 let ep=a-ec
 eye=smax(eye,-(length(ep-gz*(R+0.010))-0.050),0.008)
 let ring=abs(length(ep-gz*R)-0.082)
 eye += 0.0035*exp(-ring*ring/0.00005)
 // 눈꺼풀: 눈알보다 조금 큰 껍질에서 아몬드 모양 틈을 파낸다
 let ex=ep.x/0.158
 let upY=0.078*(1-ex*ex)+0.006, loY = -0.060*(1-ex*ex)-0.004
 let open=max(ep.y-upY,loY-ep.y)
 var lid=length(ep)-(R+0.031)
 lid=smax(lid,-open-0.0,0.016)
 lid=max(lid,-(ep.z-0.02))
 let crease=ep.y-(upY+0.052)
 lid += 0.012*exp(-crease*crease/0.00022)
 d=smin(d,lid,0.045)
 d=min(d,eye)
 // 코
 d=smin(d,cap(p,V(0,0.18,0.685),V(0,-0.19,0.875),0.066,0.070),0.08)
 d=smin(d,ell(p,V(0,-0.240,0.880),V(0.088,0.070,0.082)),0.06)
 d=smin(d,ell(a,V(0.088,-0.262,0.785),V(0.056,0.050,0.090)),0.055)
 d=smax(d,-ell(a,V(0.050,-0.322,0.815),V(0.027,0.028,0.048)),0.02)
 // 입술
 d=smax(d,-cap(p,V(0,-0.345,0.80),V(0,-0.420,0.775),0.018,0.024),0.035)
 var up=cap(a,V(0.045,-0.448,0.748),V(0.190,-0.506,0.628),0.054,0.024)
 up=smin(up,ell(p,V(0,-0.468,0.748),V(0.045,0.034,0.040)),0.03)
 d=smin(d,up,0.020)
 d=smin(d,cap(a,V(0.0,-0.580,0.738),V(0.150,-0.548,0.648),0.066,0.030),0.030)
 d=smax(d,-cap(a,V(0,-0.514,0.835),V(0.195,-0.524,0.668),0.014,0.006),0.016)
 d=smax(d,-ell(p,V(0,-0.690,0.775),V(0.16,0.045,0.090)),0.07)
 // 귀
 var ear=ell(a,V(0.675,-0.02,-0.02),V(0.060,0.195,0.125))
 ear=smax(ear,-ell(a,V(0.745,0.00,0.015),V(0.055,0.125,0.070)),0.03)
 ear=smin(ear,ell(a,V(0.665,-0.185,0.035),V(0.045,0.062,0.050)),0.03)
 d=smin(d,ear,0.04)
 d=smin(d,hair(p),0.03)
 return d
}
let yaw:Float = 0.52, pitch:Float = -0.03, roll:Float = 0.05
func body(_ p:V)->Float{
 var d=cap(p,V(0.02,-0.55,-0.18),V(0.06,-1.95,-0.30),0.40,0.46)
 d=smin(d,cap(p,V(0.52,-0.50,0.05),V(0.10,-1.78,0.22),0.085,0.075),0.10)
 d=smin(d,cap(p,V(-0.42,-0.55,-0.30),V(-0.06,-1.78,0.22),0.085,0.070),0.10)
 d=smin(d,ell(p,V(0.02,-1.02,0.22),V(0.075,0.10,0.08)),0.10)
 d=smin(d,ell(p,V(0,-2.45,-0.32),V(1.75,0.66,0.62)),0.34)
 d=smin(d,cap(p,V(0.12,-1.90,0.24),V(1.3,-2.02,-0.10),0.055,0.03),0.26)
 d=smin(d,cap(p,V(-0.12,-1.90,0.24),V(-1.3,-2.02,-0.10),0.055,0.03),0.26)
 d=smax(d,-ell(p,V(0,-1.84,0.52),V(0.10,0.10,0.14)),0.16)
 return d
}
func toHead(_ p:V)->V{ rotY(rotX(rotZ(p,roll),pitch),yaw) }
func map(_ p:V)->Float{ smin(head(toHead(p)),body(p),0.10) }
func normal(_ p:V)->V{let e:Float=0.0022;let k0=V(1,-1,-1),k1=V(-1,-1,1),k2=V(-1,1,-1),k3=V(1,1,1);return normalize(k0*map(p+k0*e)+k1*map(p+k1*e)+k2*map(p+k2*e)+k3*map(p+k3*e))}
func shadow(_ o:V,_ l:V)->Float{var t:Float=0.03,r:Float=1;for _ in 0..<44{let h=map(o+l*t);r=min(r,9*h/t);if r<0.01{return 0};t+=simd_clamp(h*0.8,0.015,0.12);if t>2.6{break}};return simd_clamp(r,0,1)}
func ao(_ p:V,_ n:V)->Float{var o:Float=0,s:Float=1;for i in 1...5{let h=Float(i)*0.045;o+=(h-map(p+n*h))*s;s*=0.75};return simd_clamp(1-2.6*o,0,1)}
let args=CommandLine.arguments
let W=Int(args[2])!,H=W*1200/1700
buildCurls()
var out=[UInt8](repeating:0,count:W*H*4)
let key=normalize(V(-0.62,0.62,0.62)),fill=normalize(V(0.8,0.1,0.5))
let span:Float = 3.50*1700/1200
let cx:Float = 0.02, cy:Float = -0.36
out.withUnsafeMutableBufferPointer{buf in let b=buf
DispatchQueue.concurrentPerform(iterations:H){y in
 for x in 0..<W{
  var acc:Float=0,cov:Float=0
  for s in 0..<2{
   let sx=(Float(x)+(s==0 ? 0.25:0.75))/Float(W)-0.5,sy=(Float(y)+(s==0 ? 0.3:0.7))/Float(H)-0.5
   let tgt=V(cx+sx*span,cy-sy*span*Float(H)/Float(W),0)
   let ro=V(cx*0.5,cy+0.1,9);let rd=normalize(tgt-ro)
   var t:Float=7.2,hit=false
   for _ in 0..<150{let h=map(ro+rd*t);if h<0.0012{hit=true;break};t+=h*0.72;if t>11.5{break}}
   if !hit{continue}
   let p=ro+rd*t,n=normal(p)
   let k=max(0,dot(n,key))*shadow(p+n*0.004,key)
   let o=ao(p,n)
   let rim=powf(1-max(0,-dot(n,rd)),3)
   let v=(k*0.98+max(0,dot(n,fill))*0.11+0.05+rim*0.16)*(0.35+0.65*o)
   acc+=min(1,v);cov+=1}
  let a=acc/2,i=(y*W+x)*4
  let e=UInt8(simd_clamp(powf(a,1/1.25),0,1)*255)
  b[i]=e;b[i+1]=e;b[i+2]=e;b[i+3]=e // 흰색 + 투명도(미리 곱한 값)
 }}}
let prov=CGDataProvider(data:Data(out) as CFData)!
let img=CGImage(width:W,height:H,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:W*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGBitmapInfo(rawValue:CGImageAlphaInfo.premultipliedLast.rawValue),provider:prov,decode:nil,shouldInterpolate:true,intent:.defaultIntent)!
try! NSBitmapImageRep(cgImage:img).representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:args[1]))
// 어두운 바탕 미리보기
if args.count>3{let g=CGContext(data:nil,width:W,height:H,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
g.setFillColor(CGColor(red:0.1,green:0.12,blue:0.2,alpha:1));g.fill(CGRect(x:0,y:0,width:W,height:H));g.draw(img,in:CGRect(x:0,y:0,width:W,height:H))
try! NSBitmapImageRep(cgImage:g.makeImage()!).representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:args[3]))}
print("curls",curls.count)

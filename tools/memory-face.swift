// 피그마의 얼굴(memory.png)에서 구름을 걷어 내고 조각상처럼 명암을 입힌다.
// 쓰는 법: swiftc -O memory-face.swift -o /tmp/face && /tmp/face Asset/memory.png Asset/face.png
// 좌표는 원본을 874x1200으로 줄였을 때의 픽셀. 결과는 좌우를 뒤집어 저장한다.
import AppKit
let a=CommandLine.arguments
let W=874,H=1200
func ctx(_ w:Int,_ h:Int)->CGContext{CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!}
typealias F=[Float]
func blur(_ s:F,_ r:Int)->F{ // 상자 흐림 세 번
 var x=s,y=s
 for _ in 0..<3{
  for j in 0..<H{var t:Float=0;for i in -r...r{t+=x[j*W+min(max(i,0),W-1)]};for i in 0..<W{y[j*W+i]=t/Float(2*r+1);t+=x[j*W+min(i+r+1,W-1)]-x[j*W+max(i-r,0)]}}
  for i in 0..<W{var t:Float=0;for j in -r...r{t+=y[min(max(j,0),H-1)*W+i]};for j in 0..<H{x[j*W+i]=t/Float(2*r+1);t+=y[min(j+r+1,H-1)*W+i]-y[max(j-r,0)*W+i]}}
 }
 return x}
func ss(_ a:Float,_ b:Float,_ x:Float)->Float{let t=min(max((x-a)/(b-a),0),1);return t*t*(3-2*t)}
func smax(_ a:Float,_ b:Float,_ k:Float)->Float{let h=max(k-abs(a-b),0)/k;return max(a,b)+h*h*k*0.25}
func lerp(_ x:Float,_ p:[(Float,Float)])->Float{if x<=p[0].0{return p[0].1};for i in 1..<p.count where x<=p[i].0{let t=(x-p[i-1].0)/(p[i].0-p[i-1].0);let s=t*t*(3-2*t);return p[i-1].1+(p[i].1-p[i-1].1)*(0.5*t+0.5*s)};return p.last!.1}
func poly(_ p:[(Float,Float)])->F{let g=ctx(W,H);g.setFillColor(CGColor(gray:1,alpha:1));g.translateBy(x:0,y:CGFloat(H));g.scaleBy(x:1,y:-1);g.move(to:CGPoint(x:Double(p[0].0),y:Double(p[0].1)));for q in p.dropFirst(){g.addLine(to:CGPoint(x:Double(q.0),y:Double(q.1)))};g.closePath();g.fillPath();let d=g.data!.assumingMemoryBound(to:UInt8.self);return (0..<W*H).map{Float(d[$0*4+3])/255}}
// 원본 선의 짙기
let src=NSBitmapImageRep(data:try! Data(contentsOf:URL(fileURLWithPath:a[1])))!.cgImage!
let sg=ctx(W,H);sg.interpolationQuality = .high;sg.draw(src,in:CGRect(x:0,y:0,width:W,height:H))
let sd=sg.data!.assumingMemoryBound(to:UInt8.self)
let line:F=(0..<W*H).map{Float(sd[$0*4+3])/255}
let fine=blur(line,1),wide=blur(line,16)
// 구름을 뺀 윤곽
let out:[(Float,Float)]=[(395,30),(330,45),(270,75),(235,115),(200,160),(175,192),(158,232),(138,272),(118,312),(105,348),(100,400),(95,440),(92,490),(100,522),(125,552),(140,590),(155,640),(172,690),(178,740),(192,800),(194,850),(150,905),(78,945),(170,1030),(240,1075),(330,1110),(390,1130),(440,1122),(560,1130),(605,1105),(660,1060),(707,1005),(665,980),(628,940),(630,880),(618,800),(625,720),(640,680),(680,640),(700,600),(710,560),(712,480),(720,410),(717,375),(706,340),(700,300),(696,250),(688,200),(670,150),(640,110),(590,75),(520,45),(450,30)]
let mask=blur(poly(out),4).map{ss(0.35,0.65,$0)}
let cloud=blur(poly([(40,360),(100,305),(150,262),(190,208),(250,195),(330,182),(365,205),(385,212),(440,225),(490,225),(505,245),(480,300),(440,310),(400,330),(385,365),(330,368),(290,340),(200,350)]),6)
let cloud2=blur(poly([(612,262),(660,255),(690,280),(850,250),(850,420),(715,415),(700,360),(640,340),(618,330)]),6)
// 윤곽을 부풀린 바탕 입체
let w=W/4+1,h=H/4;var phi=F(repeating:0,count:w*h)
let inside=(0..<w*h).map{let i=min(($0%w)*4,W-1),j=($0/w)*4;return mask[j*W+i]>0.5}
for it in 0..<5000{for j in 1..<h-1{for i in 1..<w-1 where (i+j+it)%2==0 && inside[j*w+i]{let q=(phi[j*w+i-1]+phi[j*w+i+1]+phi[j*w-w+i]+phi[j*w+w+i]+1)*0.25;phi[j*w+i]+=1.85*(q-phi[j*w+i])}}}
var z=F(repeating:0,count:W*H)
for j in 0..<H{for i in 0..<W{let x=Float(i)/4,y=Float(j)/4;let x0=min(Int(x),w-2),y0=min(Int(y),h-2);let u=x-Float(x0),v=y-Float(y0)
 let p=(phi[y0*w+x0]*(1-u)+phi[y0*w+x0+1]*u)*(1-v)+(phi[y0*w+w+x0]*(1-u)+phi[y0*w+w+x0+1]*u)*v
 z[j*W+i]=4*1.35*max(p,0).squareRoot()}}
z=blur(z,5)
func g(_ x:Float,_ y:Float,_ cx:Float,_ cy:Float,_ rx:Float,_ ry:Float,_ deg:Float=0)->Float{let t=deg * .pi/180;let c=cos(t),s=sin(t);let u=((x-cx)*c+(y-cy)*s)/rx,v=(-(x-cx)*s+(y-cy)*c)/ry;return exp(-(u*u+v*v))}
func dome(_ x:Float,_ y:Float,_ cx:Float,_ cy:Float,_ rx:Float,_ ry:Float,_ hgt:Float,_ deg:Float=0)->Float{let t=deg * .pi/180;let c=cos(t),s=sin(t);let u=((x-cx)*c+(y-cy)*s)/rx,v=(-(x-cx)*s+(y-cy)*c)/ry;let q=1-u*u-v*v;return q>0 ? hgt*q.squareRoot() : hgt*q*0.9}
let jaw:[(Float,Float)]=[(150,560),(215,575),(280,604),(400,612),(540,612),(640,628),(720,600)]
struct Eye{var x:Float,y:Float,r:Float,tilt:Float}
let eyes=[Eye(x:405,y:262,r:58,tilt:0.10),Eye(x:660,y:262,r:34,tilt:-0.12)]
var dark=F(repeating:1,count:W*H)
for j in 0..<H{for i in 0..<W{let k=j*W+i;if mask[k]<0.01{continue}
 let x=Float(i),y=Float(j);var b=z[k]
 let jy=lerp(x,jaw)
 b-=95*ss(jy-22,jy+48,y)                                             // 턱 밑에서 목으로 꺾인다
 b+=30*g(x,y,555,520,85,55)+12*g(x,y,250,520,90,80,-20)               // 턱끝, 턱뼈
 b+=34*g(x,y,330,335,105,50,18)+22*g(x,y,672,345,45,45)               // 광대
 b-=20*g(x,y,350,455,90,60)                                           // 뺨
 b+=26*g(x,y,395,188,110,24,-4)+20*g(x,y,650,196,60,20,8)             // 눈썹뼈
 b+=16*g(x,y,530,185,40,40)
 b-=10*g(x,y,430,150,160,18)
 b-=34*g(x,y,425,250,80,32,2)+26*g(x,y,655,250,44,28)                 // 눈구멍
 b+=30*g(x,y,545,390,110,70)                                          // 입 둘레
 b-=16*g(x,y,440,408,20,24)+9*g(x,y,462,345,18,70,38)                 // 입꼬리, 팔자
 b-=14*g(x,y,550,456,62,13)                                           // 아랫입술 밑
 for e in eyes{
  let t=(x-e.x)/e.r;let yy=y-(x-e.x)*e.tilt
  if abs(t)<2.2{
   let edge=ss(2.2,1.0,abs(t))
   let m=max(0,1-t*t)
   let up=e.y-0.50*e.r*m,lo=e.y+0.13*e.r*m
   let open=yy>up && yy<lo && abs(t)<1
   let ball=0.34*e.r*max(0,1-t*t*0.8).squareRoot()
   if open{
    b+=ball-6
    let ix=(x-(e.x-0.06*e.r))/(0.30*e.r),iy=(yy-(e.y-0.27*e.r))/(0.30*e.r);let q=(ix*ix+iy*iy).squareRoot()
    dark[k]*=1-0.85*(1-ss(0.82,1.05,q))
    if q<1.05 {let hx=ix-0.35,hy=iy+0.3;if hx*hx+hy*hy<0.09{dark[k]=1.3}}
    dark[k]*=0.45+0.55*ss(0,0.16*e.r,yy-up)
   }else{
    b+=max(ball,0.10*e.r)*edge*exp(-pow((yy-(yy<up ? up:lo))/(0.42*e.r),2))+5*exp(-pow((yy-(up-5))/5,2))*ss(1.15,0.9,abs(t))+4*exp(-pow((yy-(lo+4))/4,2))*ss(1.1,0.9,abs(t))
    dark[k]*=1-0.55*exp(-pow((yy-(up-0.30*e.r))/(0.055*e.r+1),2))*ss(1.2,0.7,abs(t))   // 쌍꺼풀
   }
  }}
 // 코: 아래에서 올려다본 모양
 let base=b
 var n=base+dome(x,y,566,264,54,50,74)
 n=smax(n,base+dome(x,y,520,291,33,33,44,-25),46)
 n=smax(n,base+dome(x,y,607,300,17,40,46,-6),40)
 n=smax(n,base+dome(x,y,545,222,44,44,50,-15),50)
 b=smax(base,n,16)
 let n1=dome(x,y,541,288,22,12,1,-28),n2=dome(x,y,592,297,9.5,18,1,8)
 for q in [n1,n2]{dark[k]*=1-0.92*ss(-0.25,0.45,q)}
 // 입
 let my=lerp(x,[(448,404),(510,391),(556,379),(592,391),(636,408)])
 let ut=lerp(x,[(448,0),(500,30),(545,44),(575,38),(605,40),(632,0)]),lt=lerp(x,[(455,0),(505,24),(560,34),(610,28),(634,0)])
 if ut>1 && y<my+1 && y>my-ut-4{let v=(my-y)/ut;b+=20*max(0,sin(.pi*min(max(v*0.82+0.18,0),1))).squareRoot()*min(1,ut/22)}
 if lt>1 && y>=my && y<my+lt+4{let v=(y-my)/lt;b+=24*max(0,sin(.pi*min(max(v*0.85+0.15,0),1))).squareRoot()*min(1,lt/18)}
 if x>446 && x<638{dark[k]*=1-0.80*exp(-pow((y-my-1)/3.4,2))*ss(444,470,x)*ss(640,620,x)}
 // 귀
 let ex=(x-150)/50,ey=(y-476)/76;let er=(ex*ex+ey*ey).squareRoot(),an=atan2(ey,ex)
 let open=1-0.75*exp(-pow((an-0.15)/0.75,2))                          // 볼 쪽은 귓바퀴가 끊긴다
 b+=22*open*exp(-pow((er-0.86)/0.15,2))-16*g(x,y,162,480,26,44)
 b+=13*exp(-pow((er-0.50)/0.13,2))*ss(0.4,-0.6,ex)+12*g(x,y,196,486,11,20)+16*g(x,y,158,548,24,17)
 dark[k]*=1-0.60*g(x,y,172,494,15,24)
 dark[k]*=1-0.30*exp(-pow((er-0.68)/0.07,2))*open
 // 목 근육과 울대
 let f=ss(600,700,y)
 let s1=lerp(y,[(560,215),(800,290),(1090,440)]),s2=lerp(y,[(640,625),(850,590),(1090,520)])
 b+=f*(26*exp(-pow((x-s1)/34,2))+22*exp(-pow((x-s2)/26,2))+20*g(x,y,455,760,38,50))
 z[k]=b}}
z=blur(z,1)
let soft=blur(z,14)
// 조명: 뒤집은 뒤 왼쪽 위에서 비친다
var L=SIMD3<Float>(0.62,-0.50,0.56);L/=(L*L).sum().squareRoot()
var px=[UInt8](repeating:0,count:W*H*4)
px.withUnsafeMutableBufferPointer{b in let o=b
DispatchQueue.concurrentPerform(iterations:H-2){jj in let j=jj+1
 for i in 1..<W-1{let k=j*W+i;if mask[k]<0.01{continue}
  let x=Float(i),y=Float(j)
  var n=SIMD3<Float>(-(z[k+1]-z[k-1])/2,-(z[k+W]-z[k-W])/2,1);n/=(n*n).sum().squareRoot()
  var sh:Float=1;for s in 1...55{let t=Float(s)*2.4;let X=Int(x+L.x*t),Y=Int(y+L.y*t);if X<0||Y<0||X>=W||Y>=H{break};let q=(z[k]+L.z*t+2-z[Y*W+X])/t;sh=min(sh,0.5+q*4);if sh<=0{break}}
  sh=max(0,sh)
  let ao=min(1.15,max(0.35,1+(z[k]-soft[k])*0.030))
  var v=max(0,(n*L).sum())*(0.22+0.78*sh)*0.86+0.06+max(0,-n.x)*0.13
  v*=ao*dark[k]
  // 머리카락과 피부 결은 원본의 선에서 가져온다
  let hairY=lerp(x,[(110,400),(185,390),(215,300),(262,215),(330,165),(430,140),(560,132),(612,170),(655,235),(700,330)])
  let hair=ss(12,-22,y-hairY)
  let c=min(1,cloud[k]+cloud2[k])
  let tone=(fine[k]-wide[k])*(1-c)
  let strand=sin((x*0.9+y*0.55)*0.21+sin(y*0.045)*2.2)*0.16*c*hair
  v*=1+(tone*2.0+strand)*hair+tone*0.30*(1-hair)
  v*=1-0.26*hair
  // 눈썹
  for q in [(395,205,85,8,Float(-5)),(655,212,42,7,Float(9))] as [(Float,Float,Float,Float,Float)]{v*=1-0.5*g(x,y,q.0,q.1,q.2,q.3,q.4)}
  let e=UInt8(powf(min(max(0.10+v*0.93,0),1),1.2)*mask[k]*255);let d=(j*W+(W-1-i))*4
  o[d]=e;o[d+1]=e;o[d+2]=e;o[d+3]=e}}}
let img=CGImage(width:W,height:H,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:W*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGBitmapInfo(rawValue:CGImageAlphaInfo.premultipliedLast.rawValue),provider:CGDataProvider(data:Data(px) as CFData)!,decode:nil,shouldInterpolate:true,intent:.defaultIntent)!
func save(_ i:CGImage,_ p:String){try! NSBitmapImageRep(cgImage:i).representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:p))}
save(img,a[2])
if a.count>3{let g=ctx(W,H);g.setFillColor(CGColor(red:0.1,green:0.12,blue:0.2,alpha:1));g.fill(CGRect(x:0,y:0,width:W,height:H));g.draw(img,in:CGRect(x:0,y:0,width:W,height:H));save(g.makeImage()!,a[3])}

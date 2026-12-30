// 다비드 사진에서 검은 배경을 지우고 명암을 또렷하게 한 뒤, 좌우를 뒤집어 저장한다.
// 쓰는 법: swiftc -O david-photo.swift -o /tmp/dp && /tmp/dp 사진.png Asset/david-photo.png
import AppKit
let a=CommandLine.arguments
let src=NSBitmapImageRep(data:try! Data(contentsOf:URL(fileURLWithPath:a[1])))!.cgImage!
let W=src.width,H=src.height
func ctx(_ w:Int,_ h:Int)->CGContext{CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!}
let g=ctx(W,H);g.draw(src,in:CGRect(x:0,y:0,width:W,height:H));let d=g.data!.assumingMemoryBound(to:UInt8.self)
let lum=(0..<W*H).map{(Float(d[$0*4])*0.3+Float(d[$0*4+1])*0.59+Float(d[$0*4+2])*0.11)/255}
func blur(_ s:[Float],_ r:Int)->[Float]{var x=s,y=s
 for _ in 0..<3{
  for j in 0..<H{var t:Float=0;for i in -r...r{t+=x[j*W+min(max(i,0),W-1)]};for i in 0..<W{y[j*W+i]=t/Float(2*r+1);t+=x[j*W+min(i+r+1,W-1)]-x[j*W+max(i-r,0)]}}
  for i in 0..<W{var t:Float=0;for j in -r...r{t+=y[min(max(j,0),H-1)*W+i]};for j in 0..<H{x[j*W+i]=t/Float(2*r+1);t+=y[min(j+r+1,H-1)*W+i]-y[max(j-r,0)*W+i]}}}
 return x}
func ss(_ a:Float,_ b:Float,_ x:Float)->Float{let t=min(max((x-a)/(b-a),0),1);return t*t*(3-2*t)}
// 가장자리에서 이어진 어두운 곳만 배경으로 본다(조각 안쪽의 그늘은 남는다)
var bg=[Bool](repeating:false,count:W*H),st=[Int]()
for i in 0..<W{st.append(i);st.append((H-1)*W+i)};for j in 0..<H{st.append(j*W);st.append(j*W+W-1)}
while let k=st.popLast(){if bg[k]||lum[k]>0.36{continue};bg[k]=true;let i=k%W,j=k/W
 if i>0{st.append(k-1)};if i<W-1{st.append(k+1)};if j>0{st.append(k-W)};if j<H-1{st.append(k+W)}}
let mask=blur(bg.map{$0 ? 0:1},1).map{ss(0.45,0.9,$0)}
// 배경이 섞이지 않게 조각 안쪽만으로 평균을 낸다
let mw=blur(mask,22),lw=blur(zip(lum,mask).map{$0*$1},22),mf=blur(mask,5),lf=blur(zip(lum,mask).map{$0*$1},5)
var x0=W,x1=0,y0=H,y1=0
var v=[Float](repeating:0,count:W*H)
for k in 0..<W*H where mask[k]>0.02{let i=k%W,j=k/W;x0=min(x0,i);x1=max(x1,i);y0=min(y0,j);y1=max(y1,j)
 let wide=lw[k]/max(mw[k],0.01),near=lf[k]/max(mf[k],0.01)
 // 그늘도 0.27만큼은 남겨 얼굴이 끊기지 않게 한다
 let t=ss(0.30,0.90,lum[k])*0.80+(lum[k]-wide)*1.9+(lum[k]-near)*1.6
 v[k]=0.27+0.73*powf(min(max(t,0),1),0.9)}
let w=x1-x0+1,h=y1-y0+1;var px=[UInt8](repeating:0,count:w*h*4)
for j in 0..<h{for i in 0..<w{let k=(j+y0)*W+x1-i;let e=UInt8(v[k]*mask[k]*255);for c in 0..<4{px[(j*w+i)*4+c]=e}}}
let img=CGImage(width:w,height:h,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:w*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGBitmapInfo(rawValue:CGImageAlphaInfo.premultipliedLast.rawValue),provider:CGDataProvider(data:Data(px) as CFData)!,decode:nil,shouldInterpolate:true,intent:.defaultIntent)!
func save(_ i:CGImage,_ p:String){try! NSBitmapImageRep(cgImage:i).representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:p))}
save(img,a[2]);print(w,h)
if a.count>3{let g=ctx(w,h);g.setFillColor(CGColor(red:0.1,green:0.12,blue:0.2,alpha:1));g.fill(CGRect(x:0,y:0,width:w,height:h));g.draw(img,in:CGRect(x:0,y:0,width:w,height:h));save(g.makeImage()!,a[3])}

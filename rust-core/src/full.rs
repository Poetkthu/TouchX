//! Full-resolution CPU controls ported from the v0.6 JS reference.
use super::{Settings,Sample,Error,DIR,lengths,range,overlap,render_internal,render_parallel};
use std::sync::atomic::AtomicBool;
use std::{slice,panic::{catch_unwind,AssertUnwindSafe}};
#[repr(C)]
#[derive(Clone,Copy,Debug)]
pub struct FullSettings{
 pub texture:Settings,
 pub even:u32,pub red:u32,pub yellow:u32,
 pub hue:i32,pub saturation:i32,pub contrast:i32,pub shadows:i32,pub highlights:i32,pub light:i32,
 pub spot:u32,pub local_shadow:u32,pub spot_scale:u32,pub warm_mask:u32,
}
impl Default for FullSettings{
 fn default()->Self{Self{texture:Settings::default(),even:12,red:8,yellow:0,hue:0,saturation:0,contrast:0,shadows:0,highlights:0,light:0,spot:0,local_shadow:0,spot_scale:5,warm_mask:0}}
}
impl FullSettings{
 pub(super) fn valid(&self)->bool{
  self.texture.valid()&&[self.even,self.red,self.yellow,self.spot,self.local_shadow].iter().all(|v|*v<=100)
  &&[self.saturation,self.contrast,self.shadows,self.highlights].iter().all(|v|(-100..=100).contains(v))
  &&(-30..=30).contains(&self.hue)&&(-30..=30).contains(&self.light)&&(2..=16).contains(&self.spot_scale)&&self.warm_mask<=1
 }
 pub(super) fn color_active(&self)->bool{self.even!=0||self.red!=0||self.yellow!=0||self.hue!=0||self.saturation!=0||self.contrast!=0||self.shadows!=0||self.highlights!=0||self.light!=0}
 pub(super) fn active(&self)->bool{self.color_active()||self.spot!=0||self.local_shadow!=0}
}
fn unit(v:f64)->f64{v.clamp(0.0,1.0)}
fn luma(v:[f64;3])->f64{0.2126*v[0]+0.7152*v[1]+0.0722*v[2]}
pub(super) fn confidence(v:[f64;3])->f64{
 let [r,g,b]=v;let y=luma(v);
 unit((r-b+3.0)/22.0)*unit((r-g+6.0)/18.0)*unit((r.max(g).max(b)-r.min(g).min(b)-2.0)/13.0)*unit((y-12.0)/30.0)*unit((253.0-y)/24.0)
}
pub(super) fn color(v:[f64;3],coarse:[f64;3],mut t:[f64;3],s:&FullSettings)->[f64;3]{
 let [r,g,b]=v;let [cr,cg,cb]=coarse;let(y,cy)=(luma(v),luma(coarse));let even=s.even as f64/100.0*0.65;
 let dr=-((r-g)-(cr-cg)).max(0.0)*s.red as f64/100.0*0.6;
 let dy=-((r+g)*0.5-b-((cr+cg)*0.5-cb)).max(0.0)*s.yellow as f64/100.0*0.6;
 let dg=-0.2126*dr-0.0722*(0.5*dr-dy);
 t[0]+=even*((cr-cy)-(r-y))+dg+dr;t[1]+=even*((cg-cy)-(g-y))+dg;t[2]+=even*((cb-cy)-(b-y))+dg+0.5*dr-dy;
 let base=luma(t);let u=t[0]-t[1];let v=(t[0]+t[1])*0.5-t[2];
 let angle=s.hue as f64*std::f64::consts::PI/180.0;let sat=1.0+s.saturation as f64/100.0;
 let a=(u*angle.cos()-v*angle.sin())*sat;let z=(u*angle.sin()+v*angle.cos())*sat;
 let gc=-0.2126*a-0.0722*(0.5*a-z);let chroma=[gc+a,gc,gc+0.5*a-z];
 let x=unit(base/255.0);let gate=unit(base/48.0)*unit((255.0-base)/55.0);
 let y=(base+gate*(s.light as f64/30.0*12.0+s.shadows as f64/100.0*24.0*(1.0-x).powi(2)+s.highlights as f64/100.0*24.0*x*x+s.contrast as f64/100.0*(base-127.5)*0.5)).clamp(0.0,255.0);
 let mut f=1.0_f64;
 for q in chroma{if q>0.0{f=f.min((255.0-y)/q)}else if q<0.0{f=f.min(y/-q)}}
 chroma.map(|q|(y+q*unit(f)).clamp(0.0,255.0))
}
fn reference<T:Sample>(input:&[T],mask:&[u8],w:usize,h:usize,c:usize,x:usize,y:usize,radius:isize)->Option<f64>{
 let mut lo=[f64::INFINITY;3];let mut hi=[f64::NEG_INFINITY;3];let mut sum=0.0;let mut count=0;
 for(dx,dy)in DIR{
  let sx=x as isize+dx*radius;let sy=y as isize+dy*radius;
  if sx<0||sy<0||sx>=w as isize||sy>=h as isize{continue;}
  let p=sy as usize*w+sx as usize;let i=p*c;
  if mask[p]<128||(c==4&&!input[i+3].opaque()){continue;}
  let v=[input[i].code(),input[i+1].code(),input[i+2].code()];let a=[luma(v),v[0]-v[1],v[2]-v[1]];
  for k in 0..3{lo[k]=lo[k].min(a[k]);hi[k]=hi[k].max(a[k]);}sum+=a[0];count+=1;
 }
 if count<6||hi[0]-lo[0]>24.0||hi[1]-lo[1]>20.0||hi[2]-lo[2]>20.0{None}else{Some(sum/count as f64)}
}
pub(super) fn local<T:Sample>(input:&[T],mask:&[u8],w:usize,h:usize,c:usize,x:usize,y:usize,v:[f64;3],s:&FullSettings)->f64{
 let y0=luma(v);let rad=s.spot_scale as isize;let mut change=0.0;
 if s.spot!=0{if let Some(q)=reference(input,mask,w,h,c,x,y,rad){let d=q-y0;let mag=d.abs();change+=d.clamp(-18.0,18.0)*unit((mag-5.0)/8.0)*unit((80.0-mag)/30.0)*s.spot as f64/100.0;}}
 if s.local_shadow!=0{if let Some(q)=reference(input,mask,w,h,c,x,y,rad*3){let d=q-y0;change+=d.clamp(0.0,22.0)*unit((d-4.0)/10.0)*unit((80.0-d)/30.0)*s.local_shadow as f64/100.0;}}
 change.clamp(-18.0,22.0)
}
pub fn render_full_u8(i:&[u8],o:&mut[u8],m:&[u8],w:usize,h:usize,c:usize,s:FullSettings,cancel:impl FnMut()->bool)->Result<(),Error>{render_internal(i,o,m,w,h,c,s.texture,Some(&s),cancel)}
pub fn render_full_u16(i:&[u16],o:&mut[u16],m:&[u8],w:usize,h:usize,c:usize,s:FullSettings,cancel:impl FnMut()->bool)->Result<(),Error>{render_internal(i,o,m,w,h,c,s.texture,Some(&s),cancel)}
/// workers: 0 auto, 1 serial, 2..32 upper bound; cancel may leave partial output.
pub fn render_full_parallel_u8(i:&[u8],o:&mut[u8],m:&[u8],w:usize,h:usize,c:usize,s:FullSettings,workers:u32,cancel:&AtomicBool)->Result<(),Error>{
 render_parallel(i,o,m,w,h,c,s,workers,cancel)
}
pub fn render_full_parallel_u16(i:&[u16],o:&mut[u16],m:&[u8],w:usize,h:usize,c:usize,s:FullSettings,workers:u32,cancel:&AtomicBool)->Result<(),Error>{
 render_parallel(i,o,m,w,h,c,s,workers,cancel)
}
#[no_mangle]
pub extern "C" fn touchx_full_settings_size()->u32{std::mem::size_of::<FullSettings>() as u32}
unsafe fn ffi<T:Sample+Send+Sync>(input:*const T,il:usize,output:*mut T,ol:usize,mask:*const u8,ml:usize,w:u32,h:u32,c:u32,settings:*const FullSettings,sz:u32,workers:Option<u32>)->i32{
 let result=catch_unwind(AssertUnwindSafe(||{
  let(n,len)=lengths(w as usize,h as usize,c as usize)?;
  if il!=len||ol!=len||ml!=n||sz!=touchx_full_settings_size(){return Err(Error::Invalid);}
  let a=range(input,il).ok_or(Error::Invalid)?;let b=range(output.cast_const(),ol).ok_or(Error::Invalid)?;
  let m=range(mask,ml).ok_or(Error::Invalid)?;let s=range(settings,1).ok_or(Error::Invalid)?;
  if overlap(a,b)||overlap(m,b)||overlap(s,b){return Err(Error::Invalid);}
  // Caller guarantees live, initialized, aligned allocations and exclusive output.
  let cfg=unsafe{settings.read()};if !cfg.valid(){return Err(Error::Invalid);}
  let(i,o,m)=unsafe{(slice::from_raw_parts(input,il),slice::from_raw_parts_mut(output,ol),slice::from_raw_parts(mask,ml))};
  match workers{Some(n)=>render_parallel(i,o,m,w as usize,h as usize,c as usize,cfg,n,&AtomicBool::new(false)),None=>render_internal(i,o,m,w as usize,h as usize,c as usize,cfg.texture,Some(&cfg),||false)}
 }));
 match result{Ok(Ok(()))=>0,Ok(Err(e))=>e as i32,Err(_)=>Error::Panic as i32}
}
/// # Safety
/// Live, aligned, initialized buffers of declared element lengths; output exclusively writable and disjoint.
/// Settings size in bytes; no concurrent mutation. Discard output on error.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_full_u8(i:*const u8,il:usize,o:*mut u8,ol:usize,m:*const u8,ml:usize,w:u32,h:u32,c:u32,s:*const FullSettings,sz:u32)->i32{unsafe{ffi(i,il,o,ol,m,ml,w,h,c,s,sz,None)}}
/// # Safety
/// Same as touchx_render_full_u8, with native-endian full-range u16 elements.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_full_u16(i:*const u16,il:usize,o:*mut u16,ol:usize,m:*const u8,ml:usize,w:u32,h:u32,c:u32,s:*const FullSettings,sz:u32)->i32{unsafe{ffi(i,il,o,ol,m,ml,w,h,c,s,sz,None)}}
/// # Safety
/// Same buffer contract as serial full ABI. Synchronous; workers 0..32.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_full_parallel_u8(i:*const u8,il:usize,o:*mut u8,ol:usize,m:*const u8,ml:usize,w:u32,h:u32,c:u32,s:*const FullSettings,sz:u32,workers:u32)->i32{unsafe{ffi(i,il,o,ol,m,ml,w,h,c,s,sz,Some(workers))}}
/// # Safety
/// Same as touchx_render_full_parallel_u8, with native-endian u16 elements.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_full_parallel_u16(i:*const u16,il:usize,o:*mut u16,ol:usize,m:*const u8,ml:usize,w:u32,h:u32,c:u32,s:*const FullSettings,sz:u32,workers:u32)->i32{unsafe{ffi(i,il,o,ol,m,ml,w,h,c,s,sz,Some(workers))}}
#[cfg(test)]
mod tests{
 use super::*;
 fn neutral()->FullSettings{FullSettings{texture:Settings{smoothing:0,..Settings::default()},even:0,red:0,..FullSettings::default()}}
 #[test] fn neutral_and_mask(){let i=[170u8,120,90,180,130,100,170,120,90];let mut o=[0;9];render_full_u8(&i,&mut o,&[255;3],3,1,3,neutral(),||false).unwrap();assert_eq!(i,o);render_full_u8(&i,&mut o,&[0,128,255],3,1,3,FullSettings{light:20,..neutral()},||false).unwrap();assert_eq!(&o[..3],&i[..3]);assert!(o[3]>i[3]&&o[6]>i[6]);}
 #[test] fn color_luma(){let v=[170.,120.,90.];let q=[155.,128.,108.];let o=color(v,q,v,&FullSettings{red:100,yellow:100,..neutral()});assert!((luma(v)-luma(o)).abs()<1e-8);}
 #[test] fn spot_u16(){let(w,h)=(33,33);let mut i=vec![0u16;w*h*3];let mut o=i.clone();let m=vec![255;w*h];for p in i.chunks_exact_mut(3){p.copy_from_slice(&[43690,33410,28270]);}let j=(16*w+16)*3;for k in 0..3{i[j+k]-=7710;}render_full_u16(&i,&mut o,&m,w,h,3,FullSettings{spot:37,..neutral()},||false).unwrap();assert!(o[j]>i[j]&&o[j]<43690&&o[j]%257!=0);}
 #[test] fn invalid_cancel(){let i=[1u8,2,3];let mut o=[7;3];assert_eq!(render_full_u8(&i,&mut o,&[255],1,1,3,FullSettings{spot_scale:0,..neutral()},||false),Err(Error::Invalid));assert_eq!(o,[7;3]);assert_eq!(render_full_u8(&i,&mut o,&[255],1,1,3,neutral(),||true),Err(Error::Cancelled));assert_eq!(touchx_full_settings_size(),76);}
}

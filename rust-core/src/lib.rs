//! TouchX native texture foundation. No Photoshop, GPU or AI dependencies.
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::slice;
mod full;
pub use full::{FullSettings,render_full_u8,render_full_u16,render_full_parallel_u8,render_full_parallel_u16};
use std::sync::atomic::{AtomicBool,Ordering};

pub const MAX_PIXELS: usize = 24_000_000;
pub const ABI_VERSION: u32 = 2;

#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct Settings {
    pub smoothing: u32,
    pub fine_retention: u32,
    pub medium_retention: u32,
    pub coarse_retention: u32,
    pub radius: u32,
    pub amount: u32,
}
impl Default for Settings {
    fn default() -> Self {
        Self { smoothing: 30, fine_retention: 90, medium_retention: 45,
            coarse_retention: 25, radius: 3, amount: 100 }
    }
}
#[repr(i32)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Error { Invalid = 1, Cancelled = 2, Panic = 3 }
fn lengths(w: usize, h: usize, c: usize) -> Result<(usize,usize), Error> {
    if w == 0 || h == 0 || !(c == 3 || c == 4) { return Err(Error::Invalid); }
    let n = w.checked_mul(h).filter(|n| *n <= MAX_PIXELS).ok_or(Error::Invalid)?;
    Ok((n,n.checked_mul(c).ok_or(Error::Invalid)?))
}
impl Settings {
    fn valid(self) -> bool {
        self.smoothing <= 100 && self.fine_retention <= 100 &&
        self.medium_retention <= 100 && self.coarse_retention <= 100 &&
        (1..=12).contains(&self.radius) && self.amount <= 100
    }
}
trait Sample: Copy {
    fn opaque(self) -> bool;
    fn code(self) -> f64;
    fn from_code(x:f64) -> Self;
}
impl Sample for u8 {
    fn opaque(self)->bool { self==255 }
    fn code(self)->f64 { self as f64 }
    fn from_code(x:f64)->Self { x.clamp(0.0,255.0).round() as u8 }
}
impl Sample for u16 {
    fn opaque(self)->bool { self==65535 }
    fn code(self)->f64 { self as f64 * (255.0/65535.0) }
    fn from_code(x:f64)->Self { (x.clamp(0.0,255.0)/(255.0/65535.0)).round() as u16 }
}
const DIR: [(isize,isize);8] = [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,-1),(-1,1),(1,1)];

fn render<T: Sample>(input:&[T], output:&mut[T], mask:&[u8], w:usize,h:usize,c:usize,
    s:Settings, cancelled:impl FnMut()->bool) -> Result<(),Error> {
    render_internal(input,output,mask,w,h,c,s,None,cancelled)
}
fn render_internal<T: Sample>(input:&[T], output:&mut[T], mask:&[u8], w:usize,h:usize,c:usize,
    s:Settings, extra:Option<&FullSettings>, mut cancelled:impl FnMut()->bool) -> Result<(),Error> {
    let (n,len)=lengths(w,h,c)?;
    if input.len()!=len || output.len()!=len || mask.len()!=n || !s.valid() || extra.map_or(false, |e| !e.valid()) {
        return Err(Error::Invalid);
    }
    if cancelled() { return Err(Error::Cancelled); }
    output.copy_from_slice(input);
    if s.amount==0 || (!extra.map_or(false, |e| e.active()) && (s.smoothing==0 ||
        (s.fine_retention==100 && s.medium_retention==100 && s.coarse_retention==100))) {
        return Ok(());
    }
    render_rows(input,output,mask,w,h,c,s,extra,0,h,cancelled)
}

// Each output slice owns whole rows; all references read the original full image.
fn render_rows<T: Sample>(input:&[T],output:&mut[T],mask:&[u8],w:usize,h:usize,c:usize,
    s:Settings,extra:Option<&FullSettings>,y0:usize,y1:usize,mut cancelled:impl FnMut()->bool)->Result<(),Error>{
    let radius=s.radius as isize;
    let radii=[((s.radius as f64/3.0).round() as isize).max(1),radius,radius*3];
    let thresholds=[24.0,32.0,42.0];
    let band=[1.0-s.fine_retention as f64/100.0,1.0-s.medium_retention as f64/100.0,1.0-s.coarse_retention as f64/100.0];
    let strength=s.smoothing as f64/100.0;
    for y in y0..y1 {
        if cancelled() { return Err(Error::Cancelled); }
        for x in 0..w {
            let p=y*w+x; let i=p*c; let oi=((y-y0)*w+x)*c;
            if mask[p]==0 || (c==4 && !input[i+3].opaque()) { continue; }
            let v=[input[i].code(),input[i+1].code(),input[i+2].code()];
            let mut blur=[[0.0;3];3];
            for ring in 0..3 {
                let mut total=2.0;
                let mut acc=[v[0]*2.0,v[1]*2.0,v[2]*2.0];
                for (dx,dy) in DIR {
                    let xx=(x as isize+dx*radii[ring]).clamp(0,w as isize-1) as usize;
                    let yy=(y as isize+dy*radii[ring]).clamp(0,h as isize-1) as usize;
                    let q=yy*w+xx; let j=q*c;
                    if mask[q]==0 || (c==4 && !input[j+3].opaque()) { continue; }
                    let nv=[input[j].code(),input[j+1].code(),input[j+2].code()];
                    let diff=(v[0]-nv[0]).abs().max((v[1]-nv[1]).abs()).max((v[2]-nv[2]).abs());
                    let u=(1.0-diff/thresholds[ring]).clamp(0.0,1.0);
                    let wt=u*u*mask[q] as f64/255.0;
                    for k in 0..3 { acc[k]+=wt*nv[k]; }
                    total+=wt;
                }
                for k in 0..3 { blur[ring][k]=acc[k]/total; }
            }
            let mut mix=mask[p] as f64/255.0*s.amount as f64/100.0;
            if let Some(e)=extra { if e.warm_mask==1 {mix*=full::confidence(v);} }
            if mix==0.0 {continue;}
            let mut delta=[0.0;3];
            for k in 0..3 {
                delta[k]=strength*(band[0]*(blur[0][k]-v[k])+band[1]*(blur[1][k]-blur[0][k])+band[2]*(blur[2][k]-blur[1][k]));
            }
            if let Some(e)=extra {
                if e.active() {
                    let mut t=[v[0]+delta[0],v[1]+delta[1],v[2]+delta[2]];
                    if e.color_active(){t=full::color(v,blur[2],t,e);}
                    if e.spot!=0||e.local_shadow!=0{
                        let d=full::local(input,mask,w,h,c,x,y,v,e);
                        let lo=t[0].min(t[1]).min(t[2]);let hi=t[0].max(t[1]).max(t[2]);
                        let lift=d.clamp(-lo.max(0.0),(255.0-hi).max(0.0));
                        for k in 0..3{t[k]+=lift;}
                    }
                    for k in 0..3{delta[k]=t[k]-v[k];}
                }
            }
            for k in 0..3{output[oi+k]=T::from_code(v[k]+mix*delta[k]);}
        }
    }
    if cancelled() { return Err(Error::Cancelled); }
    Ok(())
}
fn worker_count(requested:u32,h:usize,n:usize)->usize{
    let available=std::thread::available_parallelism().map(|v|v.get()).unwrap_or(1);
    let wanted=if requested==0 {available} else {requested as usize};
    // Bound thread creation and avoid startup overhead for small preview images.
    if n<262_144 {1} else {wanted.clamp(1,32).min(available).min(h)}
}

fn render_parallel<T:Sample+Send+Sync>(input:&[T],output:&mut[T],mask:&[u8],w:usize,h:usize,c:usize,
    s:FullSettings,workers:u32,cancel:&AtomicBool)->Result<(),Error>{
    let(n,len)=lengths(w,h,c)?;
    if input.len()!=len||output.len()!=len||mask.len()!=n||!s.valid()||workers>32{return Err(Error::Invalid);}
    if cancel.load(Ordering::Relaxed){return Err(Error::Cancelled);}
    let count=worker_count(workers,h,n);
    if count==1{return render_internal(input,output,mask,w,h,c,s.texture,Some(&s),||cancel.load(Ordering::Relaxed));}
    output.copy_from_slice(input);
    let t=s.texture;
    if t.amount==0||(!s.active()&&(t.smoothing==0||(t.fine_retention==100&&t.medium_retention==100&&t.coarse_retention==100))){return Ok(());}
    // No shared mutable output, no per-worker image copies, no halo truncation.
    let rows_per=(h+count-1)/count;
    let stride=w*c;
    std::thread::scope(|scope|{
        let mut handles=Vec::with_capacity(count);
        for (index,chunk) in output.chunks_mut(rows_per*stride).enumerate(){
            let y0=index*rows_per;let y1=y0+chunk.len()/stride;
            let cfg=&s;
            handles.push(scope.spawn(move || render_rows(input,chunk,mask,w,h,c,t,Some(cfg),y0,y1,||cancel.load(Ordering::Relaxed))));
        }
        let mut result=Ok(());
        for handle in handles{
            match handle.join(){
                Ok(Ok(()))=>{},
                Ok(Err(e))=>{if result.is_ok(){result=Err(e);}},
                Err(_)=>{result=Err(Error::Panic);}
            }
        }
        result
    })
}

/// Packed RGB/RGBA, explicit 8-bit selection. Output may be partial on cancellation.
pub fn render_u8(input:&[u8],output:&mut[u8],mask:&[u8],w:usize,h:usize,c:usize,s:Settings,
    cancelled:impl FnMut()->bool)->Result<(),Error> {
    render(input,output,mask,w,h,c,s,cancelled)
}
/// Packed full-range RGB/RGBA u16 (0–65535), not Photoshop's legacy 0–32768 representation.
pub fn render_u16(input:&[u16],output:&mut[u16],mask:&[u8],w:usize,h:usize,c:usize,s:Settings,
    cancelled:impl FnMut()->bool)->Result<(),Error> {
    render(input,output,mask,w,h,c,s,cancelled)
}
#[no_mangle]
pub extern "C" fn touchx_abi_version()->u32 { ABI_VERSION }

fn range<T>(p:*const T,n:usize)->Option<(usize,usize)> {
    let start=p as usize;
    if p.is_null() || start % std::mem::align_of::<T>() != 0 { return None; }
    let bytes=n.checked_mul(std::mem::size_of::<T>())?;
    if bytes>isize::MAX as usize { return None; }
    Some((start,start.checked_add(bytes)?))
}
fn overlap(a:(usize,usize),b:(usize,usize))->bool { a.0<b.1 && b.0<a.1 }

unsafe fn ffi<T:Sample>(input:*const T, input_len:usize, output:*mut T, output_len:usize,
    mask:*const u8, mask_len:usize, w:u32,h:u32,c:u32,s:Settings)->i32 {
    let result=catch_unwind(AssertUnwindSafe(||{
        let (n,len)=lengths(w as usize,h as usize,c as usize)?;
        if input_len!=len || output_len!=len || mask_len!=n || !s.valid() { return Err(Error::Invalid); }
        let a=range(input,input_len).ok_or(Error::Invalid)?;
        let b=range(output.cast_const(),output_len).ok_or(Error::Invalid)?;
        let m=range(mask,mask_len).ok_or(Error::Invalid)?;
        if overlap(a,b)||overlap(m,b) { return Err(Error::Invalid); }
        // SAFETY: caller guarantees live, initialized, correctly sized buffers and
        // exclusive output for the duration of this synchronous call. Checks above
        // reject detectable null, alignment, overflow, length and overlap errors.
        let (i,o,mask)=unsafe { (slice::from_raw_parts(input,input_len),slice::from_raw_parts_mut(output,output_len),slice::from_raw_parts(mask,mask_len)) };
        render(i,o,mask,w as usize,h as usize,c as usize,s,||false)
    }));
    match result { Ok(Ok(()))=>0, Ok(Err(e))=>e as i32, Err(_)=>Error::Panic as i32 }
}
/// # Safety
/// All pointers must refer to live initialized buffers of the declared element lengths;
/// output must be exclusively writable and disjoint from input and mask. No concurrent mutation.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_u8(input:*const u8,input_len:usize,output:*mut u8,output_len:usize,
    mask:*const u8,mask_len:usize,w:u32,h:u32,c:u32,s:Settings)->i32 {
    unsafe { ffi(input,input_len,output,output_len,mask,mask_len,w,h,c,s) }
}
/// # Safety
/// Same as touchx_render_u8; u16 pointers must be properly aligned, lengths count elements.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_u16(input:*const u16,input_len:usize,output:*mut u16,output_len:usize,
    mask:*const u8,mask_len:usize,w:u32,h:u32,c:u32,s:Settings)->i32 {
    unsafe { ffi(input,input_len,output,output_len,mask,mask_len,w,h,c,s) }
}

/// Pointer-based settings ABI. Avoid passing aggregates by value across foreign runtimes.
/// The settings object is copied before the render, and must not alias writable output.
unsafe fn ffi_v2<T:Sample>(input:*const T,input_len:usize,output:*mut T,output_len:usize,
    mask:*const u8,mask_len:usize,w:u32,h:u32,c:u32,settings:*const Settings,settings_size:u32)->i32 {
    if settings_size as usize != std::mem::size_of::<Settings>() { return Error::Invalid as i32; }
    let a=match range(settings,1) { Some(v)=>v,None=>return Error::Invalid as i32 };
    let b=match range(output.cast_const(),output_len) { Some(v)=>v,None=>return Error::Invalid as i32 };
    if overlap(a,b) { return Error::Invalid as i32; }
    // SAFETY: caller supplies a live, initialized and aligned Settings object;
    // pointer/size/overlap checks reject detectable violations, not invalid allocation provenance.
    let s=unsafe { settings.read() };
    unsafe { ffi(input,input_len,output,output_len,mask,mask_len,w,h,c,s) }
}
#[no_mangle]
pub extern "C" fn touchx_settings_size()->u32 { std::mem::size_of::<Settings>() as u32 }
/// # Safety
/// See touchx_render_u8. settings must be readable, aligned and initialized,
/// settings_size must equal touchx_settings_size(), and settings must not alias output.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_u8_v2(input:*const u8,input_len:usize,output:*mut u8,output_len:usize,
    mask:*const u8,mask_len:usize,w:u32,h:u32,c:u32,settings:*const Settings,settings_size:u32)->i32 {
    unsafe { ffi_v2(input,input_len,output,output_len,mask,mask_len,w,h,c,settings,settings_size) }
}
/// # Safety
/// Same as touchx_render_u8_v2; 16-bit pointers and element lengths.
#[no_mangle]
pub unsafe extern "C" fn touchx_render_u16_v2(input:*const u16,input_len:usize,output:*mut u16,output_len:usize,
    mask:*const u8,mask_len:usize,w:u32,h:u32,c:u32,settings:*const Settings,settings_size:u32)->i32 {
    unsafe { ffi_v2(input,input_len,output,output_len,mask,mask_len,w,h,c,settings,settings_size) }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn strong()->Settings { Settings{smoothing:100,fine_retention:0,medium_retention:0,coarse_retention:0,radius:3,amount:100} }
    #[test] fn row_partition_exact(){
        let(w,h,c)=(31,19,4);
        let mut src=vec![0u16;w*h*c];let mut mask=vec![0u8;w*h];
        for p in 0..w*h{
            let q=((p*17)%23) as u16;
            src[p*c..p*c+4].copy_from_slice(&[(160+q)*257,(120+q)*257,(90+q)*257,if p%17==0{65534}else{65535}]);
            mask[p]=[0,64,128,255][p%4];
        }
        let s=FullSettings{spot:37,local_shadow:21,yellow:31,hue:-12,..FullSettings::default()};
        let mut expected=src.clone();render_full_u16(&src,&mut expected,&mask,w,h,c,s,||false).unwrap();
        let mut actual=src.clone();
        for (index,chunk) in actual.chunks_mut(4*w*c).enumerate(){
            let y0=index*4;let y1=y0+chunk.len()/(w*c);
            render_rows(&src,chunk,&mask,w,h,c,s.texture,Some(&s),y0,y1,||false).unwrap();
        }
        assert_eq!(actual,expected);
    }
    #[test] fn parallel_equivalence_and_validation(){
        let(w,h,c)=(520,510,3);let n=w*h;
        let src:Vec<u8>=(0..n*c).map(|i|100+(i%37) as u8).collect();
        let mask:Vec<u8>=(0..n).map(|i|[0,128,255][i%3]).collect();
        let mut a=vec![0;n*c];let mut b=a.clone();
        let s=FullSettings{spot:23,local_shadow:13,hue:10,..FullSettings::default()};
        let cancel=AtomicBool::new(false);
        render_full_u8(&src,&mut a,&mask,w,h,c,s,||false).unwrap();
        for workers in [0,1,2,4]{
            render_full_parallel_u8(&src,&mut b,&mask,w,h,c,s,workers,&cancel).unwrap();assert_eq!(a,b);
        }
        assert_eq!(render_full_parallel_u8(&src,&mut b,&mask,w,h,c,s,33,&cancel),Err(Error::Invalid));
        cancel.store(true,Ordering::Relaxed);let snapshot=b.clone();
        assert_eq!(render_full_parallel_u8(&src,&mut b,&mask,w,h,c,s,2,&cancel),Err(Error::Cancelled));assert_eq!(b,snapshot);
    }
    #[test] fn worker_policy(){
        assert_eq!(worker_count(32,100,10000),1);
        assert_eq!(worker_count(1,100,1000000),1);
        assert_eq!(worker_count(32,1,1000000),1);
        assert!((1..=32).contains(&worker_count(0,100,1000000)));
    }
    #[test] fn zero_identity(){
        let src=[170,120,90,180,130,100,170,120,90];
        let mut out=[0;9];
        render_u8(&src,&mut out,&[255;3],3,1,3,Settings{amount:0,..strong()},||false).unwrap();
        assert_eq!(src,out);
    }
    #[test] fn selected_only(){
        let src=[170,120,90,180,130,100,170,120,90];
        let mut out=[0;9];
        render_u8(&src,&mut out,&[255,255,0],3,1,3,strong(),||false).unwrap();
        assert_eq!(&src[6..],&out[6..]); assert!(out[3]<180);
    }
    #[test] fn all_retained(){
        let src=[170,120,90,180,130,100,170,120,90];let mut out=[0;9];
        render_u8(&src,&mut out,&[255;3],3,1,3,Settings{fine_retention:100,medium_retention:100,coarse_retention:100,..strong()},||false).unwrap();
        assert_eq!(src,out);
    }
    #[test] fn edge_identity(){
        let src=[0,0,0,255,255,255];let mut out=[0;6];
        render_u8(&src,&mut out,&[255;2],2,1,3,strong(),||false).unwrap();assert_eq!(src,out);
    }
    #[test] fn alpha_preserved(){
        let src=[170,120,90,255,180,130,100,0,170,120,90,255];let mut out=[0;12];
        render_u8(&src,&mut out,&[255;3],3,1,4,strong(),||false).unwrap();assert_eq!(src,out);
    }
    #[test] fn full_range_u16(){
        let src=[43697,30847,23137,46267,33417,25707,43697,30847,23137];let mut out=[0;9];
        render_u16(&src,&mut out,&[255;3],3,1,3,Settings{amount:37,..strong()},||false).unwrap();
        assert!(out[3]<src[3]);assert!(out[3]%257!=0);
        let mut a=[0;8];render_u16(&[30000,20000,10000,65535,31000,21000,11000,65534],&mut a,&[255;2],2,1,4,strong(),||false).unwrap();
        assert_eq!(a[3],65535);assert_eq!(a[7],65534);
    }
    #[test] fn invalid_and_cancel(){
        let mut out=[7;3];assert_eq!(render_u8(&[1,2,3],&mut out,&[],1,1,3,strong(),||false),Err(Error::Invalid));assert_eq!(out,[7;3]);
        assert_eq!(render_u8(&[1,2,3],&mut out,&[255],1,1,3,strong(),||true),Err(Error::Cancelled));assert_eq!(out,[7;3]);
        assert!(lengths(usize::MAX,2,3).is_err());
        assert_eq!(render_u8(&[1,2,3],&mut out,&[255],1,1,3,Settings{radius:0,..strong()},||false),Err(Error::Invalid));
    }
    #[test] fn v2_pointer_contract(){
        let src=[170u8,120,90,180,130,100,170,120,90];
        let mut out=[7u8;9]; let mask=[255u8;3]; let s=strong();
        let sz=touchx_settings_size();
        assert_eq!(sz,24);
        let run=|o:&mut [u8;9],p:*const Settings,n:u32| unsafe{
            touchx_render_u8_v2(src.as_ptr(),9,o.as_mut_ptr(),9,mask.as_ptr(),3,3,1,3,p,n)
        };
        assert_eq!(run(&mut out,std::ptr::null(),sz),1); assert_eq!(out,[7;9]);
        assert_eq!(run(&mut out,&s,sz-1),1); assert_eq!(out,[7;9]);
        assert_eq!(run(&mut out,&s,sz),0);
        let mut legacy=[0u8;9]; assert_eq!(unsafe{touchx_render_u8(src.as_ptr(),9,legacy.as_mut_ptr(),9,mask.as_ptr(),3,3,1,3,s)},0);
        assert_eq!(out,legacy);
    }
    #[test] fn ffi_rejects_overlap_and_null(){
        let mut data=[1u8,2,3];let p=data.as_mut_ptr();let mask=[255u8];
        assert_eq!(unsafe{touchx_render_u8(p,3,p,3,mask.as_ptr(),1,1,1,3,strong())},1);
        assert_eq!(unsafe{touchx_render_u8(std::ptr::null(),3,p,3,mask.as_ptr(),1,1,1,3,strong())},1);
        assert_eq!(data,[1,2,3]);
    }
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn touchx_alloc_words(words: usize) -> *mut u32 {
    Box::into_raw(vec![0u32; words].into_boxed_slice()) as *mut u32
}

#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub unsafe extern "C" fn touchx_free_words(ptr: *mut u32, words: usize) {
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, words)));
}

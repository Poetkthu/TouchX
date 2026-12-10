//! Deterministic synthetic benchmark. Buffer bytes are not process RSS.
use std::{sync::atomic::AtomicBool,time::Instant};
use touchx_core::{FullSettings,render_full_u16,render_full_parallel_u16};
fn main(){
 let mp=std::env::args().nth(1).map(|s|s.parse::<u32>().expect("MP integer")).unwrap_or(1);
 let(w,h)=match mp{1=>(1000,1000),12=>(4000,3000),24=>(6000,4000),_=>panic!("use 1, 12 or 24")};
 let n=w*h;let c=3;
 let src:Vec<u16>=(0..n*c).map(|i|((100+i%47)*257+(i%17)) as u16).collect();
 let mask=vec![255u8;n];let mut serial=vec![0u16;n*c];let mut parallel=serial.clone();
 let s=FullSettings{spot:25,local_shadow:15,yellow:15,..FullSettings::default()};
 let cancel=AtomicBool::new(false);
 let t=Instant::now();render_full_u16(&src,&mut serial,&mask,w,h,c,s,||false).unwrap();let a=t.elapsed().as_secs_f64();
 let t=Instant::now();render_full_parallel_u16(&src,&mut parallel,&mask,w,h,c,s,0,&cancel).unwrap();let b=t.elapsed().as_secs_f64();
 assert_eq!(serial,parallel);
 let cpu=std::thread::available_parallelism().map(|v|v.get()).unwrap_or(1);
 println!("{{\"megapixels\":{},\"available_threads\":{},\"serial_seconds\":{:.6},\"parallel_seconds\":{:.6},\"speedup\":{:.3},\"buffer_bytes\":{},\"exact_equal\":true}}",mp,cpu,a,b,a/b,(src.len()+serial.len()+parallel.len())*2+mask.len());
}

#pragma once
// SDK-independent adapter. No Adobe SDK or GPU driver dependency.
#include "touchx_core.h"
#include <algorithm>
#include <cstdint>
#include <limits>
#include <type_traits>
#include <vector>
namespace touchx {
enum class Backend { automatic, cpu, gpu_required };
enum class UsedBackend { none, cpu, gpu };
enum class Status { ok, invalid, unavailable, engine_error, allocation_error };
enum class FallbackReason { none, not_registered, unsupported_effects, device_unavailable, size_limit, gpu_failed, below_threshold };
struct Result { Status status; UsedBackend backend; int engine_status; bool gpu_fallback; FallbackReason reason=FallbackReason::none; int gpu_status=0; };
enum class Encoding { full_range, legacy_15_plus_one };
template<class T> struct View {
 T* data=nullptr; size_t elements=0, stride=0;
};
struct Engine {
 decltype(&touchx_render_full_parallel_u8) rgb8=nullptr;
 decltype(&touchx_render_full_parallel_u16) rgb16=nullptr;
};
// A registered provider must be a hardware backend, never WARP or a CPU simulator.
// Function returns zero on success; destination staging may be invalid on error.
template<class T> using GpuRender=int(*)(const T*,size_t,T*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings&) noexcept;
struct GpuEngine {
 bool (*available)() noexcept=nullptr;
 GpuRender<uint8_t> rgb8=nullptr;
 GpuRender<uint16_t> rgb16=nullptr;
 uint32_t max_pixels=0;
 uint32_t auto_min_pixels=262144;
};
inline bool valid_settings(const touchx_full_settings& s) noexcept {
 const auto& t=s.texture;
 return t.smoothing<=100&&t.fine_retention<=100&&t.medium_retention<=100&&t.coarse_retention<=100&&t.radius>=1&&t.radius<=12&&t.amount<=100
 &&s.even<=100&&s.red<=100&&s.yellow<=100&&s.hue>=-30&&s.hue<=30&&s.light>=-30&&s.light<=30
 &&s.saturation>=-100&&s.saturation<=100&&s.contrast>=-100&&s.contrast<=100&&s.shadows>=-100&&s.shadows<=100&&s.highlights>=-100&&s.highlights<=100
 &&s.spot<=100&&s.local_shadow<=100&&s.spot_scale>=2&&s.spot_scale<=16&&s.warm_mask<=1;
}
inline bool texture_only(const touchx_full_settings& s) noexcept {
 return !(s.even||s.red||s.yellow||s.hue||s.saturation||s.contrast||s.shadows||s.highlights||s.light||s.spot||s.local_shadow||s.warm_mask);
}
inline bool valid_view(size_t count,size_t stride,size_t row,size_t h) noexcept {
 if(!h||stride<row||count<row)return false;
 return (h-1)<=(count-row)/stride;
}
inline uint16_t expand_legacy(uint16_t v) noexcept {
 return static_cast<uint16_t>((uint32_t(v)*65535u+16384u)/32768u);
}
inline uint16_t compress_legacy(uint16_t v) noexcept {
 return static_cast<uint16_t>((uint32_t(v)*32768u+32767u)/65535u);
}
template<class T>
Result render(const Engine& engine,View<const T> input,View<T> output,View<const uint8_t> mask,
 uint32_t width,uint32_t height,uint32_t channels,Encoding encoding,const touchx_full_settings& settings,
 Backend requested=Backend::automatic,uint32_t workers=0,const GpuEngine* gpu=nullptr) noexcept {
 static_assert(std::is_same_v<T,uint8_t>||std::is_same_v<T,uint16_t>);
 const auto bad=Result{Status::invalid,UsedBackend::none,0,false};
 const auto unavailable=Result{Status::unavailable,UsedBackend::none,0,false};
 if(requested!=Backend::automatic&&requested!=Backend::cpu&&requested!=Backend::gpu_required)return bad;
 if(encoding!=Encoding::full_range&&encoding!=Encoding::legacy_15_plus_one)return bad;
 if(!width||!height||(channels!=3&&channels!=4)||workers>32)return bad;
 if(uint64_t(width)*height>24000000u)return bad;
 if constexpr(std::is_same_v<T,uint8_t>){if(encoding!=Encoding::full_range)return bad;}
 const size_t w=width,h=height,row=w*channels,n=w*h;
 if(!input.data||!output.data||!mask.data||
    !valid_view(input.elements,input.stride,row,h)||
    !valid_view(output.elements,output.stride,row,h)||
    !valid_view(mask.elements,mask.stride,w,h))return bad;
 // Preserve the CPU ABI and reject unsupported GPU requests without touching output.
 if(!valid_settings(settings))return {Status::engine_error,UsedBackend::none,1,false};
 FallbackReason reason=FallbackReason::none;
 bool use_gpu=false;
 if(requested!=Backend::cpu){
  bool registered=gpu&&gpu->available&&gpu->max_pixels;
  if constexpr(std::is_same_v<T,uint8_t>)registered=registered&&gpu->rgb8;
  else registered=registered&&gpu->rgb16;
  if(!registered)reason=FallbackReason::not_registered;
  else if(!texture_only(settings))reason=FallbackReason::unsupported_effects;
  else if(n>gpu->max_pixels)reason=FallbackReason::size_limit;
  else if(requested==Backend::automatic&&n<gpu->auto_min_pixels)reason=FallbackReason::below_threshold;
  else if(!gpu->available())reason=FallbackReason::device_unavailable;
  else use_gpu=true;
  if(requested==Backend::gpu_required&&!use_gpu)return {Status::unavailable,UsedBackend::none,0,false,reason};
 }
 const bool cpu_available=std::is_same_v<T,uint8_t>?engine.rgb8!=nullptr:engine.rgb16!=nullptr;
 if(!use_gpu&&!cpu_available)return {Status::unavailable,UsedBackend::none,0,requested==Backend::automatic,reason};
 bool fallback=requested==Backend::automatic&&!use_gpu;int gpu_status=0;
 try {
  // Stage all reads before writing any destination pixel. Supports in-place views.
  std::vector<T> src(n*channels),dst(n*channels);
  std::vector<uint8_t> region(n);
  for(size_t y=0;y<h;y++){
   for(size_t x=0;x<row;x++){
    T v=input.data[y*input.stride+x];
    if constexpr(std::is_same_v<T,uint16_t>){
     if(encoding==Encoding::legacy_15_plus_one){if(v>32768)return bad;v=expand_legacy(v);}
    }
    src[y*row+x]=v;
   }
   std::copy_n(mask.data+y*mask.stride,w,region.data()+y*w);
  }
  UsedBackend used=UsedBackend::none;
  if(use_gpu){
   if constexpr(std::is_same_v<T,uint8_t>)gpu_status=gpu->rgb8(src.data(),src.size(),dst.data(),dst.size(),region.data(),region.size(),width,height,channels,settings.texture);
   else gpu_status=gpu->rgb16(src.data(),src.size(),dst.data(),dst.size(),region.data(),region.size(),width,height,channels,settings.texture);
   if(gpu_status==0)used=UsedBackend::gpu;
   else{
    reason=FallbackReason::gpu_failed;
    if(requested==Backend::gpu_required)return {Status::engine_error,UsedBackend::none,0,false,reason,gpu_status};
    fallback=true;
   }
  }
  if(used==UsedBackend::none){
   if(!cpu_available)return {Status::unavailable,UsedBackend::none,0,fallback,reason,gpu_status};
   int code;
   if constexpr(std::is_same_v<T,uint8_t>)
    code=engine.rgb8(src.data(),src.size(),dst.data(),dst.size(),region.data(),region.size(),width,height,channels,&settings,sizeof(settings),workers);
   else
    code=engine.rgb16(src.data(),src.size(),dst.data(),dst.size(),region.data(),region.size(),width,height,channels,&settings,sizeof(settings),workers);
   if(code!=0)return {Status::engine_error,UsedBackend::none,code,fallback,reason,gpu_status};
   used=UsedBackend::cpu;
  }
  for(size_t y=0;y<h;y++)for(size_t x=0;x<row;x++){
   T v=dst[y*row+x];
   if constexpr(std::is_same_v<T,uint16_t>){if(encoding==Encoding::legacy_15_plus_one)v=compress_legacy(v);}
   output.data[y*output.stride+x]=v;
  }
  return {Status::ok,used,0,fallback,reason,gpu_status};
 }catch(...){return {Status::allocation_error,UsedBackend::none,0,fallback,reason,gpu_status};}
}
} // namespace touchx

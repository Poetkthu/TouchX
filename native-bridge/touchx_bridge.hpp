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
enum class UsedBackend { none, cpu };
enum class Status { ok, invalid, unavailable, engine_error, allocation_error };
struct Result { Status status; UsedBackend backend; int engine_status; bool gpu_fallback; };
enum class Encoding { full_range, legacy_15_plus_one };
template<class T> struct View {
 T* data=nullptr; size_t elements=0, stride=0;
};
struct Engine {
 decltype(&touchx_render_full_parallel_u8) rgb8=nullptr;
 decltype(&touchx_render_full_parallel_u16) rgb16=nullptr;
};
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
 Backend requested=Backend::automatic,uint32_t workers=0) noexcept {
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
 // GPU is not registered in this release. Never label CPU output GPU.
 if(requested==Backend::gpu_required)return unavailable;
 const bool fallback=requested==Backend::automatic;
 if constexpr(std::is_same_v<T,uint8_t>){if(!engine.rgb8)return unavailable;}
 else {if(!engine.rgb16)return unavailable;}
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
  int code;
  if constexpr(std::is_same_v<T,uint8_t>)
   code=engine.rgb8(src.data(),src.size(),dst.data(),dst.size(),region.data(),region.size(),width,height,channels,&settings,sizeof(settings),workers);
  else
   code=engine.rgb16(src.data(),src.size(),dst.data(),dst.size(),region.data(),region.size(),width,height,channels,&settings,sizeof(settings),workers);
  if(code!=0)return {Status::engine_error,UsedBackend::cpu,code,fallback};
  for(size_t y=0;y<h;y++)for(size_t x=0;x<row;x++){
   T v=dst[y*row+x];
   if constexpr(std::is_same_v<T,uint16_t>){if(encoding==Encoding::legacy_15_plus_one)v=compress_legacy(v);}
   output.data[y*output.stride+x]=v;
  }
  return {Status::ok,UsedBackend::cpu,0,fallback};
 }catch(...){return {Status::allocation_error,UsedBackend::none,0,fallback};}
}
} // namespace touchx

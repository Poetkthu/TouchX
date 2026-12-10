#pragma once
#include "touchx_bridge.hpp"
#if defined(__APPLE__)
#include "touchx_metal.hpp"
#elif defined(_WIN32)
#include "touchx_d3d.hpp"
#endif
namespace touchx {
inline GpuEngine platform_gpu() noexcept {
#if defined(__APPLE__)
 return {&metal::available,
 [](const uint8_t*i,size_t il,uint8_t*o,size_t ol,const uint8_t*m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings&s) noexcept{return int(metal::render8(i,il,o,ol,m,ml,w,h,c,s));},
 [](const uint16_t*i,size_t il,uint16_t*o,size_t ol,const uint8_t*m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings&s) noexcept{return int(metal::render16(i,il,o,ol,m,ml,w,h,c,s));},24000000,262144};
#elif defined(_WIN32)
 return {[]() noexcept{return d3d::available(d3d::Device::hardware);},
 [](const uint8_t*i,size_t il,uint8_t*o,size_t ol,const uint8_t*m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings&s) noexcept{return int(d3d::render8(i,il,o,ol,m,ml,w,h,c,s,d3d::Device::hardware));},
 [](const uint16_t*i,size_t il,uint16_t*o,size_t ol,const uint8_t*m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings&s) noexcept{return int(d3d::render16(i,il,o,ol,m,ml,w,h,c,s,d3d::Device::hardware));},d3d::max_pixels,262144};
#else
 return {};
#endif
}
}

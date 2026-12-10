#include "touchx_bridge.hpp"
#include <array>
#include <iostream>
#if defined(_WIN32)
#include <windows.h>
#else
#include <dlfcn.h>
#endif
using namespace touchx;
int main(int argc,char** argv){
 if(argc!=2)return 1;
#if defined(_WIN32)
 auto handle=LoadLibraryA(argv[1]);
 if(!handle)return 2;
 auto sym=[&](const char* n){return GetProcAddress(handle,n);};
#else
 auto handle=dlopen(argv[1],RTLD_NOW|RTLD_LOCAL);
 if(!handle)return 2;
 auto sym=[&](const char* n){return dlsym(handle,n);};
#endif
 Engine e{reinterpret_cast<decltype(Engine::rgb8)>(sym("touchx_render_full_parallel_u8")),reinterpret_cast<decltype(Engine::rgb16)>(sym("touchx_render_full_parallel_u16"))};
 if(!e.rgb8||!e.rgb16)return 3;
 for(uint32_t v=0;v<=32768;v++)if(compress_legacy(expand_legacy(uint16_t(v)))!=v)return 4;
 touchx_full_settings s{};s.texture={0,100,100,100,3,100};s.spot_scale=5;s.light=20;
 // Two padded RGB rows, two padded mask rows, distinct output stride.
 std::array<uint8_t,16> src{170,120,90,170,120,90,77,77,170,120,90,170,120,90,77,77};
 std::array<uint8_t,6> m{0,255,77,128,255,77};
 std::array<uint8_t,18> dst;dst.fill(99);
 auto invoke=[&](Backend b=Backend::automatic,uint32_t workers=0,size_t len=18){
  return render<uint8_t>(e,{src.data(),src.size(),8},{dst.data(),len,9},{m.data(),m.size(),3},2,2,3,Encoding::full_range,s,b,workers);
 };
 auto r=invoke();
 if(r.status!=Status::ok||r.backend!=UsedBackend::cpu||!r.gpu_fallback)return 5;
 if(dst[0]!=170||dst[3]<=170||dst[9]<=170||dst[9]>=dst[12])return 6;
 for(size_t i:{6u,7u,8u,15u,16u,17u})if(dst[i]!=99)return 7;
 auto snapshot=dst;
 if(invoke(Backend::gpu_required).status!=Status::unavailable||snapshot!=dst)return 8;
 if(invoke(Backend::cpu,33).status!=Status::invalid||snapshot!=dst)return 9;
 if(invoke(Backend::cpu,1,14).status!=Status::invalid||snapshot!=dst)return 10;
 s.spot_scale=0;
 if(invoke().status!=Status::engine_error||snapshot!=dst)return 11;
 s.spot_scale=5;s.light=0;
 std::array<uint16_t,8> hi{12345,23456,32768,32768,10000,20000,30000,32767};
 auto copy=hi;std::array<uint8_t,2> mask{255,255};
 auto rr=render<uint16_t>(e,{hi.data(),8,8},{hi.data(),8,8},{mask.data(),2,2},2,1,4,Encoding::legacy_15_plus_one,s,Backend::cpu,1);
 if(rr.status!=Status::ok||rr.gpu_fallback||hi!=copy)return 12;
 hi[0]=32769;copy=hi;
 if(render<uint16_t>(e,{hi.data(),8,8},{hi.data(),8,8},{mask.data(),2,2},2,1,4,Encoding::legacy_15_plus_one,s).status!=Status::invalid||hi!=copy)return 13;
 std::cout<<"PASS: 32769 legacy values round-trip; padded image/mask; selection; GPU strict/fallback; failure atomicity; in-place; 16-bit validation\n";
#if defined(_WIN32)
 FreeLibrary(handle);
#else
 dlclose(handle);
#endif
 return 0;
}

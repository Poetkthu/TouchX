#include "touchx_core.h"
#include <array>
#include <cstdint>
#include <iostream>
#if defined(_WIN32)
#include <windows.h>
#else
#include <dlfcn.h>
#endif
int main(int argc,char** argv){
 if(argc!=2) return 1;
#if defined(_WIN32)
 auto handle=LoadLibraryA(argv[1]);
 if(!handle) return 2;
 auto symbol=[&](const char* name){return GetProcAddress(handle,name);};
#else
 auto handle=dlopen(argv[1],RTLD_NOW|RTLD_LOCAL);
 if(!handle){std::cerr<<dlerror()<<'\n';return 2;}
 auto symbol=[&](const char* name){return dlsym(handle,name);};
#endif
 auto version=reinterpret_cast<decltype(&touchx_abi_version)>(symbol("touchx_abi_version"));
 auto size=reinterpret_cast<decltype(&touchx_settings_size)>(symbol("touchx_settings_size"));
 auto old=reinterpret_cast<decltype(&touchx_render_u8)>(symbol("touchx_render_u8"));
 auto run=reinterpret_cast<decltype(&touchx_render_u8_v2)>(symbol("touchx_render_u8_v2"));
 auto old16=reinterpret_cast<decltype(&touchx_render_u16)>(symbol("touchx_render_u16"));
 auto run16=reinterpret_cast<decltype(&touchx_render_u16_v2)>(symbol("touchx_render_u16_v2"));
 if(!version||!size||!old||!run||!old16||!run16||version()!=2||size()!=sizeof(touchx_settings))return 3;
 const std::array<uint8_t,9> src{170,120,90,180,130,100,170,120,90}; const std::array<uint8_t,3> mask{255,255,0};
 const touchx_settings s{100,0,0,0,3,100};
 std::array<uint8_t,9> a{},b{};
 if(old(src.data(),9,a.data(),9,mask.data(),3,3,1,3,s)!=0||
    run(src.data(),9,b.data(),9,mask.data(),3,3,1,3,&s,sizeof(s))!=0||a!=b||b[3]>=180||b[6]!=170) return 4;
 if(run(src.data(),9,b.data(),9,mask.data(),3,3,1,3,nullptr,sizeof(s))!=1||
    run(src.data(),9,b.data(),9,mask.data(),3,3,1,3,&s,sizeof(s)-1)!=1) return 5;
 std::array<uint16_t,9> hi{},ha{},hb{};for(size_t i=0;i<9;i++)hi[i]=uint16_t(src[i]*257u+7u);
 if(old16(hi.data(),9,ha.data(),9,mask.data(),3,3,1,3,s)!=0||
    run16(hi.data(),9,hb.data(),9,mask.data(),3,3,1,3,&s,sizeof(s))!=0||ha!=hb||hb[6]!=hi[6]) return 6;
 std::cout<<"PASS: native C++ legacy and pointer ABI, RGB8/RGB16, invalid settings\n";
#if defined(_WIN32)
 FreeLibrary(handle);
#else
 dlclose(handle);
#endif
 return 0;
}

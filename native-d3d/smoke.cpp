#define NOMINMAX
#include "touchx_d3d.hpp"
#include <windows.h>
#include <string>
#include <vector>
#include <algorithm>
#include <iostream>
#include <cmath>
#include <type_traits>
using namespace touchx::d3d;
template<class T>
bool compare(HMODULE library,Device device){
 constexpr bool hi=std::is_same_v<T,uint16_t>;constexpr uint32_t max=hi?65535:255;
 using Fn=int32_t(*)(const T*,size_t,T*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings*,uint32_t);
 auto cpu=reinterpret_cast<Fn>(GetProcAddress(library,hi?"touchx_render_u16_v2":"touchx_render_u8_v2"));
 if(!cpu)return false;
 constexpr uint32_t w=79,h=63,n=w*h;
 for(uint32_t c:{3u,4u}){
  std::vector<T> src(n*c),a(n*c),b(n*c);std::vector<uint8_t> mask(n);
  for(uint32_t p=0;p<n;p++){
   int q=int((p*17+p/w*11)%37)-18;
   src[p*c]=T((170+q)*(hi?257:1)+(hi?p%17:0));src[p*c+1]=T((125+q)*(hi?257:1));src[p*c+2]=T((95+q)*(hi?257:1));
   if(c==4)src[p*c+3]=T(p%11==0?max-1:max);
   mask[p]=(p%5==0?0:p%5==1?128:255);
  }
  const auto original=src;
  for(auto s:{touchx_settings{30,90,45,25,3,100},touchx_settings{100,0,0,0,12,67},touchx_settings{100,100,100,100,3,100},touchx_settings{100,0,0,0,3,0}}){
   if(cpu(src.data(),src.size(),a.data(),a.size(),mask.data(),mask.size(),w,h,c,&s,sizeof(s))!=0)return false;
   Status status;
   if constexpr(hi)status=render16(src.data(),src.size(),b.data(),b.size(),mask.data(),mask.size(),w,h,c,s,device);
   else status=render8(src.data(),src.size(),b.data(),b.size(),mask.data(),mask.size(),w,h,c,s,device);
   if(status!=Status::ok){std::cerr<<"D3D11 status "<<int(status)<<"\n";return false;}
   int worst=0;
   for(size_t i=0;i<a.size();i++){
    int diff=std::abs(int(a[i])-int(b[i]));worst=std::max(worst,diff);
    size_t p=i/c;
    if((mask[p]==0||(c==4&&(i%c==3||src[p*c+3]!=max))||s.amount==0||s.fine_retention==100)&&b[i]!=src[i])return false;
   }
   if(worst>(hi?2:1)||src!=original){std::cerr<<"parity error "<<worst<<"\n";return false;}
   std::cout<<"D3D11 "<<(hi?16:8)<<" bit "<<c<<" channels max error "<<worst<<"\n";
  }
 }
 return true;
}
int main(int argc,char** argv){
 if(argc!=3)return 2;
 const std::string mode=argv[2];
 if(mode!="hardware"&&mode!="warp")return 2;
 const Device device=mode=="hardware"?Device::hardware:Device::warp_test;
 uint8_t src[3]={170,120,90},dst[3]={7,7,7},m=255;touchx_settings bad{0,100,100,100,0,100};
 if(render8(src,3,dst,3,&m,1,1,1,3,bad,device)!=Status::invalid||dst[0]!=7)return 1;
 if(!available(device)){std::cout<<"SKIP: "<<mode<<" unavailable; no execution verified\n";return device==Device::hardware?77:5;}
 std::cout<<"Backend: "<<(device==Device::hardware?"hardware GPU":"WARP software, NOT hardware GPU")<<"\n";
 HMODULE lib=LoadLibraryA(argv[1]);if(!lib)return 3;
 const bool ok=compare<uint8_t>(lib,device)&&compare<uint16_t>(lib,device);FreeLibrary(lib);
 return ok?0:4;
}

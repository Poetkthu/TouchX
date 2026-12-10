#include "touchx_platform_gpu.hpp"
#include <array>
#include <iostream>
using namespace touchx;
int main(){
 auto g=platform_gpu();
 std::array<uint8_t,9> src{170,120,90,180,130,100,170,120,90},dst{};std::array<uint8_t,3> m{255,255,0};
 touchx_full_settings s{};s.texture={100,0,0,0,3,100};s.spot_scale=5;
 // Explicit request overrides the small-image heuristic. No CPU provider installed.
 Engine e{};
 auto run=[&](Backend b){return render<uint8_t>(e,{src.data(),9,9},{dst.data(),9,9},{m.data(),3,3},3,1,3,Encoding::full_range,s,b,0,&g);};
 if(!g.available||!g.available()){std::cout<<"SKIP: hardware unavailable\n";return 77;}
 auto r=run(Backend::gpu_required);
 if(r.status!=Status::ok||r.backend!=UsedBackend::gpu||r.gpu_fallback||dst[3]>=180||dst[6]!=170)return 1;
 auto old=dst;s.red=20;r=run(Backend::gpu_required);
 if(r.status!=Status::unavailable||r.reason!=FallbackReason::unsupported_effects||dst!=old)return 2;
 std::cout<<"PASS: actual platform GPU dispatch and unsupported effect rejection\n";return 0;
}

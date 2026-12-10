#include "touchx_bridge.hpp"
#include <array>
#include <iostream>
using namespace touchx;
namespace {
int cpu_calls=0,gpu_calls=0,gpu_fail=0;bool device=true;
bool probe() noexcept{return device;}
int cpu8(const uint8_t*i,size_t il,uint8_t*o,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_full_settings*,uint32_t,uint32_t){++cpu_calls;std::copy_n(i,il,o);return 0;}
int gpu8(const uint8_t*i,size_t il,uint8_t*o,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings&) noexcept{++gpu_calls;std::copy_n(i,il,o);if(gpu_fail){o[0]=0;return 4;}return 0;}
}
int main(){
 Engine e{cpu8,nullptr};GpuEngine g{probe,gpu8,nullptr,2,2};
 std::array<uint8_t,6> src{170,120,90,171,121,91},dst{};std::array<uint8_t,2> m{255,255};
 touchx_full_settings s{};s.texture={30,90,45,25,3,100};s.spot_scale=5;
 auto run=[&](Backend b){return render<uint8_t>(e,{src.data(),6,6},{dst.data(),6,6},{m.data(),2,2},2,1,3,Encoding::full_range,s,b,0,&g);};
 auto r=run(Backend::automatic);
 if(r.status!=Status::ok||r.backend!=UsedBackend::gpu||r.gpu_fallback||gpu_calls!=1||cpu_calls||dst!=src)return 1;
 r=run(Backend::cpu);if(r.backend!=UsedBackend::cpu||r.gpu_fallback||cpu_calls!=1||gpu_calls!=1)return 2;
 s.red=1;r=run(Backend::automatic);if(r.backend!=UsedBackend::cpu||r.reason!=FallbackReason::unsupported_effects||gpu_calls!=1)return 3;
 dst.fill(99);auto old=dst;r=run(Backend::gpu_required);if(r.status!=Status::unavailable||dst!=old)return 4;
 s.red=0;s.warm_mask=1;r=run(Backend::gpu_required);if(r.status!=Status::unavailable||dst!=old)return 5;
 s.warm_mask=0;g.max_pixels=1;r=run(Backend::automatic);if(r.reason!=FallbackReason::size_limit||r.backend!=UsedBackend::cpu)return 6;
 g.max_pixels=2;g.auto_min_pixels=3;r=run(Backend::automatic);if(r.reason!=FallbackReason::below_threshold||r.backend!=UsedBackend::cpu)return 7;
 r=run(Backend::gpu_required);if(r.status!=Status::ok||r.backend!=UsedBackend::gpu)return 8;
 g.auto_min_pixels=2;device=false;r=run(Backend::automatic);if(r.reason!=FallbackReason::device_unavailable||r.backend!=UsedBackend::cpu)return 9;
 device=true;gpu_fail=1;dst.fill(99);old=dst;r=run(Backend::gpu_required);if(r.status!=Status::engine_error||r.gpu_status!=4||dst!=old)return 10;
 r=run(Backend::automatic);if(r.status!=Status::ok||r.backend!=UsedBackend::cpu||!r.gpu_fallback||r.reason!=FallbackReason::gpu_failed||r.gpu_status!=4||dst!=src)return 11;
 s.texture.radius=0;dst.fill(99);old=dst;const int before=gpu_calls;r=run(Backend::automatic);if(r.status!=Status::engine_error||gpu_calls!=before||dst!=old)return 12;
 std::cout<<"PASS: 12 dispatch policy checks using mock providers (not hardware)\n";
}

#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include "touchx_metal.hpp"
#include <algorithm>
#include <cstring>
#include <type_traits>
namespace touchx::metal {
namespace {
const char* source=R"METAL(#include <metal_stdlib>
using namespace metal;
struct Params { uint w,h,c,smoothing,fine,medium,coarse,radius,amount; };
constant int2 dirs[8]={int2(-1,0),int2(1,0),int2(0,-1),int2(0,1),int2(-1,-1),int2(1,-1),int2(-1,1),int2(1,1)};
template<typename T>
inline void run(device const T* src,device T* dst,device const uchar* mask,constant Params& p,uint id,float maximum){
 if(id>=p.w*p.h)return;
 const uint i=id*p.c;
 for(uint k=0;k<p.c;k++)dst[i+k]=src[i+k];
 if(mask[id]==0||p.amount==0||p.smoothing==0||(p.c==4&&float(src[i+3])!=maximum)||
    (p.fine==100&&p.medium==100&&p.coarse==100))return;
 const float scale=255.0f/maximum;
 const float3 v=float3(src[i],src[i+1],src[i+2])*scale;
 const int x=int(id%p.w),y=int(id/p.w);
 const int radii[3]={max(1,int(floor(float(p.radius)/3.0f+0.5f))),int(p.radius),int(p.radius)*3};
 const float thresholds[3]={24.0f,32.0f,42.0f};
 float3 b[3];
 for(uint ring=0;ring<3;ring++){
  float total=2.0f;float3 acc=v*2.0f;
  for(uint k=0;k<8;k++){
   const int2 pos=clamp(int2(x,y)+dirs[k]*radii[ring],int2(0),int2(int(p.w)-1,int(p.h)-1));
   const uint q=uint(pos.y)*p.w+uint(pos.x),j=q*p.c;
   if(mask[q]==0||(p.c==4&&float(src[j+3])!=maximum))continue;
   const float3 nv=float3(src[j],src[j+1],src[j+2])*scale;
   const float3 d=abs(v-nv);const float u=clamp(1.0f-max(d.x,max(d.y,d.z))/thresholds[ring],0.0f,1.0f);
   const float weight=u*u*float(mask[q])/255.0f;
   acc+=weight*nv;total+=weight;
  }
  b[ring]=acc/total;
 }
 const float3 d=float(p.smoothing)/100.0f*((1.0f-float(p.fine)/100.0f)*(b[0]-v)+(1.0f-float(p.medium)/100.0f)*(b[1]-b[0])+(1.0f-float(p.coarse)/100.0f)*(b[2]-b[1]));
 const float mix=float(mask[id])/255.0f*float(p.amount)/100.0f;
 const float3 q=clamp(v+mix*d,float3(0),float3(255))/scale;
 for(uint k=0;k<3;k++)dst[i+k]=T(clamp(floor(q[k]+0.5f),0.0f,maximum));
}
kernel void touchx_texture8(device const uchar* src [[buffer(0)]],device uchar* dst [[buffer(1)]],device const uchar* mask [[buffer(2)]],constant Params& p [[buffer(3)]],uint id [[thread_position_in_grid]]) {run(src,dst,mask,p,id,255.0f);}
kernel void touchx_texture16(device const ushort* src [[buffer(0)]],device ushort* dst [[buffer(1)]],device const uchar* mask [[buffer(2)]],constant Params& p [[buffer(3)]],uint id [[thread_position_in_grid]]) {run(src,dst,mask,p,id,65535.0f);}
)METAL";
struct Params{uint32_t w,h,c,smoothing,fine,medium,coarse,radius,amount;};
static_assert(sizeof(Params)==36);
bool valid(const touchx_settings& s){return s.smoothing<=100&&s.fine_retention<=100&&s.medium_retention<=100&&s.coarse_retention<=100&&s.radius>=1&&s.radius<=12&&s.amount<=100;}
template<class T>
Status render(const T* src,size_t il,T* dst,size_t ol,const uint8_t* mask,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings& s) noexcept{
 if(!src||!dst||!mask||!w||!h||(c!=3&&c!=4)||!valid(s)||uint64_t(w)*h>24000000u)return Status::invalid;
 const size_t n=size_t(w)*h,bytes=n*c*sizeof(T);
 if(il!=n*c||ol!=n*c||ml!=n||reinterpret_cast<uintptr_t>(src)%alignof(T)||reinterpret_cast<uintptr_t>(dst)%alignof(T))return Status::invalid;
 @autoreleasepool{
  @try{
   id<MTLDevice> device=MTLCreateSystemDefaultDevice();
   if(!device||!device.hasUnifiedMemory)return Status::unavailable;
   if(bytes>device.maxBufferLength||n>device.maxBufferLength)return Status::allocation_error;
   NSError* error=nil;
   MTLCompileOptions* opts=[MTLCompileOptions new];
   opts.fastMathEnabled=NO;
   id<MTLLibrary> library=[device newLibraryWithSource:[NSString stringWithUTF8String:source] options:opts error:&error];
   if(!library)return Status::shader_error;
   id<MTLFunction> function=[library newFunctionWithName:(std::is_same_v<T,uint8_t>?@"touchx_texture8":@"touchx_texture16")];
   if(!function)return Status::shader_error;
   id<MTLComputePipelineState> pipeline=[device newComputePipelineStateWithFunction:function error:&error];
   if(!pipeline)return Status::shader_error;
   id<MTLBuffer> inbuf=[device newBufferWithBytes:src length:bytes options:MTLResourceStorageModeShared];
   id<MTLBuffer> outbuf=[device newBufferWithLength:bytes options:MTLResourceStorageModeShared];
   id<MTLBuffer> mbuf=[device newBufferWithBytes:mask length:n options:MTLResourceStorageModeShared];
   if(!inbuf||!outbuf||!mbuf)return Status::allocation_error;
   id<MTLCommandQueue> queue=[device newCommandQueue];
   id<MTLCommandBuffer> command=[queue commandBuffer];
   id<MTLComputeCommandEncoder> enc=[command computeCommandEncoder];
   if(!queue||!command||!enc)return Status::execution_error;
   Params p{w,h,c,s.smoothing,s.fine_retention,s.medium_retention,s.coarse_retention,s.radius,s.amount};
   [enc setComputePipelineState:pipeline];[enc setBuffer:inbuf offset:0 atIndex:0];[enc setBuffer:outbuf offset:0 atIndex:1];[enc setBuffer:mbuf offset:0 atIndex:2];[enc setBytes:&p length:sizeof(p) atIndex:3];
   const NSUInteger group=std::min<NSUInteger>(256,pipeline.maxTotalThreadsPerThreadgroup);
   if(!group){[enc endEncoding];return Status::execution_error;}
   [enc dispatchThreadgroups:MTLSizeMake((n+group-1)/group,1,1) threadsPerThreadgroup:MTLSizeMake(group,1,1)];
   [enc endEncoding];[command commit];[command waitUntilCompleted];
   if(command.status!=MTLCommandBufferStatusCompleted||!outbuf.contents)return Status::execution_error;
   // Source/mask copied before this point; destination may be in-place.
   std::memmove(dst,outbuf.contents,bytes);return Status::ok;
  }@catch(NSException* exception){(void)exception;return Status::execution_error;}
 }
}
}
bool available() noexcept{@autoreleasepool{@try{id<MTLDevice> d=MTLCreateSystemDefaultDevice();return d&&d.hasUnifiedMemory;}@catch(NSException* e){(void)e;return false;}}}
Status render8(const uint8_t* i,size_t il,uint8_t* o,size_t ol,const uint8_t* m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings& s) noexcept{return render(i,il,o,ol,m,ml,w,h,c,s);}
Status render16(const uint16_t* i,size_t il,uint16_t* o,size_t ol,const uint8_t* m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings& s) noexcept{return render(i,il,o,ol,m,ml,w,h,c,s);}
}

#define NOMINMAX
#include <d3d11.h>
#include <d3dcompiler.h>
#include <wrl/client.h>
#include "touchx_d3d.hpp"
#include <algorithm>
#include <cstring>
#include <vector>
#include <limits>
namespace touchx::d3d{
using Microsoft::WRL::ComPtr;
namespace {
const char* source=R"HLSL(StructuredBuffer<uint> src:register(t0);
StructuredBuffer<uint> mask:register(t1);
RWStructuredBuffer<uint> dst:register(u0);
cbuffer Params:register(b0){uint w,h,c,smoothing;uint fine,medium,coarse,radius;uint amount,maximum,groupsX,pad;};
static const int2 dirs[8]={int2(-1,0),int2(1,0),int2(0,-1),int2(0,1),int2(-1,-1),int2(1,-1),int2(-1,1),int2(1,1)};
[numthreads(128,1,1)]
void main(uint3 group:SV_GroupID,uint lane:SV_GroupIndex){
 uint id=(group.y*groupsX+group.x)*128+lane;
 if(id>=w*h)return;
 uint i=id*c;
 for(uint k=0;k<c;k++)dst[i+k]=src[i+k];
 if(mask[id]==0||amount==0||smoothing==0||(c==4&&src[i+3]!=maximum)||(fine==100&&medium==100&&coarse==100))return;
 float scale=255.0/float(maximum);
 float3 v=float3(src[i],src[i+1],src[i+2])*scale;
 int2 xy=int2(id%w,id/w);
 int radii[3]={max(1,int(floor(float(radius)/3.0+0.5))),int(radius),int(radius)*3};
 float thresholds[3]={24.0,32.0,42.0};
 float3 b[3];
 for(uint ring=0;ring<3;ring++){
  float total=2.0;float3 acc=v*2.0;
  for(uint k=0;k<8;k++){
   int2 pos=clamp(xy+dirs[k]*radii[ring],int2(0,0),int2(int(w)-1,int(h)-1));
   uint q=uint(pos.y)*w+uint(pos.x),j=q*c;
   if(mask[q]==0||(c==4&&src[j+3]!=maximum))continue;
   float3 nv=float3(src[j],src[j+1],src[j+2])*scale;
   float3 d=abs(v-nv);float u=saturate(1.0-max(d.x,max(d.y,d.z))/thresholds[ring]);
   float weight=u*u*float(mask[q])/255.0;
   acc+=weight*nv;total+=weight;
  }
  b[ring]=acc/total;
 }
 float3 d=float(smoothing)/100.0*((1.0-float(fine)/100.0)*(b[0]-v)+(1.0-float(medium)/100.0)*(b[1]-b[0])+(1.0-float(coarse)/100.0)*(b[2]-b[1]));
 float mix=float(mask[id])/255.0*float(amount)/100.0;
 float3 q=clamp(v+mix*d,0.0,255.0)/scale;
 for(uint k=0;k<3;k++)dst[i+k]=uint(clamp(floor(q[k]+0.5),0.0,float(maximum)));
})HLSL";
struct Params{uint32_t w,h,c,smoothing,fine,medium,coarse,radius,amount,maximum,groupsX,pad;};
static_assert(sizeof(Params)==48);
bool valid(const touchx_settings& s){return s.smoothing<=100&&s.fine_retention<=100&&s.medium_retention<=100&&s.coarse_retention<=100&&s.radius>=1&&s.radius<=12&&s.amount<=100;}
bool create(Device kind,ComPtr<ID3D11Device>& d,ComPtr<ID3D11DeviceContext>& ctx){
 if(kind!=Device::hardware&&kind!=Device::warp_test)return false;
 const D3D_FEATURE_LEVEL level=D3D_FEATURE_LEVEL_11_0;
 return SUCCEEDED(D3D11CreateDevice(nullptr,kind==Device::hardware?D3D_DRIVER_TYPE_HARDWARE:D3D_DRIVER_TYPE_WARP,nullptr,0,&level,1,D3D11_SDK_VERSION,d.GetAddressOf(),nullptr,ctx.GetAddressOf()));
}
bool buffer(ID3D11Device* d,UINT count,UINT bind,const uint32_t* values,ComPtr<ID3D11Buffer>& b){
 D3D11_BUFFER_DESC desc{};desc.ByteWidth=count*4;desc.Usage=D3D11_USAGE_DEFAULT;desc.BindFlags=bind;desc.MiscFlags=D3D11_RESOURCE_MISC_BUFFER_STRUCTURED;desc.StructureByteStride=4;
 D3D11_SUBRESOURCE_DATA init{};init.pSysMem=values;
 return SUCCEEDED(d->CreateBuffer(&desc,values?&init:nullptr,b.GetAddressOf()));
}
bool srv(ID3D11Device* d,ID3D11Buffer* b,UINT count,ComPtr<ID3D11ShaderResourceView>& v){
 D3D11_SHADER_RESOURCE_VIEW_DESC desc{};desc.Format=DXGI_FORMAT_UNKNOWN;desc.ViewDimension=D3D11_SRV_DIMENSION_BUFFER;desc.Buffer.NumElements=count;
 return SUCCEEDED(d->CreateShaderResourceView(b,&desc,v.GetAddressOf()));
}
template<class T>
Status render(const T* src,size_t il,T* dst,size_t ol,const uint8_t* mask,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings& s,Device kind) noexcept{
 if(!src||!dst||!mask||!w||!h||(c!=3&&c!=4)||!valid(s)||uint64_t(w)*h>max_pixels||
    (kind!=Device::hardware&&kind!=Device::warp_test))return Status::invalid;
 const size_t n=size_t(w)*h,len=n*c;
 if(il!=len||ol!=len||ml!=n||reinterpret_cast<uintptr_t>(src)%alignof(T)||reinterpret_cast<uintptr_t>(dst)%alignof(T))return Status::invalid;
 try{
  ComPtr<ID3D11Device> d;ComPtr<ID3D11DeviceContext> ctx;
  if(!create(kind,d,ctx))return Status::unavailable;
  ComPtr<ID3DBlob> code,error;
  if(FAILED(D3DCompile(source,std::strlen(source),nullptr,nullptr,nullptr,"main","cs_5_0",D3DCOMPILE_ENABLE_STRICTNESS|D3DCOMPILE_IEEE_STRICTNESS,0,code.GetAddressOf(),error.GetAddressOf())))return Status::shader_error;
  ComPtr<ID3D11ComputeShader> shader;
  if(FAILED(d->CreateComputeShader(code->GetBufferPointer(),code->GetBufferSize(),nullptr,shader.GetAddressOf())))return Status::shader_error;
  std::vector<uint32_t> in(src,src+len),m(mask,mask+n);
  ComPtr<ID3D11Buffer> ib,mb,ob,cb,stage;
  if(!buffer(d.Get(),UINT(len),D3D11_BIND_SHADER_RESOURCE,in.data(),ib)||!buffer(d.Get(),UINT(n),D3D11_BIND_SHADER_RESOURCE,m.data(),mb)||!buffer(d.Get(),UINT(len),D3D11_BIND_UNORDERED_ACCESS,nullptr,ob))return Status::allocation_error;
  ComPtr<ID3D11ShaderResourceView> iv,mv;
  if(!srv(d.Get(),ib.Get(),UINT(len),iv)||!srv(d.Get(),mb.Get(),UINT(n),mv))return Status::execution_error;
  D3D11_UNORDERED_ACCESS_VIEW_DESC ud{};ud.Format=DXGI_FORMAT_UNKNOWN;ud.ViewDimension=D3D11_UAV_DIMENSION_BUFFER;ud.Buffer.NumElements=UINT(len);
  ComPtr<ID3D11UnorderedAccessView> ov;
  if(FAILED(d->CreateUnorderedAccessView(ob.Get(),&ud,ov.GetAddressOf())))return Status::execution_error;
  UINT groups=UINT((n+127)/128),gx=std::min<UINT>(groups,4096),gy=(groups+gx-1)/gx;
  Params p{w,h,c,s.smoothing,s.fine_retention,s.medium_retention,s.coarse_retention,s.radius,s.amount,uint32_t(std::numeric_limits<T>::max()),gx,0};
  D3D11_BUFFER_DESC cd{};cd.ByteWidth=sizeof(p);cd.Usage=D3D11_USAGE_DEFAULT;cd.BindFlags=D3D11_BIND_CONSTANT_BUFFER;
  D3D11_SUBRESOURCE_DATA init{};init.pSysMem=&p;
  if(FAILED(d->CreateBuffer(&cd,&init,cb.GetAddressOf())))return Status::allocation_error;
  D3D11_BUFFER_DESC sd{};sd.ByteWidth=UINT(len*4);sd.Usage=D3D11_USAGE_STAGING;sd.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
  if(FAILED(d->CreateBuffer(&sd,nullptr,stage.GetAddressOf())))return Status::allocation_error;
  ID3D11ShaderResourceView* views[]={iv.Get(),mv.Get()};ID3D11UnorderedAccessView* uav=ov.Get();ID3D11Buffer* constant=cb.Get();
  ctx->CSSetShader(shader.Get(),nullptr,0);ctx->CSSetShaderResources(0,2,views);ctx->CSSetUnorderedAccessViews(0,1,&uav,nullptr);ctx->CSSetConstantBuffers(0,1,&constant);ctx->Dispatch(gx,gy,1);
  ID3D11UnorderedAccessView* nullUav=nullptr;ID3D11ShaderResourceView* nullViews[2]={};
  ctx->CSSetUnorderedAccessViews(0,1,&nullUav,nullptr);ctx->CSSetShaderResources(0,2,nullViews);ctx->CopyResource(stage.Get(),ob.Get());
  D3D11_MAPPED_SUBRESOURCE mapped{};
  if(FAILED(ctx->Map(stage.Get(),0,D3D11_MAP_READ,0,&mapped)))return Status::execution_error;
  const auto* result=static_cast<const uint32_t*>(mapped.pData);
  const bool ok=SUCCEEDED(d->GetDeviceRemovedReason())&&result&&std::all_of(result,result+len,[](uint32_t v){return v<=std::numeric_limits<T>::max();});
  if(ok)for(size_t i=0;i<len;i++)dst[i]=T(result[i]);
  ctx->Unmap(stage.Get(),0);return ok?Status::ok:Status::execution_error;
 }catch(...){return Status::allocation_error;}
}
}
bool available(Device kind) noexcept{ComPtr<ID3D11Device>d;ComPtr<ID3D11DeviceContext>ctx;return create(kind,d,ctx);}
Status render8(const uint8_t*i,size_t il,uint8_t*o,size_t ol,const uint8_t*m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings&s,Device d) noexcept{return render(i,il,o,ol,m,ml,w,h,c,s,d);}
Status render16(const uint16_t*i,size_t il,uint16_t*o,size_t ol,const uint8_t*m,size_t ml,uint32_t w,uint32_t h,uint32_t c,const touchx_settings&s,Device d) noexcept{return render(i,il,o,ol,m,ml,w,h,c,s,d);}
}

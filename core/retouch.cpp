#include "retouch.hpp"
#include <algorithm>
#include <cmath>
#include <stdexcept>
namespace touchx {
static double unit(double x){return std::clamp(x,0.0,1.0);}
static double skin(int r,int g,int b){
  // Soft warm-color confidence only; no claim of identifying skin or faces.
  double spread=std::max({r,g,b})-std::min({r,g,b});
  return unit((r-b+3)/22.0)*unit((r-g+5)/15.0)*unit((spread-3)/15.0);
}
Image retouch(const Image& src,Settings s,const std::function<bool()>& cancelled){
  if(src.width<1||src.height<1||(src.channels!=3&&src.channels!=4)||
     static_cast<std::uint64_t>(src.width)*src.height>32000000ULL||
     src.pixels.size()!=static_cast<std::size_t>(src.width)*src.height*src.channels) throw std::invalid_argument("Invalid image or >32 MP");
  s.strength=std::clamp(s.strength,0,100);s.detail=std::clamp(s.detail,0,100);s.radius=std::clamp(s.radius,1,8);
  Image out=src;
  const double amount=s.strength/100.0*(1.0-0.8*s.detail/100.0);
  if(amount==0)return out;
  const int dx[8]={-1,1,0,0,-1,1,-1,1},dy[8]={0,0,-1,1,-1,-1,1,1};
  for(int y=0;y<src.height;++y){
    if(cancelled&&cancelled())throw std::runtime_error("Cancelled");
    for(int x=0;x<src.width;++x){
      auto p=(static_cast<std::size_t>(y)*src.width+x)*src.channels;
      const auto* a=&src.pixels[p]; if(src.channels==4&&a[3]!=255)continue;
      double blend=amount*(s.skinOnly?skin(a[0],a[1],a[2]):1.0);if(blend==0)continue;
      double accum[3]={double(a[0])*2,double(a[1])*2,double(a[2])*2},total=2;
      for(int k=0;k<8;++k){
        int xx=std::clamp(x+dx[k]*s.radius,0,src.width-1),yy=std::clamp(y+dy[k]*s.radius,0,src.height-1);
        const auto* b=&src.pixels[(static_cast<std::size_t>(yy)*src.width+xx)*src.channels];
        if(src.channels==4&&b[3]!=255)continue;
        int d=std::max({std::abs(int(a[0])-b[0]),std::abs(int(a[1])-b[1]),std::abs(int(a[2])-b[2])});
        double w=unit(1-d/48.0);w*=w;
        for(int c=0;c<3;++c){accum[c]+=w*b[c];} total+=w;
      }
      for(int c=0;c<3;++c)out.pixels[p+c]=static_cast<std::uint8_t>(std::clamp(std::lround(a[c]+blend*(accum[c]/total-a[c])),0L,255L));
    }
  }
  return out;
}
}

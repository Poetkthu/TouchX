#include "retouch.hpp"
#include <iostream>
#include <stdexcept>
#include <chrono>
using namespace touchx;
static void check(bool x,const char* s){if(!x)throw std::runtime_error(s); std::cout<<"PASS "<<s<<'\n';}
int main(){try{
 Image i{3,3,4,std::vector<uint8_t>(36)}; for(int p=0;p<9;p++){i.pixels[p*4]=180;i.pixels[p*4+1]=130;i.pixels[p*4+2]=100;i.pixels[p*4+3]=255;} i.pixels[16]=210;
 auto zero=retouch(i,{0,0,1,false});check(zero.pixels==i.pixels,"zero strength identity");
 auto a=retouch(i,{100,0,1,false});check(a.pixels[16]<210,"local smoothing changes pixel");
 auto b=retouch(i,{100,100,1,false});check(b.pixels[16]>a.pixels[16],"detail retains original texture");
 i.pixels[19]=0;check(retouch(i,{100,0,1,false}).pixels[16]==210,"transparent pixel unchanged");
 Image flat{4,4,3,std::vector<uint8_t>(48,128)};check(retouch(flat,{100,0,1,false}).pixels==flat.pixels,"constant image identity");
 Image edge{2,1,3,{0,0,0,255,255,255}};check(retouch(edge,{100,0,1,false}).pixels==edge.pixels,"strong edge preserved");
 Image cool{3,1,3,{20,40,160,30,50,170,20,40,160}};check(retouch(cool,{100,0,1,true}).pixels==cool.pixels,"cool colors excluded by heuristic");
 bool threw=false;try{retouch({1,1,3,{}},{});}catch(const std::invalid_argument&){threw=true;}check(threw,"invalid buffer rejected");
 threw=false;try{retouch(flat,{100,0,1,false},[]{return true;});}catch(const std::runtime_error&){threw=true;}check(threw,"cancellation respected");
 Image large{1200,800,3,std::vector<uint8_t>(1200*800*3)};for(size_t j=0;j<large.pixels.size();++j)large.pixels[j]=uint8_t(j%251);
 auto t=std::chrono::steady_clock::now();auto r=retouch(large,{60,30,2,false});check(r.pixels.size()==large.pixels.size(),"960k-pixel smoke test");std::cout<<"Elapsed ms "<<std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now()-t).count()<<'\n';
 }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;} }

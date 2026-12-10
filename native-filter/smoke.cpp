#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#else
#include <Carbon/Carbon.h>
#endif
#include "PIFilter.h"
#include <array>
#include <cstdint>
#include <iostream>

extern "C" void PluginMain(int16, FilterRecord*, intptr_t*, int16*);

template<class T> bool exercise() {
    BigDocumentStruct doc{};
    doc.filterRect32 = {2,3,11,12};
    FilterRecord f{};
    f.bigDocumentData=&doc;
    f.depth=sizeof(T)*8; f.planes=3;
    f.imageMode=sizeof(T)==1 ? plugInModeRGBColor : plugInModeRGB48;
    f.haveMask=true;
    std::array<T,9*30> input{}, output{};
    std::array<uint8_t,9*10> mask{};
    for(size_t i=0;i<input.size();++i) input[i]=(100+(i*7)%19)*(sizeof(T)==1?1:100);
    output.fill(17); mask.fill(255);
    for(int y=0;y<9;y++) mask[y*10]=0;
    f.inData=input.data(); f.outData=output.data(); f.maskData=mask.data();
    f.inRowBytes=f.outRowBytes=30*sizeof(T); f.maskRowBytes=10;
    int16 result=0;
    PluginMain(filterSelectorStart,&f,nullptr,&result);
    if(result || f.autoMask || doc.inRect32.left!=3 || doc.maskRect32.top!=2) return false;
    PluginMain(filterSelectorContinue,&f,nullptr,&result);
    if(result || doc.outRect32.right) return false;
    bool changed=false;
    for(int y=0;y<9;y++) for(int x=0;x<30;x++){
        int i=y*30+x;
        if(x<3 && output[i]!=input[i]) return false;
        if(x>=27 && output[i]!=17) return false;
        if(x>=3 && x<27 && output[i]!=input[i]) changed=true;
    }
    output.fill(17); f.maskData=nullptr;
    PluginMain(filterSelectorContinue,&f,nullptr,&result);
    for(T value:output) if(value!=17) return false;
    return changed && result!=0;
}
int main(){
    if(!exercise<uint8_t>() || !exercise<uint16_t>()) return 1;
    std::cout<<"SDK record / Rust RGB8 and RGB16 selection, stride and error tests passed\n";
}

#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#define TOUCHX_EXPORT __declspec(dllexport)
#else
#include <Carbon/Carbon.h>
#define TOUCHX_EXPORT __attribute__((visibility("default")))
#endif
#include "PIFilter.h"
#include "touchx_platform_gpu.hpp"

namespace {
template<class T>
int16 render(FilterRecord& f, unsigned w, unsigned h) {
    const int sample = sizeof(T);
    const int row = int(w) * 3 * sample;
    if (!f.inData || !f.outData || f.inRowBytes < row || f.outRowBytes < row ||
        f.inRowBytes % sample || f.outRowBytes % sample ||
        (f.inColumnBytes && f.inColumnBytes != 3*sample) ||
        (f.outColumnBytes && f.outColumnBytes != 3*sample) ||
        (f.inPlaneBytes && f.inPlaneBytes != sample) ||
        (f.outPlaneBytes && f.outPlaneBytes != sample) ||
        (f.haveMask && (!f.maskData || f.maskRowBytes < int(w)))) return filterBadParameters;
    if (f.abortProc && f.abortProc()) return -128;
    std::vector<uint8_t> unrestricted;
    if (!f.haveMask) unrestricted.assign(size_t(w)*h, 255);
    const auto* mask = f.haveMask ? static_cast<const uint8_t*>(f.maskData) : unrestricted.data();
    const size_t ms = f.haveMask ? size_t(f.maskRowBytes) : w;
    const size_t is = f.inRowBytes/sample, os = f.outRowBytes/sample;
    const auto span = [h](size_t stride,size_t last){ return (h-1)*stride+last; };
    touchx_full_settings settings{};
    settings.texture = {55,80,60,40,3,75};
    settings.spot_scale = 4;
    touchx::Engine engine{touchx_render_full_parallel_u8,touchx_render_full_parallel_u16};
    const auto gpu = touchx::platform_gpu();
    auto result = touchx::render<T>(engine,
        {static_cast<const T*>(f.inData),span(is,w*3),is},
        {static_cast<T*>(f.outData),span(os,w*3),os},
        {mask,span(ms,w),ms},w,h,3,
        sample==1 ? touchx::Encoding::full_range : touchx::Encoding::legacy_15_plus_one,
        settings,touchx::Backend::automatic,0,&gpu);
    return result.status==touchx::Status::ok ? 0 : filterBadParameters;
}

int16 process(int16 selector, FilterRecord& f) {
    if (selector == filterSelectorParameters || selector == filterSelectorFinish) return 0;
    if (selector == filterSelectorPrepare) { f.bufferSpace = 0; return 0; }
    if (selector != filterSelectorStart && selector != filterSelectorContinue) return filterBadParameters;
    auto* doc = f.bigDocumentData;
    if (!doc || f.planes < 3 || f.isFloating ||
        !((f.imageMode==plugInModeRGBColor && f.depth==8) ||
          ((f.imageMode==plugInModeRGB48 || f.imageMode==plugInModeRGBColor) && f.depth==16)))
        return filterBadMode;
    doc->PluginUsing32BitCoordinates = 1;
    const auto rect = doc->filterRect32;
    const int64_t w = int64_t(rect.right)-rect.left, h = int64_t(rect.bottom)-rect.top;
    if (w <= 0 || h <= 0 || w > 24000000 || h > 24000000 || w*h > 24000000) return filterBadParameters;
    if (selector == filterSelectorStart) {
        f.inLoPlane = f.outLoPlane = 0;
        f.inHiPlane = f.outHiPlane = 2;
        f.autoMask = false; // Rust applies the supplied coverage once.
        doc->inRect32 = doc->outRect32 = rect;
        doc->maskRect32 = f.haveMask ? rect : VRect{};
        return 0;
    }
    const int16 status = f.depth == 8 ? render<uint8_t>(f,w,h) : render<uint16_t>(f,w,h);
    doc->inRect32 = doc->outRect32 = doc->maskRect32 = {};
    return status;
}
}

extern "C" TOUCHX_EXPORT void PluginMain(int16 selector, FilterRecord* record, intptr_t*, int16* result) {
    if (!result) return;
    if (selector == filterSelectorAbout) { *result = 0; return; }
    try { *result = record ? process(selector,*record) : filterBadParameters; }
    catch (const std::bad_alloc&) { *result = -108; }
    catch (...) { *result = filterBadParameters; }
}

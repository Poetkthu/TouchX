#pragma once
#include <cstdint>
#include <vector>
#include <functional>
namespace touchx {
struct Image { int width=0,height=0,channels=0; std::vector<std::uint8_t> pixels; };
struct Settings { int strength=35,detail=70,radius=2; bool skinOnly=true; };
// RGB/RGBA 8-bit; alpha unchanged. Color heuristic, not semantic segmentation.
Image retouch(const Image&, Settings, const std::function<bool()>& cancelled={});
}

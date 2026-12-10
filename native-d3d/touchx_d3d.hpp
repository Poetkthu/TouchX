#pragma once
#include "touchx_core.h"
#include <cstddef>
#include <cstdint>
namespace touchx::d3d {
enum class Device { hardware, warp_test };
enum class Status { ok, invalid, unavailable, shader_error, execution_error, allocation_error };
constexpr uint32_t max_pixels=4000000;
bool available(Device device) noexcept;
// Packed RGB/RGBA, full range. Caller guarantees live buffers and no concurrent mutation.
// Output untouched on failure; WARP is software and never a hardware GPU result.
Status render8(const uint8_t*,size_t,uint8_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings&,Device) noexcept;
Status render16(const uint16_t*,size_t,uint16_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings&,Device) noexcept;
}

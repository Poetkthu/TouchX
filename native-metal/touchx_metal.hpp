#pragma once
#include "touchx_core.h"
#include <cstddef>
#include <cstdint>
// Experimental Apple unified-memory Metal texture-only backend.
// Packed native-endian RGB/RGBA, full-range 8/16 bit, explicit mask.
// Caller guarantees live buffers, valid lengths, no concurrent mutation.
// All nonzero statuses leave destination unchanged.
namespace touchx::metal {
enum class Status { ok=0, invalid=1, unavailable=2, shader_error=3, execution_error=4, allocation_error=5 };
bool available() noexcept;
Status render8(const uint8_t*,size_t,uint8_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings&) noexcept;
Status render16(const uint16_t*,size_t,uint16_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings&) noexcept;
}

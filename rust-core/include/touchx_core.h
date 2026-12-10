#ifndef TOUCHX_CORE_H
#define TOUCHX_CORE_H
#include <stddef.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef struct touchx_settings {
 uint32_t smoothing, fine_retention, medium_retention, coarse_retention, radius, amount;
} touchx_settings;
/* Legacy ABI v1 symbols retained for native C/C++ clients; prefer v2 below. Packed RGB/RGBA; full-range 16-bit; explicit 8-bit mask.
   Lengths count elements, not bytes. Caller owns valid initialized buffers.
   Output must be disjoint and exclusively writable. Synchronous; discard
   output on nonzero status. 0 OK, 1 invalid, 2 cancelled, 3 panic.
   This is not the Adobe SDK adapter. */
uint32_t touchx_abi_version(void);
int32_t touchx_render_u8(const uint8_t*,size_t,uint8_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,touchx_settings);
int32_t touchx_render_u16(const uint16_t*,size_t,uint16_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,touchx_settings);
/* ABI v2: pointer-based settings, size is sizeof(touchx_settings).
   Settings must not alias output. All pointer lifetimes are caller-owned. */
uint32_t touchx_settings_size(void);
int32_t touchx_render_u8_v2(const uint8_t*,size_t,uint8_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings*,uint32_t);
int32_t touchx_render_u16_v2(const uint16_t*,size_t,uint16_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_settings*,uint32_t);
/* Full pipeline extension, old ABI symbols unchanged. Same pointer contracts. */
typedef struct touchx_full_settings {
 touchx_settings texture;
 uint32_t even, red, yellow;
 int32_t hue, saturation, contrast, shadows, highlights, light;
 uint32_t spot, local_shadow, spot_scale, warm_mask;
} touchx_full_settings;
uint32_t touchx_full_settings_size(void);
int32_t touchx_render_full_u8(const uint8_t*,size_t,uint8_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_full_settings*,uint32_t);
int32_t touchx_render_full_u16(const uint16_t*,size_t,uint16_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_full_settings*,uint32_t);
/* Parallel extension: same buffer contract; workers 0 auto, 1 serial, 2..32 upper bound. */
int32_t touchx_render_full_parallel_u8(const uint8_t*,size_t,uint8_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_full_settings*,uint32_t,uint32_t);
int32_t touchx_render_full_parallel_u16(const uint16_t*,size_t,uint16_t*,size_t,const uint8_t*,size_t,uint32_t,uint32_t,uint32_t,const touchx_full_settings*,uint32_t,uint32_t);
#ifdef __cplusplus
}
#endif
#endif

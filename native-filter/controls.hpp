#pragma once
#include <cstdint>

struct Controls {
    uint32_t format = 1;
    int32_t preset = 0;
    int32_t amount = 75;
};
bool edit_controls(Controls& controls);

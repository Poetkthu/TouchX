# TouchX development preview — known limitations and Burmese quick start

This document prepares M4 documentation without declaring M4 accepted or changing version gates. See [release plan](V1-PLAN.md), [external blockers](V1-BLOCKERS.md), [host checklist](V1-HOST-QA.md), and [mask QA](V1-MASK-QA.md).

## Known limitations

- Photoshop 25+ Windows x64 and Apple Silicon are intended targets. Automated SDK harnesses and simulated UXP tests do not establish interactive Photoshop acceptance, including undo, cancel, selection restoration and RGB16 behavior.
- Windows EXE is unsigned; macOS PKG/DMG is not Developer ID signed or notarized. CCX has no verified publisher signing. Do not disable system-wide security protections.
- Offline semantic masks can miss small, occluded or rotated faces and may include unwanted areas. Inspect and refine the mask before applying; an empty mask must not be treated as a full-image selection.
- Native GPU acceleration is limited to the texture path; other processing remains CPU. Software WARP is not physical GPU evidence. Full platform parity and visible fallback acceptance remain pending.
- Use a disposable copy of an opaque RGB raster portrait first. The panel is the primary workflow; the native Filter menu entry is separate. No claim of Smart Filter support or complete host compatibility.
- Download artifacts from a successful [native installer workflow](https://github.com/Poetkthu/TouchX/actions/workflows/native-filter.yml) for the exact candidate commit. Verify the included payload checksums. CI archives may expire; a passing historical run does not verify a later commit.

## မြန်မာဘာသာ အသုံးပြုနည်း

1. Photoshop ကိုပိတ်ပြီး CI မှ သက်ဆိုင်ရာ Windows x64 သို့မဟုတ် Apple Silicon package ကို download ရယူပါ။ ZIP ဖြည်ပြီး ပါဝင်သော SHA-256 checksum manifest နှင့် စစ်ဆေးပါ။
2. Windows တွင် EXE၊ macOS တွင် DMG အတွင်းရှိ PKG ကို အသုံးပြုပါ။ CCX ကို Adobe Creative Cloud ၏ ခွင့်ပြုထားသော local installation နည်းလမ်းဖြင့် ထည့်သွင်းပါ။ Security protection များကို စနစ်တစ်ခုလုံးအတွက် မပိတ်ပါနှင့်။
3. Photoshop 25+ တွင် စမ်းသပ်ရန် portrait မိတ္တူတစ်ခု ဖွင့်ပါ။ Plugins → TouchX → TouchX Local Retouch ကို ဖွင့်ပြီး Load လုပ်ပါ။
4. PGM mask သို့မဟုတ် သက်ဆိုင်ရာ selection ကို ထည့်သွင်းပါ။ မျက်လုံး၊ နှုတ်ခမ်း၊ ဆံပင်နှင့် နောက်ခံတို့ မလိုအပ်ဘဲ ပြောင်းလဲခြင်းမရှိစေရန် mask နှင့် Split preview ကို စစ်ဆေးပါ။
5. Apply as new layer ကို အသုံးပြုပြီး မူလ layer နှင့် selection မပျက်စီးကြောင်း စစ်ဆေးပါ။ အမှားရှိပါက မူလဖိုင်ကို overwrite မလုပ်ပါနှင့်။

ဤ build သည် development preview ဖြစ်သည်။ Real Photoshop host QA နှင့် publisher signing အတည်ပြုချက် မပြည့်စုံသေးပါ။ v1 stable မဟုတ်ပါ။

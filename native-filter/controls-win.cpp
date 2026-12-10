#include <initializer_list>
#define NOMINMAX
#include <windows.h>
#include "controls.hpp"

namespace {
INT_PTR CALLBACK dialog(HWND window, UINT msg, WPARAM wp, LPARAM lp) {
    if (msg == WM_INITDIALOG) {
        auto* c = reinterpret_cast<Controls*>(lp);
        SetWindowLongPtrW(window,DWLP_USER,lp);
        HWND list=GetDlgItem(window,101);
        for (const wchar_t* label : {L"Natural texture", L"Even skin tone", L"Local spot contrast"})
            SendMessageW(list,CB_ADDSTRING,0,reinterpret_cast<LPARAM>(label));
        SendMessageW(list,CB_SETCURSEL,c->preset,0);
        SetDlgItemInt(window,102,c->amount,FALSE);
        return TRUE;
    }
    if (msg == WM_COMMAND && LOWORD(wp) == IDOK) {
        BOOL valid=FALSE;
        UINT amount=GetDlgItemInt(window,102,&valid,FALSE);
        if (!valid || amount>100) { SetFocus(GetDlgItem(window,102)); return TRUE; }
        auto* c=reinterpret_cast<Controls*>(GetWindowLongPtrW(window,DWLP_USER));
        c->amount=int(amount); c->preset=int(SendDlgItemMessageW(window,101,CB_GETCURSEL,0,0));
        EndDialog(window,IDOK); return TRUE;
    }
    if (msg==WM_CLOSE || (msg==WM_COMMAND && LOWORD(wp)==IDCANCEL)) {
        EndDialog(window,IDCANCEL); return TRUE;
    }
    return FALSE;
}
}
bool edit_controls(Controls& c) {
    HMODULE module=nullptr;
    if(!GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
        reinterpret_cast<LPCWSTR>(&edit_controls),&module)) return false;
    return DialogBoxParamW(module,MAKEINTRESOURCEW(1800),GetActiveWindow(),dialog,reinterpret_cast<LPARAM>(&c)) == IDOK;
}

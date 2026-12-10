#import <AppKit/AppKit.h>
#include "controls.hpp"

bool edit_controls(Controls& c) {
    @autoreleasepool {
        NSAlert *alert = [NSAlert new];
        alert.messageText = @"TouchX Retouch";
        NSView *view = [[NSView alloc] initWithFrame:NSMakeRect(0,0,280,70)];
        NSTextField *presetLabel = [NSTextField labelWithString:@"Preset"];
        presetLabel.frame = NSMakeRect(0,43,78,20);
        [view addSubview:presetLabel];
        NSPopUpButton *presets = [[NSPopUpButton alloc] initWithFrame:NSMakeRect(80,39,195,26) pullsDown:NO];
        [presets addItemsWithTitles:@[@"Natural texture",@"Even skin tone",@"Local spot contrast"]];
        [presets selectItemAtIndex:c.preset];
        [view addSubview:presets];
        NSTextField *label = [NSTextField labelWithString:@"Amount (%)"];
        label.frame = NSMakeRect(0,10,80,20);
        [view addSubview:label];
        NSSlider *slider = [NSSlider sliderWithValue:c.amount minValue:0 maxValue:100 target:nil action:nil];
        slider.frame = NSMakeRect(80,10,195,20);
        [view addSubview:slider];
        alert.accessoryView = view;
        [alert addButtonWithTitle:@"Apply"]; [alert addButtonWithTitle:@"Cancel"];
        if ([alert runModal] != NSAlertFirstButtonReturn) return false;
        c.preset = int(presets.indexOfSelectedItem);
        c.amount = int(slider.integerValue);
        return true;
    }
}

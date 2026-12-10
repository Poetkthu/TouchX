"""End-to-end mask editing with generated local fixtures."""
import os
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import expect, sync_playwright


def run(folder):
    source = np.tile(np.arange(128, dtype=np.uint8), (80, 1))
    mask = folder / "mask.png"
    reference = folder / "ref.png"
    Image.fromarray(source).save(mask)
    Image.new("RGB", (128, 80), (150, 100, 80)).save(reference)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("TOUCHX_CHROMIUM"))
        page = browser.new_page(viewport={"width": 900, "height": 620})
        page.goto(Path(__file__).with_name("index.html").as_uri())
        page.locator("#open").set_input_files(mask)
        expect(page.locator("#status")).to_contain_text("128 × 80")
        page.locator("#reference").set_input_files(reference)
        expect(page.locator("#photo")).to_be_visible()
        expect(page.locator("#overlay")).to_be_checked()

        def exported():
            with page.expect_download() as download:
                page.locator("#save").click()
            path = folder / download.value.suggested_filename
            download.value.save_as(path)
            with Image.open(path) as image:
                assert image.mode == "L"
                return np.asarray(image).copy()

        np.testing.assert_array_equal(exported(), source)
        box = page.locator("canvas").bounding_box()
        def at(x, y):
            return box["x"] + x * box["width"]/128, box["y"] + y * box["height"]/80

        page.mouse.move(*at(30, 30))
        page.mouse.down()
        page.mouse.move(*at(70, 30), steps=4)
        page.mouse.up()
        edited = exported()
        assert np.all(edited[30, 30:71] == 0)
        assert np.all(edited <= source)
        np.testing.assert_array_equal(edited[60:], source[60:])
        page.locator("#undo").click()
        np.testing.assert_array_equal(exported(), source)
        page.locator("#mode").select_option("white")
        page.mouse.click(*at(40, 40))
        edited = exported()
        page.locator("#format").select_option("pgm")
        np.testing.assert_array_equal(exported(), edited)
        assert (folder / "mask-edited.pgm").read_bytes() == b"P5\n128 80\n255\n" + edited.tobytes()
        assert edited[40, 40] == 255
        assert np.all(edited >= source)
        page.locator("#open").set_input_files(reference)
        expect(page.locator("#status")).to_contain_text("8-bit grayscale")
        np.testing.assert_array_equal(exported(), edited)
        page.locator("#open").set_input_files(folder / "mask-edited.pgm")
        expect(page.locator("#status")).to_contain_text("128 × 80")
        page.locator("#format").select_option("png")
        np.testing.assert_array_equal(exported(), edited)
        with Image.open(mask) as image:
            np.testing.assert_array_equal(image, source)
        browser.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        run(Path(directory))
    print("Offline brush import, overlay, protect, include, undo and grayscale export passed.")

import unittest
import numpy as np
from PIL import Image, ImageFilter
from refine_mask import refine
class RefineTests(unittest.TestCase):
    def test_identity(self):
        a=np.arange(256,dtype=np.uint8).reshape(16,16)
        np.testing.assert_array_equal(refine(Image.fromarray(a)),a)
    def test_protect_selection(self):
        a=Image.new("L",(3,1),255)
        p=Image.fromarray(np.array([[255,128,0]],np.uint8))
        s=Image.fromarray(np.array([[255,128,0]],np.uint8))
        self.assertEqual(np.asarray(refine(a,p,s)).tolist(),[[0,64,0]])
    def test_no_leak(self):
        a=np.zeros((64,64),np.uint8);a[8:56,8:56]=255;a[28:36,28:36]=0
        for inset in (0,2,8):
            for feather in (0,2,8):
                r=np.asarray(refine(Image.fromarray(a),inset=inset,feather=feather))
                self.assertTrue(np.all(r<=a));self.assertTrue(np.all(r[a==0]==0))
                self.assertGreater(r[18,18], 0)
                if inset == 8 and feather == 0:
                    self.assertEqual(r[20,20], 0)
    def test_inset(self):
        a=np.zeros((32,32),np.uint8);a[8:24,8:24]=255
        r=np.asarray(refine(Image.fromarray(a),inset=2))
        self.assertEqual(np.count_nonzero(r),144)
    def test_inset_matches_reference(self):
        rng = np.random.default_rng(79)
        for size in ((53, 41), (1, 19), (7, 1), (1, 1)):
            source = Image.fromarray(rng.integers(0, 256, size, dtype=np.uint8))
            for radius in range(1, 17):
                with self.subTest(size=size, radius=radius):
                    expected = source.filter(ImageFilter.MinFilter(radius * 2 + 1))
                    np.testing.assert_array_equal(refine(source, inset=radius), expected)

    def test_invalid(self):
        a=Image.new("L",(8,8))
        for kw in ({"inset":-1},{"feather":17},{"protect":Image.new("RGB",(8,8))},{"selection":Image.new("L",(9,8))}):
            with self.assertRaises(ValueError):refine(a,**kw)
if __name__=="__main__":unittest.main(verbosity=2)

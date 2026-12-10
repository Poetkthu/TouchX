import hashlib
import tempfile
import unittest
from pathlib import Path
import numpy as np
from PIL import Image
import onnx
from onnx import helper, TensorProto
from mask_adapter import config, preprocess, to_mask, inference

def cfg():
    return {"sha256":"0"*64,"input_size":[16,16],"classes":["background","skin","protected"],"skin_ids":[1],"mean":[0,0,0],"std":[1,1,1],"threshold":0.8,"license_note":"Synthetic test fixture only"}

class MaskTests(unittest.TestCase):
    def test_exclusion_and_resize(self):
        z=np.array([[[[10,0],[0,0]],[[0,10],[10,0]],[[0,0],[0,10]]]],dtype=np.float32)
        m=np.asarray(to_mask(z,config(cfg()),(4,4)))
        self.assertTrue(np.all(m[:2,:2]==0) and np.all(m[2:,2:]==0))
        self.assertTrue(np.all(m[:2,2:]==255) and np.all(m[2:,:2]==255))
    def test_uncertain(self):
        self.assertEqual(np.count_nonzero(np.asarray(to_mask(np.zeros((1,3,2,2),np.float32),cfg(),(4,4)))),0)
    def test_selection_intersection(self):
        z=np.array([[[[0]],[[10]],[[0]]]],np.float32)
        m=np.asarray(to_mask(z,cfg(),(3,1),Image.fromarray(np.array([[0,128,255]],np.uint8))))
        self.assertEqual(m.tolist(),[[0,128,255]])
    def test_bad_logits(self):
        for z in [np.zeros((3,2,2),np.float32),np.zeros((1,2,2,2),np.float32),np.full((1,3,2,2),np.nan,np.float32),np.zeros((1,3,2,2),np.float64)]:
            with self.assertRaises(ValueError): to_mask(z,cfg(),(2,2))
    def test_bad_manifest(self):
        for patch in [{"skin_ids":[0,1,2]},{"skin_ids":[1,1]},{"threshold":0.2},{"std":[1,0,1]},{"sha256":"x"*64},{"input_size":[0,16]}]:
            with self.assertRaises(ValueError): config({**cfg(),**patch})
    def test_bad_image(self):
        with self.assertRaises(ValueError): preprocess(Image.new("RGBA",(16,16)),cfg())
        z=np.zeros((1,3,2,2),np.float32)
        with self.assertRaises(ValueError): to_mask(z,cfg(),(3,3),Image.new("L",(2,2)))
    def test_real_onnx_runtime_synthetic_only(self):
        # Identity graph on RGB channels as synthetic logits, not a face model.
        x=helper.make_tensor_value_info("input",TensorProto.FLOAT,[1,3,16,16])
        y=helper.make_tensor_value_info("output",TensorProto.FLOAT,[1,3,16,16])
        graph=helper.make_graph([helper.make_node("Identity",["input"],["output"])],"test",[x],[y])
        model=helper.make_model(graph,opset_imports=[helper.make_opsetid("",13)],ir_version=8)
        blob=model.SerializeToString()
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"synthetic.onnx";path.write_bytes(blob)
            c=config({**cfg(),"sha256":hashlib.sha256(blob).hexdigest(),"std":[0.01]*3})
            arr=np.zeros((16,16,3),np.uint8)
            arr[:,:8,1]=255;arr[:,8:,2]=255
            img=Image.fromarray(arr)
            logits=inference(path,c,img)
            np.testing.assert_array_equal(logits,preprocess(img,c))
            mask=np.asarray(to_mask(logits,c,img.size))
            self.assertTrue(np.all(mask[:,:8]==255) and np.all(mask[:,8:]==0))
            with self.assertRaises(ValueError): inference(path,{**c,"sha256":"0"*64},img)

if __name__=="__main__":
    unittest.main(verbosity=2)

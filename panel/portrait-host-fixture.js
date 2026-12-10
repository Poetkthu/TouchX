// Photoshop API double for a single full-resolution, opaque RGB8 document.
function portraitHost(width, height, source) {
  const bounds = {left:0, top:0, right:width, bottom:height};
  const layer = {id:5, name:'Portrait', boundsNoEffects:bounds, kind:'normal',
    visible:true, opacity:100, fillOpacity:100, blendMode:'normal'};
  let mask, modal = false, nextID = 6;
  const state = {previews:0, writes:0, commits:0};
  const selection = {bounds:null, async deselect() { this.bounds = null; mask = null; }};
  const doc = {id:1, width, height, activeLayers:[layer], selection, activeHistoryState:{id:1},
    bitsPerChannel:8, mode:'RGB', colorProfileName:'sRGB IEC61966-2.1',
    async createLayer() {
      const output = {...layer, id:nextID++, name:'TouchX Retouch', async move() {}};
      this.activeLayers = [output];
      return output;
    }};
  function imageData(data, options) {
    return {...options, data, getData:async () => data, dispose() {}};
  }
  const ps = {
    app:{activeDocument:doc, documents:[doc]},
    constants:{BitsPerChannelType:{EIGHT:8}, DocumentMode:{RGB:'RGB'},
      LayerKind:{NORMAL:'normal'}, BlendMode:{NORMAL:'normal'}, ElementPlacement:{PLACEBEFORE:'before'}},
    action:{batchPlay:async () => [{}]},
    core:{async executeAsModal(action) {
      modal = true;
      try {
        return await action({hostControl:{
          suspendHistory:async () => 1,
          resumeHistory:async (_id, commit) => {if (commit) state.commits++;}
        }});
      } finally { modal = false; }
    }},
    imaging:{
      createImageDataFromBuffer:async (data, options) => imageData(data, options),
      async putSelection({documentID, imageData, replace}) {
        if (!modal || !replace || documentID !== doc.id) throw Error('Unexpected selection write');
        mask = imageData.data.slice();
        selection.bounds = bounds;
      },
      getSelection:async () => ({sourceBounds:bounds, imageData:imageData(mask,{width,height,components:1})}),
      async getPixels(options) {
        if (options.layerID !== layer.id) throw Error('Expected the original portrait layer');
        return {sourceBounds:bounds, imageData:imageData(source,{width,height,components:3})};
      },
      async putPixels({layerID, imageData, replace}) {
        if (!modal || !replace || layerID === layer.id || layerID !== doc.activeLayers[0].id || mask)
          throw Error('Expected an unmasked write to the output layer');
        state.output = imageData.data.slice();
        state.writes++;
      },
      async encodeImageData({imageData}) {
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d'), rgba = ctx.createImageData(width,height);
        for (let i = 0; i < width*height; i++) {
          rgba.data.set(imageData.data.subarray(3*i,3*i+3),4*i); rgba.data[4*i+3]=255;
        }
        ctx.putImageData(rgba,0,0);
        state.preview = imageData.data.slice();
        state.previews++;
        return canvas.toDataURL('image/jpeg',0.94).split(',')[1];
      }
    }
  };
  state.selectOriginal = () => {doc.activeLayers=[layer];};
  state.selection = () => mask;
  state.source = source;
  return {ps,state};
}

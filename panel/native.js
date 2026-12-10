async function openNativeFilter() {
  const ps = require("photoshop");
  if (!ps.app.documents.length) throw Error("Open a portrait first.");
  const [info] = await ps.action.batchPlay([{
    _obj:"get", _target:[{_property:"menuBarInfo"},{_ref:"application",_enum:"ordinal",_value:"targetEnum"}]
  }], {});
  function lookup(item) {
    if (item.title === "TouchX") {
      const filter = (item.submenu || []).find(entry => entry.title === "TouchX Natural");
      if (filter && Number.isInteger(filter.command)) return filter.command;
    }
    for (const child of item.submenu || []) {
      const command = lookup(child);
      if (command !== undefined) return command;
    }
  }
  const commandID = info.menuBarInfo && lookup(info.menuBarInfo);
  if (!Number.isInteger(commandID)) throw Error("Install TouchX Natural and restart Photoshop.");
  await ps.core.performMenuCommand({commandID});
}
$('nativeFilter').addEventListener('click',async()=>{
  if (job || rendering) return;
  job=true; generation++; clearTimeout(timer); controls();
  try {
    await openNativeFilter();
    loaded=null; showEmpty(); $('source').textContent='Reload the layer to preview'; status('Native command finished.');
  } catch(e) { status(e.message || String(e)); }
  finally { job=false; controls(); }
});

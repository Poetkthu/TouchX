
$('importMask').addEventListener('click', async () => {
  if (job) return;
  job = true;
  stopped = false;
  generation++;
  clearTimeout(timer);
  controls();
  const previous = $('status').textContent;
  status('Choose a TouchX selection (.pgm)…');
  let imported = false;
  try {
    const { core } = require('photoshop');
    const loadMask = require('./import-mask');
    imported = await loadMask(
      action => core.executeAsModal(action, {commandName: 'Import TouchX mask'}),
      () => stopped
    );
    if (!imported) status(previous);
  } catch (error) {
    status(error.message || String(error));
  } finally {
    job = false;
    controls();
  }
  if (imported) {
    mode = 'mask';
    await load('fit', false);
  }
});

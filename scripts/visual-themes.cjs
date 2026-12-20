// Layout checks start with Original because later passes reuse the first pass's fixtures.
async function visualThemes(args = process.argv) {
  const flags = args.filter(
    arg => ['--default-only', '--rosewater', '--theme'].includes(arg) || arg.startsWith('--theme=')
  );
  if (flags.length > 1) throw Error('Choose one visual theme option.');
  const [flag] = flags;
  if (!flag || flag === '--default-only') return ['default'];
  const id = flag === '--rosewater' ? 'pastel-rose' : flag.slice('--theme='.length);
  const { defaultThemes } = await import('../public/definitions.js');
  if (!defaultThemes.some(theme => theme.id === id))
    throw Error('Use --theme= with one of: ' + defaultThemes.map(theme => theme.id).join(', '));
  return id === 'default' ? ['default'] : ['default', id];
}

async function applyVisualTheme(win, theme) {
  const selector = JSON.stringify(`[data-action="apply-theme"][data-id="${theme}"]`);
  await win.webContents.executeJavaScript(`document.querySelector(${selector}).click()`);
  for (let i = 0; i < 100; i++) {
    if ((await win.webContents.executeJavaScript('document.documentElement.dataset.theme')) === theme) return;
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  throw Error('Theme did not activate: ' + theme);
}

module.exports = { visualThemes, applyVisualTheme };

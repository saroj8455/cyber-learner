// Classic script, loaded in <head> so the theme is set before the first paint.
(function () {
  var theme;
  try { theme = localStorage.getItem('cl:theme'); } catch (e) { /* storage blocked */ }
  if (theme !== 'dark' && theme !== 'light') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = document.documentElement.dataset.bsTheme = theme;
})();

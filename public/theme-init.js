// Tema guardado antes de pintar para evitar el parpadeo (ver src/lib/theme.ts).
try {
  var t = localStorage.getItem('nysos/theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch (e) {}

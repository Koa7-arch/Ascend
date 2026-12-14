// Applies the saved theme before first paint to avoid a flash. Preference only — no personal data.
try {
  var t = localStorage.getItem('ascend.theme'), a = localStorage.getItem('ascend.accent');
  if (t) document.documentElement.dataset.theme = t;
  if (a) document.documentElement.dataset.accent = a;
} catch (e) { /* storage unavailable */ }

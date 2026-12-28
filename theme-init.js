// Theme before first paint: white unless the visitor chose dark or marauder. The choice is kept per device.
(function () {
  var t = 'light';
  try {
    var s = localStorage.getItem('parishkar_theme') || localStorage.getItem('kasa_theme');
    if (s === 'dark' || s === 'marauder') t = s;
  } catch (e) {}
  document.documentElement.setAttribute('data-theme', t);
})();

(function () {
  const menu = document.getElementById('mobile-menu');
  const openers = document.querySelectorAll('[data-menu-open]');
  const closers = document.querySelectorAll('[data-menu-close]');

  function openMenu() {
    if (!menu) return;
    menu.classList.add('open');
    menu.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    if (!menu) return;
    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  openers.forEach((el) => el.addEventListener('click', openMenu));
  closers.forEach((el) => el.addEventListener('click', closeMenu));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });
})();

'use strict';

const siteHeader = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');

if (siteHeader && menuToggle) {
  const closeMenu = () => {
    siteHeader.classList.remove('is-menu-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
  };

  menuToggle.addEventListener('click', () => {
    const isOpen = siteHeader.classList.toggle('is-menu-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
  });

  siteHeader.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeMenu();
      menuToggle.focus();
    }
  });

  siteHeader.querySelectorAll('.site-nav a').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  window.matchMedia('(min-width: 761px)').addEventListener('change', closeMenu);
}

const backToTop = document.createElement('button');
backToTop.className = 'back-to-top';
backToTop.type = 'button';
backToTop.setAttribute('aria-label', 'Наверх');
backToTop.title = 'Наверх';
backToTop.textContent = '↑';
backToTop.hidden = true;
document.body.append(backToTop);

const updateBackToTop = () => {
  backToTop.hidden = window.scrollY < 400;
};

window.addEventListener('scroll', updateBackToTop, { passive: true });
updateBackToTop();

backToTop.addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
});

const flexMovie = document.querySelector('.flex-movie');

if (flexMovie) {
  const changeMovieState = () => {
    flexMovie.classList.toggle('is-active');
    flexMovie.setAttribute('aria-pressed', String(flexMovie.classList.contains('is-active')));
  };

  flexMovie.addEventListener('click', changeMovieState);
  flexMovie.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      changeMovieState();
    }
  });
}

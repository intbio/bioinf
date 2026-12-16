const nav = document.querySelectorAll('.nav-link');
new IntersectionObserver(([entry]) => {
  nav[entry.isIntersecting ? 0 : 1].setAttribute('aria-current', 'location');
  nav[entry.isIntersecting ? 1 : 0].removeAttribute('aria-current');
}, { rootMargin: '-120px 0px 0px' }).observe(document.getElementById('course'));

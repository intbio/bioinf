const semesters = document.querySelector('.semesters');
const tabs = [...semesters.querySelectorAll('button')];

function selectTerm(id) {
  for (const tab of tabs) {
    const term = document.getElementById(tab.getAttribute('aria-controls'));
    const active = term.id === id;
    term.hidden = !active;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
  }
}

semesters.setAttribute('role', 'tablist');
for (const tab of tabs) {
  const term = document.getElementById(tab.getAttribute('aria-controls'));
  term.setAttribute('role', 'tabpanel');
  term.setAttribute('aria-labelledby', tab.id);
  tab.setAttribute('role', 'tab');
  tab.addEventListener('click', () => {
    selectTerm(term.id);
    // Возврат из презентации должен открывать тот же семестр.
    history.replaceState(null, '', '#' + term.id);
  });
}
semesters.addEventListener('keydown', event => {
  const index = tabs.indexOf(event.target);
  const next = {
    ArrowRight: (index + 1) % tabs.length,
    ArrowLeft: (index + tabs.length - 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  tabs[next].focus();
  tabs[next].click();
});
function followHash() {
  if (['#spring', '#autumn'].includes(location.hash)) selectTerm(location.hash.slice(1));
}
selectTerm('autumn');
followHash();
semesters.hidden = false;
window.addEventListener('hashchange', followHash);

const nav = document.querySelectorAll('.nav-link');
new IntersectionObserver(([entry]) => {
  nav[entry.isIntersecting ? 0 : 1].setAttribute('aria-current', 'location');
  nav[entry.isIntersecting ? 1 : 0].removeAttribute('aria-current');
}, { rootMargin: '-120px 0px 0px' }).observe(document.getElementById('course'));

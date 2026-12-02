/* Pinkwhale Dive System: Diver App shell. Hash routes, one module per screen. */
import * as home from './screens/home.js';

const ROUTES = {
  '': home
};

const view = document.getElementById('dvview');

async function show() {
  const key = location.hash.replace(/^#\/?/, '').split('/')[0];
  const screen = ROUTES[key] || home;
  try {
    await screen.render(view);
  } catch (e) {
    view.innerHTML = '<div class="dvwarn"><b>Something went wrong on this screen.</b> Your logbook is not affected. Please reload the page. <br><small>' +
      String(e && e.message ? e.message : e).replace(/[<>&]/g, '') + '</small></div>';
    console.error(e);
  }
}

addEventListener('hashchange', show);
show();

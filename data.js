/* =====================================================================
   Everything you'd edit lives here: links, words on the pad, projects.
   Projects, Short links and view counts come from Tiny_Workers_Portfolio/data.js
   (views read from youtube.com/@Ravi_Paribrajak on 30 Nov 2026).
   ===================================================================== */
window.SITE = {
  name: 'Ravi Paribrajak',
  handle: '@Ravi_Paribrajak',
  youtube: 'https://www.youtube.com/@Ravi_Paribrajak',
  // When your code site is live, put its URL here. Until then "Get the code" opens the channel,
  // where the link sits under every Short.
  codeUrl: '',
  wallMeta: '8 builds · 990K+ views on Shorts',
  // the spiral pad: "I build …"
  padWords: ['Mac apps.', 'iPhone apps.', '3D websites.', 'browser games.', 'weird ideas.'],
};

const yt = id => `https://www.youtube.com/shorts/${id}`;

// tag colours borrowed from the Workbench (Portfolio-3) cards
const TAG = { web: '#a85e38', app: '#6d6489', game: '#2f5fb3', motion: '#587146' };

window.WORK = [
  { slug: 'self-building', title: 'Self-Building Portfolio', kind: 'Web · Motion', tag: TAG.motion,
    card: 'My portfolio, built live by a crew of cursors.', views: '464K', url: yt('o8c0Uh1O-1A'),
    poster: 'assets/media/self-building/poster.webp', preview: 'assets/media/self-building/preview.mp4', pos: '30% 50%' },
  { slug: 'silicon-atlas', title: 'Silicon Atlas', kind: 'Web 3D', tag: TAG.web,
    card: 'Zoom from a server rack to one silicon atom.', views: '1.4K', url: yt('PgHQjB3TPHM'),
    poster: 'assets/media/silicon-atlas/poster.webp', preview: 'assets/media/silicon-atlas/preview.mp4', pos: '50% 40%' },
  { slug: 'orion-arena', title: 'Orion Arena', kind: '3D seat picker', tag: TAG.web,
    card: 'Pick a seat in 3D and see your real view first.', views: '5.2K', url: yt('wwgPPDuKDGU'),
    poster: 'assets/media/orion-arena/poster.webp', preview: 'assets/media/orion-arena/preview.mp4', pos: '50% 35%' },
  { slug: 'face-id-mac', title: 'Face ID for Mac', kind: 'Mac app', tag: TAG.app,
    card: 'Unlock a MacBook with your face, notch and all.', views: '4.7K', url: yt('MX5mSfaUOqk'),
    poster: 'assets/media/face-id-mac/poster.webp', preview: 'assets/media/face-id-mac/preview.mp4', pos: '50% 45%' },
  { slug: 'idrop', title: 'iDrop', kind: 'iPhone + Mac', tag: TAG.app,
    card: 'Swipe a photo off your iPhone onto your Mac.', views: '3.9K', url: yt('rUDblkN2fKw'),
    poster: 'assets/media/idrop/poster.webp', pos: '72% 50%' },
  { slug: 'pawtrol', title: 'Pawtrol', kind: 'Mac app', tag: TAG.app,
    card: 'A desktop cat that swats Reels tabs closed.', views: '16K', url: yt('nwAGyixhEfY'),
    poster: 'assets/media/pawtrol/poster.webp', preview: 'assets/media/pawtrol/preview.mp4', pos: '50% 40%' },
  { slug: 'vice-city-browser', title: 'Vice City, in my browser', kind: 'Browser game', tag: TAG.game,
    card: 'A Vice City-style open world in a browser tab.', views: '2.4K', url: yt('pDplR7JojDU'),
    poster: 'assets/media/vice-city-browser/poster.webp', preview: 'assets/media/vice-city-browser/preview.mp4', pos: '50% 35%' },
  { slug: 'pomelo-3d-store', title: 'Pomelo', kind: '3D grocery store', tag: TAG.web,
    card: 'A 3D grocery store you push a cart through.', views: '5.4K', url: yt('kUSQ7fRUoAI'),
    poster: 'assets/media/pomelo-3d-store/poster.webp', pos: '50% 50%' },
];

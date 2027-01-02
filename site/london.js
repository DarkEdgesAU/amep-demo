// With #london in the address the page shows only three questions, for a talk. Before anything is drawn, so that the rest never flashes by.
const london = () => document.documentElement.classList.toggle('london', /^#london(-[1-3])?$/i.test(location.hash));
london();
addEventListener('hashchange', london);

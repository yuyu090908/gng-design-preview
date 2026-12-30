{
  const film = document.querySelector('.jewel-film video');
  if (film) {
    const syncCover = () => film.classList.toggle('show-film', !film.ended && (film.dataset.held || !film.paused) && film.readyState >= 2);
    for (const event of ['playing','pause','ended','error','emptied']) film.addEventListener(event,syncCover);
    syncCover();
  }
}

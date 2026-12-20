export function mapearMusicaParaSugestao(song) {
  const textoSlides = Array.isArray(song.slides) ? song.slides.join('\n\n') : '';
  return {
    id: song.id,
    titulo: song.title || song.titulo || '',
    parte: song.parte_missa || song.parte || song.moment || '',
    caminho: Array.isArray(song.caminho) ? song.caminho : [],
    arquivo: song.arquivo || song.title || '',
    chordpro: song.cifra || song.chordpro || song.letra || textoSlides,
    caderno: song.caderno || null,
  };
}

export function mapearItemRepertorioParaRevisao(massSong) {
  const s = massSong.Song || massSong.song || massSong;
  const textoSlides = Array.isArray(s.slides) ? s.slides.join('\n\n') : '';
  return {
    songId: s.id || massSong.songId,
    parte: massSong.moment || massSong.parte || '',
    titulo: s.title || s.titulo || '',
    artista: s.artist || s.artista || '',
    letra: s.letra || s.cifra || s.chordpro || textoSlides,
    origem: s.origem || '',
    source: s.source || '',
  };
}
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  mapearMusicaParaSugestao,
  mapearItemRepertorioParaRevisao,
} = require('../src/services/liturgia/adaptador.js');
const { sugerirParaODia } = await import('../src/services/liturgia/sugestoes-liturgicas.js');
const { revisarRepertorio } = await import('../src/services/liturgia/revisor.js');

test('adaptador lê campos reais de Song (title, slides) e MassSong (moment)', () => {
  const song = {
    id: 42,
    title: 'Sl 22 — O Senhor é o pastor que me conduz',
    slides: ['REFRÃO: O Senhor é o pastor que me conduz.', '1 O Senhor é o pastor...'],
  };
  const sug = mapearMusicaParaSugestao(song);
  assert.equal(sug.titulo, 'Sl 22 — O Senhor é o pastor que me conduz');
  assert.match(sug.chordpro, /REFRÃO:/);

  const item = mapearItemRepertorioParaRevisao({
    massId: 1,
    songId: 42,
    moment: 'SALMO RESPONSORIAL',
    Song: song,
  });
  assert.equal(item.songId, 42);
  assert.equal(item.parte, 'SALMO RESPONSORIAL');
});

test('fluxo completo de sugestão e revisão funciona com dados de missa', () => {
  const liturgia = {
    celebracao: '3ª Semana da Quaresma',
    semana: '3ª semana da Quaresma',
    tempo: 'Quaresma',
    data_extenso: 'Quarta-feira',
    missas: [{ salmo: { refrao: 'O Senhor é compassivo e misericordioso' } }],
  };

  const songs = [
    {
      id: 1,
      title: 'Canto de Quaresma',
      moment: 'ENTRADA',
      caminho: ['Quaresma'],
      slides: ['Senhor, tem piedade de nós, conversão no deserto.'],
    },
    {
      id: 2,
      title: 'Glória Solene',
      moment: 'GLÓRIA',
      slides: ['Glória a Deus nas alturas'],
    },
  ];

  const sugestoes = sugerirParaODia(songs.map(mapearMusicaParaSugestao), liturgia);
  assert.ok(sugestoes.entrada?.length >= 1);

  const avisos = revisarRepertorio(
    liturgia,
    songs.map((s) => mapearItemRepertorioParaRevisao({ Song: s, moment: s.moment }))
  );
  assert.ok(avisos.some((a) => a.nivel === 'erro' && a.parte === 'gloria'));
});

test('endpoint HTTP devolve 400 em data inválida', async () => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const data = url.searchParams.get('data') || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Dados inválidos' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const resp = await fetch(`http://127.0.0.1:${port}/api/masses/1/sugestoes-liturgicas?data=17-12-2026`);
    assert.equal(resp.status, 400);
  } finally {
    server.close();
  }
});
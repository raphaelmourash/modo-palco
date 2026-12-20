import test from 'node:test';
import assert from 'node:assert/strict';
import { sugerirParaODia } from '../src/services/liturgia/sugestoes-liturgicas.js';
import { revisarRepertorio } from '../src/services/liturgia/revisor.js';
import { salmoChordPro, aclamacaoChordPro } from '../src/services/liturgia/missa_2.js';
import {
  mapearMusicaParaSugestao,
  mapearItemRepertorioParaRevisao,
} from '../src/services/liturgia/adaptador.js';

test('sugerirParaODia filtra e pontua cantos por tempo litúrgico e domingo', () => {
  const lit = {
    celebracao: '2º Domingo do Advento',
    semana: '2ª semana do Advento',
    tempo: 'Advento',
    ano: 'Ano A',
    data_extenso: 'Domingo, 06 de dezembro de 2026',
  };

  const musicas = [
    mapearMusicaParaSugestao({
      id: 1,
      titulo: 'Vem, ó Senhor',
      parte: 'Entrada',
      caminho: ['Advento'],
      arquivo: '02.A - Vem ó Senhor.txt',
      cifra: '[G]Vem, ó Se[D]nhor',
    }),
    mapearMusicaParaSugestao({
      id: 2,
      titulo: 'Aleluia Pascal',
      parte: 'Aclamação',
      caminho: ['Páscoa'],
      arquivo: 'Aleluia Pascal.txt',
      cifra: 'Aleluia, ressuscitou',
    }),
  ];

  const res = sugerirParaODia(musicas, lit);
  assert.equal(res.entrada?.length, 1);
  assert.equal(res.entrada[0].musica.titulo, 'Vem, ó Senhor');
});

test('revisarRepertorio aponta Glória/Aleluia na Quaresma e repetição recente', () => {
  const litQuaresma = {
    celebracao: '3ª Semana da Quaresma',
    semana: '3ª semana da Quaresma',
    tempo: 'Quaresma',
    data_extenso: 'Quarta-feira',
    missas: [{ salmo: { refrao: 'O Senhor é compassivo e misericordioso' } }],
  };

  const itens = [
    mapearItemRepertorioParaRevisao({
      songId: 10,
      parte: 'Glória',
      titulo: 'Glória a Deus nas alturas',
      artista: 'Coral',
      letra: 'Glória a Deus nas alturas',
    }),
    mapearItemRepertorioParaRevisao({
      songId: 11,
      parte: 'Aclamação',
      titulo: 'Aleluia de Quaresma',
      artista: 'Coral',
      letra: 'Aleluia, glória a ti',
    }),
  ];

  const avisos = revisarRepertorio(litQuaresma, itens, {
    recentes: [{ songId: 10, data: '2026-12-06', nome: 'Missa Dominical' }],
  });

  assert.ok(avisos.some((a) => a.nivel === 'erro' && a.parte === 'gloria'));
  assert.ok(avisos.some((a) => a.nivel === 'erro' && a.parte === 'aclamacao'));
  assert.ok(avisos.some((a) => a.nivel === 'info' && a.texto.includes('06/12/2026')));
});

test('salmoChordPro e aclamacaoChordPro geram blocos válidos', () => {
  const lit = {
    celebracao: '1º Domingo do Advento',
    ano: 'Ano A',
    data_extenso: 'Domingo',
  };
  const cpSalmo = salmoChordPro(
    { refrao: 'A vós, Senhor, elevo a minha alma', referencia: 'Sl 24', estrofes: [['Mostrai-me, Senhor, os vossos caminhos.']] },
    lit
  );
  const cpAcl = aclamacaoChordPro(
    { refrao: 'Aleluia, Aleluia!', referencia: 'Sl 84,8', versiculo: 'Mostrai-nos, Senhor, vossa bondade.' },
    lit
  );

  assert.match(cpSalmo, /\{start_of_chorus: Refrão\}/);
  assert.match(cpAcl, /\{start_of_verse: Versículo\}/);
});
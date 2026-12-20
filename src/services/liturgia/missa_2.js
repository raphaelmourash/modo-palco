export function salmoChordPro(salmo, lit) {
  const linhas = [
    `{title: Salmo – ${salmo.refrao}}`,
    `{subtitle: ${salmo.referenciaCompleta || salmo.referencia}}`,
    `{comment: ${lit.celebracao}${lit.ano ? ', ' + lit.ano : ''} – ${lit.data_extenso}}`,
    '{source: Liturgia Diária – CNBB}',
    '',
    '{start_of_chorus: Refrão}',
    salmo.refrao,
    '{end_of_chorus}',
  ];
  if (salmo.refraoAlternativo) linhas.push('', `{comment: Ou: ${salmo.refraoAlternativo}}`);
  for (const estrofe of salmo.estrofes) linhas.push('', ...estrofe, '{chorus}');
  return linhas.join('\n') + '\n';
}

export function aclamacaoChordPro(acl, lit) {
  const linhas = [
    `{title: Aclamação – ${(acl.versiculo || '').split('\n')[0].slice(0, 60)}}`,
    `{subtitle: ${acl.referencia || ''}}`,
    `{comment: ${lit.celebracao} – ${lit.data_extenso}}`,
    '{source: Liturgia Diária – CNBB}',
    '',
    '{start_of_chorus: Refrão}',
    acl.refrao || 'Aleluia, Aleluia, Aleluia.',
    '{end_of_chorus}',
    '',
    '{start_of_verse: Versículo}',
    ...(acl.versiculo || '').split('\n'),
    '{end_of_verse}',
    '',
    '{chorus}',
  ];
  return linhas.join('\n') + '\n';
}
const { sequelize, Song, Mass, MassSong } = require("./models");

async function run() {
  await sequelize.sync();

  const [entrada] = await Song.findOrCreate({
    where: { title: "A vida pra quem acredita" },
    defaults: {
      defaultKey: "D",
      defaultCapo: 0,
      slides: [
`D
A vida pra quem acredita
não é passageira ilusão
Em      A7        D
E a morte se torna bendita
porque é nossa libertação`,
`D7        G
Nós cremos na vida eterna
Em        D
e na feliz Ressurreição
D         A7
Quando de volta a casa paterna
D    A7    D
com o Pai os Filhos se encontrarão`
      ]
    }
  });

  const [salmo] = await Song.findOrCreate({
    where: { title: "Sl 22 — O Senhor é o pastor que me conduz" },
    defaults: {
      defaultKey: "G",
      defaultCapo: 0,
      slides: [
`G     D/F#  Em  Em7
REFRÃO: O Senhor é o pastor que me conduz,
C/E       D
não me falta coisa alguma.`,
`C/E D Em Em7
1 O Senhor é o pastor que me conduz;
não me falta coisa alguma.
Pelos prados e campinas verdejantes
Am Em D G
ele me leva a descansar. R.`
      ]
    }
  });

  const [santo] = await Song.findOrCreate({
    where: { title: "O Senhor é Santo" },
    defaults: {
      defaultKey: "D",
      defaultCapo: 0,
      slides: [
`D        Bm      Em   A
1 Santo, Santo, Santo,
D       A/C#     Bm Bm/A
Senhor Deus do universo!
Em       G   A
O céu e a terra
D       A/C#   Bm
proclamam a vossa glória.
D    D/F#  Em  A  D
Hosana nas alturas!`,
`D        Bm      Em   A
2 Santo, Santo, Santo,
D        G           D   A
Bendito o que vem em nome do Senhor
Bm       Em     G  A  D
Bendito o que vem em nome do Senhor`
      ]
    }
  });

  const [mass] = await Mass.findOrCreate({
    where: { title: "Solenidade de Todos os Santos" },
    defaults: { date: "2026-11-01", notes: "Roteiro inicial importado do PPTX" }
  });

  const count = await MassSong.count({ where: { massId: mass.id } });
  if (count === 0) {
    await MassSong.bulkCreate([
      { massId: mass.id, songId: entrada.id, moment: "ENTRADA", orderIndex: 0 },
      { massId: mass.id, songId: salmo.id, moment: "SALMO RESPONSORIAL", orderIndex: 1 },
      { massId: mass.id, songId: santo.id, moment: "SANTO", orderIndex: 2 }
    ]);
  }

  console.log("Seed concluído!");
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
export const categories = Object.freeze([
  { id: 'fruits', name: 'Frutas', icon: 'apple', key: '1' },
  { id: 'school', name: 'Útiles escolares', icon: 'pencil', key: '2' },
  { id: 'sports', name: 'Deportes', icon: 'football', key: '3' }
]);
const groups = {
  fruits: [['apple', 'Manzana'], ['banana', 'Plátano'], ['pear', 'Pera'], ['orange', 'Naranja'], ['grapes', 'Uvas'], ['watermelon', 'Sandía']],
  school: [['pencil', 'Lápiz'], ['eraser', 'Goma de borrar'], ['notebook', 'Cuaderno'], ['ruler', 'Regla'], ['sharpener', 'Sacapuntas'], ['crayons', 'Crayones']],
  sports: [['football', 'Balón de fútbol'], ['basketball', 'Balón de básquetbol'], ['volleyball', 'Balón de voleibol'], ['tennis-ball', 'Pelota de tenis'], ['racket', 'Raqueta de tenis'], ['bat', 'Bate de béisbol']]
};
export const objects = Object.freeze(Object.entries(groups).flatMap(([category, items]) => items.map(([id, name]) => Object.freeze({
  id, name, category, image: `assets/web/${id}.webp`, alt: `Ilustración de ${name.toLocaleLowerCase('es-MX')}`,
  hint: category === 'fruits' ? `${name} pertenece a Frutas. Busca la caja de la manzana.` : category === 'school' ? `${name} es un útil escolar. Busca la caja del lápiz y el cuaderno.` : `${name} pertenece a Deportes. Busca la caja del balón.`
}))));

export function createDeck(random = Math.random) {
  let bag = [], previous = null;
  const shuffle = items => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  return {
    next() {
      if (!bag.length) {
        const pools = Object.fromEntries(categories.map(c => [c.id, shuffle(objects.filter(o => o.category === c.id))]));
        bag = [];
        for (let i = 0; i < 6; i++) for (const c of shuffle(categories)) bag.push(pools[c.id].pop());
        if (bag[0].id === previous) {
          const next = bag.findIndex((item, index) => index >= 3 && item.category === bag[0].category);
          [bag[0], bag[next]] = [bag[next], bag[0]];
        }
      }
      const item = bag.shift(); previous = item.id; return item;
    }
  };
}

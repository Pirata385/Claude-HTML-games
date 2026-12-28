// Those who come to a healer. Nobody knows the name of what they have; they say where it hurts. The first thing they say may
// mean several things, a closer look settles it. Numbers and words only.
import { ITEMS } from './items.js';
// n: what it is, by: what helps, says: what one hears, looks: what one sees when one takes the time
export const ILLS = {
  burn: { n: 'a burn', by: ['salve'], says: ['I cannot close my hand.', 'The pot was hotter than I thought.', 'Do not touch the arm. Please do not touch the arm.'], looks: 'The skin is red and full of blisters.' },
  poison: { n: 'poison', by: ['antidote'], says: ['Everything I eat comes back.', 'They looked just like the good ones.', 'It was only a small snake.'], looks: 'The lips are blue, and the pulse runs away under your fingers.' },
  chill: { n: 'a chill', by: ['potion_warm'], says: ['I have not been warm for two days.', 'The ice held everybody but me.', 'My teeth will not stop. Listen.'], looks: 'The hands are like stones out of a brook.' },
  wound: { n: 'a deep wound', by: ['potion_heal'], says: ['It is nothing. My wife says it is not nothing.', 'The boar was quicker.', 'I should have looked where the axe was going.'], looks: 'Under the cloth it goes down to the bone.' },
  weary: { n: 'weariness', by: ['potion_vigor'], says: ['I sleep all night and wake up tired.', 'Halfway up the hill I have to sit down.', 'I fell asleep while I was milking. The cow did too.'], looks: 'Nothing is broken and nothing burns. There is simply no strength left.' },
  cough: { n: 'a cough', by: ['honey'], says: ['It is worst at night, says the whole house.', 'I cannot finish a sent... excuse me.', 'I used to sing, you know.'], looks: 'The throat is as red as a cock’s comb.' },
  belly: { n: 'a sour stomach', by: ['herb'], says: ['Something in me is turning round.', 'There was a feast. I remember the beginning.', 'It hurts here. No, here. Everywhere, really.'], looks: 'The belly is hard, and grumbles when you press it.' },
  itch: { n: 'an itch', by: ['soap'], says: ['I share a bed with two dogs. Why do you ask?', 'It started behind the ears.', 'I would stand still if I could.'], looks: 'Small red dots, in rows. Something has had supper.' },
};
export const PLAGUE = { n: 'the sickness', by: ['potion_heal', 'antidote'], says: ['Half our street lies in bed. Now it is me.', 'They told me not to come. I did not know where else to go.'], looks: 'The fever that goes from house to house. Everybody knows it by now.' };
export const illOf = (id) => (id === 'plague' ? PLAGUE : ILLS[id]);
// What somebody has. sick: the town has the plague
export function fallIll(r, sick) { const k = Object.keys(ILLS); if (sick && r() < 0.6) return { id: 'plague', s: Math.floor(r() * PLAGUE.says.length) }; const id = k[Math.min(k.length - 1, Math.floor(r() * k.length))]; return { id, s: Math.floor(r() * ILLS[id].says.length) }; }
export const helps = (ill, item) => illOf(ill.id).by.includes(item);
export const REMEDIES = [...new Set([...Object.values(ILLS), PLAGUE].flatMap((q) => q.by))];
// What a visit is worth. sharp: it was found without a second look
export const feeOf = (ill, item, era, sharp) => Math.round((ITEMS[item].v * 1.5 + 9 + era * 5) * (sharp ? 1.2 : 1) * (ill.id === 'plague' ? 1.3 : 1));
export const CURED = 4; // that many healed, and the sickness leaves the town a season sooner

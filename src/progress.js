const topics = ['animals', 'food', 'clothes'];
const equipment = {
  head: ['hat', 'bandana'], ear: ['earring'], eye: ['patch'],
  'left-hand': ['hook', 'sword'], 'right-hand': ['pistol'],
  leg: ['peg'], shoulder: ['parrot']
};

export function cleanProgress(input) {
  const value = input && typeof input === 'object' ? input : {};
  const completed = topics.filter(topic => Array.isArray(value.completed) && value.completed.includes(topic));
  const next = {};
  for (const topic of topics) {
    const step = value.next?.[topic];
    if (!completed.includes(topic) && Number.isInteger(step) && step > 0 && step < 5) next[topic] = step;
  }
  const outfit = {};
  for (const [slot, items] of Object.entries(equipment)) {
    if (items.includes(value.outfit?.[slot])) outfit[slot] = value.outfit[slot];
  }
  const reward = completed.length === topics.length && Number.isInteger(value.reward) &&
    value.reward >= 10000 && value.reward <= 50000 ? value.reward : null;
  const voyageNumber = Number.isSafeInteger(value.voyageNumber) && value.voyageNumber > 0 ? value.voyageNumber : 0;
  return {
    ...(voyageNumber ? { voyageNumber } : {}),
    mode: ['Learn', 'Practice', 'Challenge'].includes(value.mode) ? value.mode : 'Practice',
    completed, next, outfit, reward
  };
}

export function mergeProgress(previous, incoming) {
  const current = cleanProgress(previous);
  const update = cleanProgress(incoming);
  const currentVoyage = current.voyageNumber ?? 0;
  const incomingVoyage = update.voyageNumber ?? 0;
  if (incomingVoyage < currentVoyage) return current;
  if (incomingVoyage > currentVoyage) return update;
  return cleanProgress({
    ...update,
    completed: [...current.completed, ...update.completed],
    next: Object.fromEntries(topics.map(topic => [
      topic, Math.max(current.next[topic] ?? 0, update.next[topic] ?? 0)
    ])),
    reward: current.reward ?? update.reward
  });
}

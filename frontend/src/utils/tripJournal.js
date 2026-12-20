export const categories = { travel:'교통', lodging:'숙박', food:'식비', other:'기타' };
const split = text => [...new Set((text || '').split(/[,，]/).map(s => s.trim()).filter(Boolean))];

export function journalDraft(trip) {
  return {
    tags: trip.journal?.tags?.join(', ') || '',
    companions: trip.journal?.companions?.join(', ') || '',
    expenses: trip.journal?.expenses || {},
    cost: String(trip.cost ?? 0), note: trip.note || ''
  };
}

export function journalData(draft) {
  const tags = split(draft.tags);
  const companions = split(draft.companions);
  if ([tags, companions].some(list => list.length > 30 || list.some(s => [...s].length > 60))) {
    throw new Error('태그와 동행인은 각각 30개까지, 한 항목은 60자까지 적어 주세요.');
  }
  const expenses = {};
  for (const key of Object.keys(categories)) {
    const amount = Number(draft.expenses?.[key] || 0);
    if (!Number.isInteger(amount) || amount < 0 || amount > 999999999999)
      throw new Error('지출은 0 이상 12자리 이하의 정수로 입력하세요.');
    expenses[key] = amount;
  }
  return { tags, companions, expenses };
}

/** An invented plan in the real one's shape. The real plan is never in this repository. */
const phase = (i: number) => ({ name: `مرحلة ${i}`, short: `موجز ${i}`, weeks: 8, goal: 'هدف المرحلة', deliver: ['مخرج'], people: [['مدير', 0.5], ['مطوّر', 1.5], ['محامٍ', 0]], tech: ['تقنية'], legal: ['نظام [1]'], budget: [['رسم', '100 ريال [1]']], kpis: [['30', 'مقابلة'], ['95%', 'إتمام']], gate: ['شرط أول', 'شرط ثانٍ'], risks: [['خطر', 'استجابة']], first: ['فعل أول', 'فعل ثانٍ'] });
export const fixture = {
  title: 'خطة للاختبار', lead: 'نص تجريبي', updated: '2026-12-24', start: '2026-12-27', thesis: 'فكرة الشركة', gaps: 'ما نقص', scale: 'حجم السوق', method: 'طريقة العمل.',
  insights: [1, 2, 3, 4, 5].map((i) => ({ n: String(i), title: `نتيجة ${i}`, text: 'شرحها', do: 'قرارها', src: [1] })), flow: { money: ['يدفع', 'يوزع', 'يستلم'], trust: ['يرى', 'تضمن', 'يثبت'], info: ['يذكر', 'تطابق', 'يعرف'] },
  phases: [1, 2, 3, 4, 5, 6].map(phase), critical: ['حلقة أولى', 'حلقة ثانية'], economics: { price: 500, take: 20, fee: 2.5, trips: 160, fixed: 30000, note: 'أمثلة' },
  platforms: [{ name: 'Alpha', lo: 15, hi: 35, tag: 'تقدير', payout: 'شهريًا', cancel: 'يوم', lesson: 'درس', src: [1] }, { name: 'سبر', lo: 15, hi: 20, tag: 'للاختبار', payout: 'سريعًا', cancel: 'واضح', lesson: 'ثبات', src: [], us: true }],
  needs: [{ need: 'حاجة', answer: 'جواب', state: 'done' }, { need: 'حاجة ثانية', answer: 'جواب', state: 'part' }, { need: 'حاجة ثالثة', answer: 'جواب', state: 'todo' }], market: [['10', 'سائح', 1]],
  risks: [{ name: 'خطر أول', p: 2, i: 3, do: 'استجابة أولى', who: 'المالك' }, { name: 'خطر ثانٍ', p: 3, i: 3, do: 'استجابة ثانية', who: 'المنتج' }], raci: { roles: ['المالك', 'المنتج'], rows: [['قرار', 'A', 'R'], ['قرار آخر', 'I', 'A/R']] }, stakeholders: [['جهة', 'تواصل', 3, 2]],
  rules: [{ name: 'ترخيص', who: 'جهة', need: 'لازم', src: [1] }], questions: ['سؤال'], open: ['لم يُحسم'], sources: [{ n: 1, title: 'مصدر', url: 'https://example.com', date: '2026' }],
};

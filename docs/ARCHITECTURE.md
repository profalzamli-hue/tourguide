# المعمارية

```
المتصفح
├─ واجهة React (src/pages, src/components)
├─ src/db.ts        المدخل الوحيد للبيانات: كل استعلام بدور الزائر أو المستخدم
└─ عامل خلفي        PostgreSQL (PGlite) محفوظة في المتصفح
   └─ db/migrations الجداول والسياسات ودوال القرار والبحث والتسعير
```

قواعد العمل في قاعدة البيانات لا في الواجهة: الظهور والعزل بسياسات RLS، والاعتماد والتعليق والتسعير والبحث بدوال. وتُختبر الملفات نفسها على PostgreSQL 16، فالانتقال إلى خادم مشترك يغيّر `src/db.ts` والدخول، لا القواعد.

## الكيانات

```mermaid
erDiagram
  profiles ||--o{ user_roles : has
  profiles ||--o{ provider_applications : submits
  provider_applications |o--o| providers : creates
  profiles ||--o{ providers : owns
  providers ||--o| organizations : "company details"
  organizations ||--o{ organization_members : has
  destinations ||--o{ experiences : hosts
  providers ||--o{ experiences : offers
  experiences ||--o{ slots : has
  profiles ||--o{ audit_log : acts
```

## النسخة المشتركة

المتصفح ← Supabase (دوال مسمّاة بصلاحية الجلسة) ← PostgreSQL. إنشاء الحساب وحذفه ودخول أدوار التجربة في `server/account`، ومفتاح الخدمة هناك وحده.
ترتيب التركيب على مشروع جديد: `db/server/1_before.sql`، ثم `db/migrations` من 0002، ثم `db/server/2_after.sql` و`3_jobs.sql` و`4_trial_code.sql` و`5_after_trip.sql` و`6_after_extras.sql` و`7_after_invest.sql`، ثم `db/api.sql`. سجل ما رُكّب وبصمته في `migrations.applied`. لا تُركّب ملفات demo على الإنتاج.
يختار البناء النسخة: `vite build` لنسخة التطوير والاختبار (قاعدتها في المتصفح، ولا تُنشر)، و`vite build --mode trial` للموقع المشترك (يُنشر في الجذر).

## حدود هذه النسخة

لا خادم مشترك، فلا يصل طلب زائر إلى زائر آخر. ومن يملك الجهاز يستطيع تعديل قاعدته المحلية؛ فالسياسات هنا تثبت صحة القواعد، ولا تصبح حماية فعلية إلا على خادم. ولذلك لا يجوز استعمال هذه النسخة مع بيانات حقيقية.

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

## حدود هذه النسخة

لا خادم مشترك، فلا يصل طلب زائر إلى زائر آخر. ومن يملك الجهاز يستطيع تعديل قاعدته المحلية؛ فالسياسات هنا تثبت صحة القواعد، ولا تصبح حماية فعلية إلا على خادم. ولذلك لا يجوز استعمال هذه النسخة مع بيانات حقيقية.

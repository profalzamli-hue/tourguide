# المرشد السياحي | Tour Guide

أحد منتجات [سبر](https://sabrconsult.com). التطبيق: **https://profalzamli-hue.github.io/tourguide/**

نسخة تجريبية (DEMO): الأشخاص والشركات والأسعار والرخص فيها مختلقة، ولا حجز ولا دفع حقيقي. وهي غير جاهزة للإنتاج.

الموقع على خادم تجربة مشترك. الروابط السابقة (`trial/` و`design/`) تحوّل إليه، و`demo/` يفتح «استديو عسير». أما البناء الذي تعمل قاعدته داخل المتصفح فللتطوير والاختبار، ولا يُنشر.

## التشغيل

يلزم Node.js 22 أو أحدث.

```bash
npm ci
npm run dev        # للتطوير
npm run build      # نسخة التطوير والاختبار في dist
npm test           # قواعد البيانات والصلاحيات
npx playwright install chromium && npm run build && npm run test:e2e
```

لتشغيل اختبارات القواعد على خادم PostgreSQL 16 أيضًا: `TEST_PG=postgres://user:pass@localhost:5432/postgres npm test`

لإعادة توليد البيانات التجريبية: `python3 scripts/gen-demo.py`. وبعد النشر لا يُعدّل ملف ترحيل قائم، بل يُضاف ملف جديد.

اختبار النسخة المشتركة بأجهزة منفصلة: `npm run test:shared` (يحتاج PostgreSQL محليًا، ويقوم `tests/stand-in.ts` مقام الخادم).

## النشر

ينشر GitHub Pages محتوى الفرع `gh-pages`، ويجمعه `scripts/site.sh`: الموقع في الجذر، والتحويلات من الروابط السابقة. للنشر: `bash scripts/publish.sh`

## التوثيق

[التشخيص والقرارات المطلوبة](docs/BASELINE.md) · [الإنجاز والخطة](docs/PROGRESS.md) · [المعمارية](docs/ARCHITECTURE.md) · [القرارات](docs/DECISIONS.md) · [الصلاحيات](docs/RBAC.md) · [الصفحات](docs/ROUTES.md) · [اختبارات القبول](docs/QA_CHECKLIST.md) · [الامتثال والمخاطر](docs/COMPLIANCE_CHECKLIST.md)

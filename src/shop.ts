import { useSyncExternalStore } from 'react';
/** The shop's shelf. Prices are proposals in whole riyals; nothing is sold yet, so no order leaves this page. */
export type Group = 'heritage' | 'coffee' | 'road';
type Both<T = string> = { ar: T; en: T };
export type Product = { id: string; group: Group; price: number; name: Both; line: Both; story: Both; specs: Both<string[]>; craft?: true };
/** What a whole trip brings: a fifth off everything, and one gift whose size follows the trip. */
export const OFF = 0.2, LEVELS = [{ trip: 1500, gift: 100 }, { trip: 3000, gift: 200 }, { trip: 6000, gift: 350 }] as const;
export const withTrip = (p: Product) => (p.id === 'passport' ? 0 : p.price * (1 - OFF));
/** From which trip this product can be the visitor's gift, or nothing when it never can. */
export const giftFrom = (p: Product) => LEVELS.find((l) => p.price <= l.gift)?.trip;
export const levelOf = (trip: number) => LEVELS.filter((l) => trip >= l.trip).at(-1);

export const products: Product[] = [
  { id: 'box', group: 'heritage', price: 350, name: { ar: 'صندوق الذكريات', en: 'The memory box' }, line: { ar: 'عسل وبُن وفنجانان ولوح قط، في صندوق واحد.', en: 'Honey, coffee, two cups and a Qatt tile in one box.' },
    story: { ar: 'اجتمع فيه ما يبقى من الرحلة: طعمٌ ورائحةٌ ولون. تفتحه في بيتك بعد شهر، فتعود إلى مجلسٍ في السودة.', en: 'What stays with you after a trip: a taste, a scent and a colour. Open it at home a month later and you are back in a majlis in Al Soudah.' },
    specs: { ar: ['عسل 250 جرامًا، وبُن 125 جرامًا', 'فنجانان بحافة ذهبية', 'لوح قط 15 × 15 سم', 'صندوق صلب يصلح للحفظ بعد الهدية'], en: ['250 g honey and 125 g coffee', 'Two gold-rimmed cups', 'A 15 × 15 cm Qatt tile', 'A rigid box made to be kept'] } },
  { id: 'panel', group: 'heritage', price: 240, craft: true, name: { ar: 'لوحة القط العسيري', en: 'Qatt Asiri panel' }, line: { ar: 'جدار من بيت عسيري، بحجم يدخل حقيبتك.', en: 'A wall from an Asiri home, sized for your suitcase.' },
    story: { ar: 'القط فنٌّ تبرع فيه نساء عسير، تُزيَّن به جدران البيوت بالمثلثات والمعينات والخطوط. سجّلته اليونسكو في التراث غير المادي عام 2017. نريد لكل لوحة أن تحمل اسم من رسمتها.', en: 'Qatt is an art the women of Asir excel at: triangles, diamonds and lines painted on the walls of the home. UNESCO listed it as intangible heritage in 2017. We want each panel to carry the name of the woman who painted it.' },
    specs: { ar: ['خشب مرسوم باليد، 30 × 30 سم', 'بطاقة باسم الرسّامة', 'علّاقة خلفية وقاعدة للطاولة'], en: ['Hand-painted wood, 30 × 30 cm', 'A card with the painter’s name', 'Hangs on a wall or stands on a table'] } },
  { id: 'house', group: 'heritage', price: 190, craft: true, name: { ar: 'بيت من رجال ألمع', en: 'A house from Rijal Almaa' }, line: { ar: 'حصن حجري مصغّر، وحول نوافذه المرو الأبيض.', en: 'A miniature stone tower, its windows framed in white quartz.' },
    story: { ar: 'بيوت رجال ألمع أبراجٌ من حجر داكن، تتخللها أحجار المرو البيضاء. هذا المجسّم يضع الحصن على مكتبك، حجرًا فوق حجر.', en: 'The houses of Rijal Almaa are towers of dark stone lined with white quartz. This model puts one on your desk, stone upon stone.' },
    specs: { ar: ['حجر طبيعي على قاعدة خشبية', 'الارتفاع 14 سم', 'نوافذ وباب ملوّنة باليد'], en: ['Natural stone on a wooden base', '14 cm tall', 'Hand-coloured windows and door'] } },
  { id: 'shawl', group: 'heritage', price: 195, craft: true, name: { ar: 'شال بخطوط الثوب العسيري', en: 'Shawl in Asiri dress stripes' }, line: { ar: 'لبرد السودة في المساء، ولكل شتاء بعدها.', en: 'For an evening chill in Al Soudah, and every winter after.' },
    story: { ar: 'عُرف الثوب العسيري بخطوطه الملوّنة منذ القدم. أخذنا منه الأحمر والأصفر والأسود، ونسجناها على زيتونيّ هادئ يُلبس كل يوم.', en: 'The Asiri dress has long been known for its coloured stripes. We took its red, yellow and black and set them on a quiet olive you can wear every day.' },
    specs: { ar: ['صوف ناعم، 180 × 70 سم', 'أهداب مفتولة', 'رقعة جلد بالشعار'], en: ['Soft wool, 180 × 70 cm', 'Twisted fringe', 'Leather tag with the logo'] } },
  { id: 'mab', group: 'heritage', price: 165, craft: true, name: { ar: 'مبخرة القط', en: 'Qatt incense burner' }, line: { ar: 'آخر ما يُكرم به الضيف قبل أن يودّع.', en: 'The last honour a guest is given before leaving.' },
    story: { ar: 'البخور خاتمة المجلس وإذن الانصراف. جعلنا المبخرة بنقش القط، ليبقى في بيتك شيء من مجالس الجنوب.', en: 'Incense closes a gathering. We painted this burner in Qatt so that something of the southern majlis stays in your home.' },
    specs: { ar: ['خشب مرسوم باليد وصحن معدني', 'الارتفاع 13 سم', 'معها عينة بخور صغيرة'], en: ['Hand-painted wood with a metal dish', '13 cm tall', 'Comes with a little incense'] } },
  { id: 'basket', group: 'heritage', price: 160, craft: true, name: { ar: 'سلّة الخوص', en: 'Palm-frond basket' }, line: { ar: 'سعفٌ مجدول، لتمرك أو خبزك أو أشيائك الصغيرة.', en: 'Woven frond for dates, bread or small things.' },
    story: { ar: 'من سعف النخيل صنع أهل المنطقة السلال والحبال والسجاد. هذه سلّة تُجدل لفّةً فوق لفّة، وتزداد جمالًا كلما استُعملت.', en: 'People of the region made baskets, ropes and mats from palm fronds. This one is coiled round upon round, and looks better with use.' },
    specs: { ar: ['سعف طبيعي مصبوغ', 'القطر 24 سم، مع غطاء', 'رقعة جلد بالشعار'], en: ['Natural dyed palm frond', '24 cm across, with a lid', 'Leather patch with the logo'] } },
  { id: 'bowl', group: 'heritage', price: 280, craft: true, name: { ar: 'الصحفة', en: 'The sahfa bowl' }, line: { ar: 'خشب محفور تُحيط به المسامير الذهبية.', en: 'Carved wood ringed with brass studs.' },
    story: { ar: 'في الصحفة كان يُقدَّم طعام الضيف. تُحفظ أخشابها سنة قبل النحت، وتُزيَّن حافتها أحيانًا بمسامير ذهبية أو فضية.', en: 'Guests were served from a sahfa. Its wood is kept for a year before carving, and its rim is sometimes set with gold or silver studs.' },
    specs: { ar: ['خشب صلب منحوت باليد', 'القطر 28 سم', 'صالحة لتقديم الطعام الجاف'], en: ['Hand-carved hardwood', '28 cm across', 'For serving dry food'] } },
  { id: 'silver', group: 'heritage', price: 320, craft: true, name: { ar: 'قلادة القط', en: 'Qatt pendant' }, line: { ar: 'معيّن من الجدار صار حليةً من فضة.', en: 'A diamond from the wall, turned into silver.' },
    story: { ar: 'صياغة الفضة من حِرف عسير القديمة. أخذنا المعيّن الذي يتوسط جدار القط، ولوّنّاه بالمينا داخل إطار من حبيبات الفضة.', en: 'Silversmithing is one of Asir’s old crafts. We took the diamond at the heart of a Qatt wall and set it in enamel inside a border of silver beads.' },
    specs: { ar: ['فضة عيار 925 ومينا ملوّنة', 'سلسلة 45 سم', 'علبة مخملية بالشعار'], en: ['925 silver and coloured enamel', '45 cm chain', 'Velvet box with the logo'] } },
  { id: 'honey', group: 'coffee', price: 145, craft: true, name: { ar: 'عسل السدر', en: 'Sidr honey' }, line: { ar: 'من مناحل المنطقة، نصف كيلو.', en: 'From the region’s hives, half a kilo.' },
    story: { ar: 'لعسير عسلُ سدرٍ في جبالها، وسمرٍ وسَلَم في تهامتها. نبدأ بالسدر، ومع كل برطمان اسم المنحل وموسم القطف.', en: 'Asir has sidr honey in its mountains, and samar and salam honey in Tihama below. We begin with sidr, and every jar names its apiary and season.' },
    specs: { ar: ['500 جرام في برطمان زجاجي', 'اسم المنحل وموسم القطف على الملصق', 'لا يُعطى لمن هو دون السنة'], en: ['500 g in a glass jar', 'Apiary and season on the label', 'Not for children under one year'] } },
  { id: 'coffee', group: 'coffee', price: 75, name: { ar: 'بُن الجبل', en: 'Mountain coffee' }, line: { ar: 'تحميص أشقر بالهيل، جاهز للدلّة.', en: 'A blond roast with cardamom, ready for the dallah.' },
    story: { ar: 'بُنٌّ من مزارع جبال الجنوب، يُحمّص أشقر كما تحبه المجالس، ومعه الهيل في ظرف مستقل لتضبط القدر على ذوقك.', en: 'Coffee from farms in the southern mountains, roasted blond the way a majlis likes it, with cardamom in its own sachet so you set the measure.' },
    specs: { ar: ['250 جرامًا، ومعها الهيل', 'علبة معدنية تُستعمل بعد البُن', 'تاريخ التحميص على القاعدة'], en: ['250 g, with cardamom', 'A tin you keep afterwards', 'Roast date on the base'] } },
  { id: 'cups', group: 'coffee', price: 90, name: { ar: 'فنجانا الضيافة', en: 'Two coffee cups' }, line: { ar: 'عاجيّ وزيتونيّ، بحافة ذهبية.', en: 'Ivory and olive, rimmed in gold.' },
    story: { ar: 'فنجانٌ لك وفنجانٌ لضيفك. البوصلة على وجه كل فنجان تذكّرك بالطريق الذي جئت منه.', en: 'One for you, one for your guest. The compass on each cup recalls the road you came by.' },
    specs: { ar: ['خزف أبيض وحافة ذهبية', 'فنجانان في علبة', 'يُغسلان باليد'], en: ['White porcelain with a gold rim', 'Two cups in a box', 'Wash by hand'] } },
  { id: 'dallah', group: 'coffee', price: 420, name: { ar: 'الدلّة', en: 'The dallah' }, line: { ar: 'نحاس مطفأ، ويدٌ ملفوفة.', en: 'Brushed brass with a wrapped handle.' },
    story: { ar: 'الدلّة أول ما يراه الضيف وآخر ما ينساه. صُقلت بلون هادئ، والشعار صغير تحت القاعدة، فالمجلس لأهله.', en: 'The dallah is the first thing a guest sees and the last he forgets. A quiet finish, and the logo small under the base, because the majlis belongs to its people.' },
    specs: { ar: ['نحاس بتبطين آمن للقهوة', 'السعة 700 مل', 'الشعار محفور أسفل القاعدة'], en: ['Brass with a coffee-safe lining', '700 ml', 'Logo engraved under the base'] } },
  { id: 'candle', group: 'coffee', price: 95, name: { ar: 'شمعة العرعر', en: 'Juniper candle' }, line: { ar: 'رائحة الغابة بعد المطر.', en: 'The forest after rain.' },
    story: { ar: 'لا نقطع غصنًا من عرعر السودة. الرائحة زيتٌ عطري يحاكيه، في وعاء خزفي تزرع فيه نبتة بعد أن تنتهي الشمعة.', en: 'Not one branch is cut from the junipers of Al Soudah. The scent is an oil that recalls them, in a ceramic pot you can plant once the candle is done.' },
    specs: { ar: ['شمع نباتي، 220 جرامًا', 'نحو 40 ساعة', 'وعاء خزفي بغطاء نحاسي'], en: ['Plant wax, 220 g', 'About 40 hours', 'Ceramic pot with a brass lid'] } },
  { id: 'passport', group: 'road', price: 45, name: { ar: 'جواز عسير', en: 'The Asir passport' }, line: { ar: 'ختمٌ من كل وجهة، وصفحةٌ لكل حكاية.', en: 'A stamp from every stop, a page for every story.' },
    story: { ar: 'ست وجهات وستة أختام: السودة، ورجال ألمع، وأبها، والنماص، وتنومة، وخميس مشيط. يختمه مرشدك عند الوصول، ومن أتمّها نال دبوس المستكشف هدية.', en: 'Six places, six stamps: Al Soudah, Rijal Almaa, Abha, Al Namas, Tanomah and Khamis Mushait. Your guide stamps it when you arrive, and whoever completes it earns the explorer’s pin.' },
    specs: { ar: ['غلاف جلدي بنقش القط، 24 صفحة', 'خريطة مطوية في آخره', 'اسمك مطبوع في الصفحة الأولى'], en: ['Leather cover with a Qatt band, 24 pages', 'A folded map at the back', 'Your name printed on page one'] } },
  { id: 'bag', group: 'road', price: 380, name: { ar: 'حقيبة الرحلة', en: 'The travel bag' }, line: { ar: 'قماش مشمّع وجلد، لليلتين أو ثلاث.', en: 'Waxed canvas and leather, for two or three nights.' },
    story: { ar: 'تكبر مع السفر: كل خدش فيها يوم. مقاسها يناسب مقصورة الطائرة وصندوق سيارة الدفع الرباعي.', en: 'It ages well: each scratch is a day out. Sized for the cabin and for the back of a four-wheel drive.' },
    specs: { ar: ['قماش مشمّع وأحزمة جلد', '50 × 28 × 25 سم', 'رقعة جلد بالشعار'], en: ['Waxed canvas with leather straps', '50 × 28 × 25 cm', 'Leather patch with the logo'] } },
  { id: 'bottle', group: 'road', price: 95, name: { ar: 'قارورة الدرب', en: 'Trail bottle' }, line: { ar: 'باردة حتى آخر الهايكنق.', en: 'Cold to the end of the hike.' },
    story: { ar: 'قارورة واحدة تغنيك عن عشر من البلاستيك في درب واحد. خذها معك، وأعد معك ما حملت.', en: 'One bottle saves ten plastic ones on a single trail. Take it with you, and bring back what you carried.' },
    specs: { ar: ['فولاذ مزدوج الجدار، 750 مل', 'غطاء بحلقة للتعليق', 'لون زيتوني مطفأ'], en: ['Double-wall steel, 750 ml', 'Cap with a carry ring', 'Matte olive'] } },
  { id: 'cap', group: 'road', price: 75, name: { ar: 'قبعة المستكشف', en: 'Explorer’s cap' }, line: { ar: 'لشمس الظهيرة على حافة الجبل.', en: 'For noon sun on the ridge.' },
    story: { ar: 'الشمس في الأعالي أقوى مما تحسّ. قبعة خفيفة، والبوصلة مطرّزة في مقدمتها.', en: 'Up here the sun is stronger than it feels. A light cap with the compass embroidered in front.' },
    specs: { ar: ['قطن مغسول', 'مقاس قابل للضبط', 'تطريز بارز'], en: ['Washed cotton', 'Adjustable', 'Raised embroidery'] } },
  { id: 'polo', group: 'road', price: 130, name: { ar: 'قميص الرحلة', en: 'The trip polo' }, line: { ar: 'زيّ مرشدينا، ومتاح لك.', en: 'What our guides wear, now yours.' },
    story: { ar: 'القميص الذي يستقبلك به المرشد، بلونه الزيتوني وتطريزه الهادئ على الصدر.', en: 'The shirt your guide meets you in: olive, with quiet embroidery on the chest.' },
    specs: { ar: ['قطن بيكيه', 'من S إلى 3XL', 'الشعار مطرّز على الصدر'], en: ['Piqué cotton', 'S to 3XL', 'Embroidered logo on the chest'] } },
  { id: 'notebook', group: 'road', price: 60, name: { ar: 'دفتر الحكايات', en: 'Story notebook' }, line: { ar: 'لما لا تلتقطه الكاميرا.', en: 'For what the camera misses.' },
    story: { ar: 'في أول كل فصل سؤال واحد: من قابلت اليوم؟ ماذا أكلت؟ أي رائحة ستذكرها؟', en: 'Each chapter opens with one question: whom did you meet today? What did you eat? Which scent will you remember?' },
    specs: { ar: ['غلاف ورقي سميك وشريط مطاطي', '160 صفحة، مقاس A5', 'رمز مضغوط بالذهبي'], en: ['Thick cover with an elastic band', '160 pages, A5', 'Gold-pressed mark'] } },
  { id: 'tag', group: 'road', price: 55, name: { ar: 'بطاقة الحقيبة', en: 'Luggage tag' }, line: { ar: 'اسمك محفور على الجلد.', en: 'Your name pressed into leather.' },
    story: { ar: 'تعرف حقيبتك من بعيد. نحفر اسمك على ظهرها بالخط الذي تختاره، عربيًا كان أو إنجليزيًا.', en: 'You will know your bag from afar. We press your name on the back, in Arabic or English.' },
    specs: { ar: ['جلد بخياطة يدوية', 'الاسم محفور، مجانًا', '11 × 6 سم'], en: ['Hand-stitched leather', 'Your name, at no charge', '11 × 6 cm'] } },
  { id: 'pin', group: 'road', price: 40, name: { ar: 'دبوس المستكشف', en: 'Explorer’s pin' }, line: { ar: 'يُشترى، أو يُنال بستة أختام.', en: 'Buy it, or earn it with six stamps.' },
    story: { ar: 'جبلان وبوصلة على ياقتك. من أتمّ أختام جواز عسير الستة ناله هدية.', en: 'Two peaks and a compass on your lapel. Whoever fills the Asir passport with its six stamps gets it as a gift.' },
    specs: { ar: ['معدن مطلي ومينا زيتونية', 'القطر 2.5 سم', 'في علبة صغيرة'], en: ['Plated metal with olive enamel', '2.5 cm across', 'In a small box'] } },
];
export const productOf = (id: string | undefined) => products.find((p) => p.id === id);

const ar = {
  title: 'خذ عسير معك', lead: 'هدايا من تراث المنطقة، وأدوات لرحلتك، تحمل شعار tour\u00a0guide.', see: 'شاهد المنتجات', plan: 'صمّم رحلتك',
  sellerIs: 'البائع', seller: 'سبر، عند بدء البيع', concept: 'صورة تصوّرية للمنتج', conceptAll: 'منتجات المتجر تحمل شعارنا وتبيعها سبر بنفسها. الصور تصوّر للمنتجات قبل تصنيعها. والأسعار مقترحة وتشمل الضريبة، ولم يبدأ البيع بعد.',
  whole: 'احجز رحلتك كاملة، وتأتيك الهدية', wholeText: 'الرحلة الكاملة إقامةٌ وتنقّلٌ وتجربة في خطة واحدة.', parts: { stay: 'الإقامة', ride: 'التنقّل', joy: 'التجربة' }, have: 'في خطتك', add: 'أضفها',
  always: 'مع كل رحلة كاملة', perks: ['خصم 20٪ على كل منتج', 'جواز عسير باسمك، مجانًا', 'استقبال باسمك في المطار، وقهوة عند الوصول'], level: 'وهدية تختارها بنفسك', from: 'رحلة من', upTo: 'هدية حتى',
  worth: 'كم قيمة رحلتك؟', worthNote: 'حرّك المؤشر لترى هديتك', yours: 'قيمة خطتك الآن', whatIf: 'هذا تقدير. خطتك الآن تنقصها:', and: ' و', noGift: 'تبدأ الهدية من رحلة قيمتها',
  groups: { all: 'الكل', heritage: 'من تراث عسير', coffee: 'مجلس القهوة', road: 'رفيق الدرب' }, gifts: 'هداياي الممكنة', gridTitle: 'المنتجات',
  price: 'السعر', trip: 'مع رحلتك الكاملة', free: 'مجانًا', giftWith: 'هدية لك مع رحلة من', canGift: 'تصلح هديتك', pick: 'اخترها هديتي', picked: 'هديتك', buy: 'أضف إلى حقيبتي', bagged: 'في حقيبتك', more: 'أضف واحدة', less: 'أنقص واحدة',
  bag: 'حقيبتك', bagEmpty: 'اختر هديتك، وأضف ما يعجبك.', gift: 'هديتك', noPick: 'لم تختر هديتك بعد', sum: 'المجموع', without: 'دون رحلة', withIt: 'مع رحلتك الكاملة', save: 'توفّر', saved: 'اختيارك محفوظ في هذا الجهاز. لا يُرسل طلب ولا يُخصم مبلغ.', clear: 'أفرغ الحقيبة',
  back: 'كل المنتجات', specs: 'المواصفات المقترحة', craft: 'من حِرف عسير', craftSource: 'سعوديبيديا', next: 'المنتج التالي',
  arrive: 'منذ أن تصل', arriveText: 'هذه لا تُباع. ترافق كل رحلة كاملة. والمشاهد تصوّرية.', scenes: [['welcome', 'اسمك في صالة الوصول', 'يستقبلك مرشدك بلوحة تراها من بعيد.'], ['car', 'سيارة تعرف الجبل', 'إلى فندقك مباشرة، والماء البارد بانتظارك.'], ['coffee-tray', 'قهوة قبل أي شيء', 'فنجان وتمر وبطاقة ترحيب.']] as [string, string, string][],
  ideas: 'لمسات نعدّ لها', idea: [['letter', 'رسالة من الجبل', 'اكتب رسالة لمن لم يأتِ معك. نختمها بالشمع، ونرسلها من عسير مع هدية تختارها.'], ['passport', 'ستة أختام', 'يختم مرشدك جوازك في كل وجهة، وبالختم السادس تنال دبوس المستكشف.'], ['panel', 'اسم الصانع أولًا', 'مع كل قطعة تراثية بطاقة باسم من صنعها وقريته، برضاه.']] as [string, string, string][],
  homeText: 'لوحة قط، وعسل سدر، وجواز تختمه في كل وجهة. وهدية تختارها حين تكتمل رحلتك.', day: 'هدية رحلتك', dayFull: 'رحلتك كاملة. لك هدية حتى', dayMissing: 'أكمل رحلتك لتنال هدية وخصم 20٪. ينقصها:', dayPick: 'اختر هديتك', change: 'بدّلها', dayLow: 'رحلتك كاملة، ولك خصم 20٪ في المتجر وجواز عسير.',
};
const en: typeof ar = {
  title: 'Take Asir with you', lead: 'Gifts from the region’s heritage and things for the road, carrying the tour\u00a0guide mark.', see: 'See the products', plan: 'Plan your trip',
  sellerIs: 'Sold by', seller: 'Sabr, once sales begin', concept: 'Concept picture of the product', conceptAll: 'Products here carry our logo and are sold by Sabr itself. The pictures show products before they are made. Prices are proposals including tax, and nothing is on sale yet.',
  whole: 'Book your whole trip and the gift comes with it', wholeText: 'A whole trip is a stay, transport and an experience in one plan.', parts: { stay: 'A stay', ride: 'Transport', joy: 'An experience' }, have: 'In your plan', add: 'Add it',
  always: 'With every whole trip', perks: ['20% off every product', 'The Asir passport in your name, free', 'A welcome by name at the airport, and coffee on arrival'], level: 'And a gift you choose yourself', from: 'Trip from', upTo: 'Gift up to',
  worth: 'What is your trip worth?', worthNote: 'Move the slider to see your gift', yours: 'Your plan is worth', whatIf: 'This is an estimate. Your plan still needs:', and: ' and ', noGift: 'Gifts begin with a trip worth',
  groups: { all: 'All', heritage: 'From Asir’s heritage', coffee: 'The coffee majlis', road: 'For the road' }, gifts: 'Gifts I can have', gridTitle: 'Products',
  price: 'Price', trip: 'With your whole trip', free: 'Free', giftWith: 'Yours as a gift with a trip from', canGift: 'Can be your gift', pick: 'Make it my gift', picked: 'Your gift', buy: 'Add to my bag', bagged: 'In your bag', more: 'One more', less: 'One less',
  bag: 'Your bag', bagEmpty: 'Choose your gift, and add what you like.', gift: 'Your gift', noPick: 'You have not chosen your gift yet', sum: 'Total', without: 'Without a trip', withIt: 'With your whole trip', save: 'You save', saved: 'Your choice is kept on this device. No order is sent and nothing is charged.', clear: 'Empty the bag',
  back: 'All products', specs: 'Proposed specification', craft: 'From the crafts of Asir', craftSource: 'Saudipedia', next: 'Next product',
  arrive: 'From the moment you land', arriveText: 'Not for sale. These come with every whole trip. The scenes are concept pictures.', scenes: [['welcome', 'Your name at arrivals', 'Your guide meets you with a sign you can see from afar.'], ['car', 'A car that knows the mountain', 'Straight to your hotel, with cold water waiting.'], ['coffee-tray', 'Coffee before anything', 'A cup, dates and a welcome card.']],
  ideas: 'Touches we are preparing', idea: [['letter', 'A letter from the mountain', 'Write to someone who did not come. We seal it with wax and post it from Asir with a gift you choose.'], ['passport', 'Six stamps', 'Your guide stamps your passport at every place, and the sixth stamp earns the explorer’s pin.'], ['panel', 'The maker first', 'Every heritage piece comes with a card naming its maker and village, with their consent.']],
  homeText: 'A Qatt panel, sidr honey, a passport stamped at every stop. And a gift of your choice when your trip is whole.', day: 'Your trip’s gift', dayFull: 'Your trip is whole. You have a gift worth up to', dayMissing: 'Complete your trip for a gift and 20% off. It still needs:', dayPick: 'Choose your gift', change: 'Change it', dayLow: 'Your trip is whole: 20% off in the shop, and the Asir passport.',
};
export const shopText = (l: 'ar' | 'en') => (l === 'ar' ? ar : en);

/** What the visitor set aside. It lives on this device only. */
type Bag = { gift?: string; items: Record<string, number> };
const KEY = 'tourguide-bag', all = new Set<() => void>(), none: Bag = { items: {} };
const load = (): Bag => { try { const b = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return b && typeof b.items === 'object' && b.items ? { gift: productOf(b.gift)?.id, items: Object.fromEntries(Object.entries(b.items as Record<string, unknown>).filter(([k, n]) => productOf(k) && Number.isInteger(n) && (n as number) > 0 && (n as number) < 100)) as Record<string, number> } : none; } catch { return none; } };
let now = load();
const keep = (b: Bag) => { now = b; try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* this visit only */ } all.forEach((f) => f()); };
addEventListener('storage', (e) => { if (e.key === KEY) { now = load(); all.forEach((f) => f()); } });
export const useBag = () => useSyncExternalStore((f) => { all.add(f); return () => { all.delete(f); }; }, () => now);
export const bag = {
  gift: (id?: string) => keep({ ...now, gift: id }),
  put(id: string, n: number) { const { [id]: _, ...rest } = now.items; keep({ ...now, items: n > 0 ? { ...rest, [id]: Math.min(n, 99) } : rest }); },
  clear: () => keep(none),
};

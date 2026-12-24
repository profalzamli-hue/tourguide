import { useApp } from '../router';
/** Photographs of Asir by Richard Mortel, CC BY 2.0. They may be used commercially when he is named, which the caption and the credits page do. */
const base = 'https://commons.wikimedia.org/wiki/File:';
export type PhotoGroup = 'mountains' | 'villages' | 'homes';
export const photos: Record<string, { group: PhotoGroup; size: [number, number]; ar: string; en: string; page: string }> = {
  village: { group: 'villages', size: [1080, 809], ar: 'قرية رجال ألمع التراثية', en: 'Rijal Almaa heritage village', page: `${base}Rijal_Almaa_village_2021.jpg` },
  fog: { group: 'mountains', size: [1080, 753], ar: 'ضباب على جبال السروات في عسير', en: 'Fog on the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(2).jpg` },
  ridge: { group: 'mountains', size: [1080, 809], ar: 'حافة في جبال السروات في عسير', en: 'A ridge in the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(9).jpg` },
  valley: { group: 'mountains', size: [1080, 604], ar: 'وادٍ وطرق بين جبال السروات في عسير', en: 'A valley and roads in the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(8).jpg` },
  slopes: { group: 'mountains', size: [1080, 809], ar: 'سفوح السروات في عسير', en: 'Slopes of the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(6).jpg` },
  steps: { group: 'homes', size: [1080, 809], ar: 'درج بيت في رجال ألمع بخطوط ملوّنة', en: 'Painted steps in a house in Rijal Almaa', page: `${base}A_house_interior_in_Rijal_Alma_village,_Asir_Region,_Saudi_Arabia_(2).jpg` },
  namas: { group: 'villages', size: [1080, 717], ar: 'بلدة النماص القديمة', en: 'Al-Namas old town', page: `${base}Al-Namas_old_town,_Asir_Region,_Saudi_Arabia.jpg` },
  dhahran: { group: 'villages', size: [1049, 784], ar: 'القرية التراثية في ظهران الجنوب', en: 'Heritage village, Dhahran al-Janub', page: `${base}Heritage_village_of_Dhahran_al-Janub_2021.jpg` },
  road: { group: 'mountains', size: [1080, 696], ar: 'طريق جبلي في ضباب السروات', en: 'A mountain road in the Sarawat fog', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia.jpg` },
  pillar: { group: 'homes', size: [588, 784], ar: 'عمود منقوش داخل بيت في رجال ألمع', en: 'A painted pillar in a house in Rijal Almaa', page: `${base}Rijal_Alma_village_from_the_inside,_2021.jpg` },
  baboons: { group: 'mountains', size: [949, 784], ar: 'قردة البابون في جبال السروات', en: 'Baboons in the Sarawat Mountains', page: `${base}Baboons_in_the_Sarawat_Mountains,_Asir_Region,_Saudi_Arabia.jpg` },
};
/** Which photograph stands for a drawing. The rest stay drawn. */
const forScene: Record<string, string> = { towers: 'village', fog: 'fog', ridge: 'ridge', valley: 'valley' };
export const photoOf = (scene: string) => forScene[scene];
export function Photo({ name, className = '', plain, eager }: { name: string; className?: string; plain?: boolean; eager?: boolean }) {
  const { locale: l } = useApp();
  return <img src={`photos/${name}.webp`} alt={plain ? '' : photos[name][l]} loading={eager ? 'eager' : 'lazy'} width="1172" height="878" className={`block w-full object-cover ${className}`} />;
}
export function PhotoCredit({ name, className = '', short }: { name: string; className?: string; short?: boolean }) {
  const { t, locale: l } = useApp(), p = photos[name];
  return <p className={`text-sm ${className}`}>{!short && `${p[l]}. `}{t.aseer.photo}: <a className="underline underline-offset-4" href={p.page} target="_blank" rel="noreferrer"><bdi>Richard Mortel</bdi></a>{l === 'ar' ? '، ' : ', '}<a className="underline underline-offset-4" href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer"><bdi>CC BY 2.0</bdi></a></p>;
}

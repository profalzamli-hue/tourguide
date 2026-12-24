import { useApp } from '../router';
/** Photographs of Asir by Richard Mortel, CC BY 2.0. They may be used commercially when he is named, which the caption and the credits page do. */
const base = 'https://commons.wikimedia.org/wiki/File:';
export const photos: Record<string, { ar: string; en: string; page: string }> = {
  village: { ar: 'قرية رجال ألمع التراثية', en: 'Rijal Almaa heritage village', page: `${base}Rijal_Almaa_village_2021.jpg` },
  fog: { ar: 'ضباب على جبال السروات في عسير', en: 'Fog on the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(2).jpg` },
  ridge: { ar: 'حافة في جبال السروات في عسير', en: 'A ridge in the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(9).jpg` },
  valley: { ar: 'وادٍ وطرق بين جبال السروات في عسير', en: 'A valley and roads in the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(8).jpg` },
  slopes: { ar: 'سفوح السروات في عسير', en: 'Slopes of the Sarawat Mountains, Asir', page: `${base}Sarawat_Mountains,_Asir_Region,_Saudi_Arabia_(6).jpg` },
  steps: { ar: 'درج بيت في رجال ألمع بخطوط ملوّنة', en: 'Painted steps in a house in Rijal Almaa', page: `${base}A_house_interior_in_Rijal_Alma_village,_Asir_Region,_Saudi_Arabia_(2).jpg` },
};
/** Which photograph stands for a drawing. The rest stay drawn. */
const forScene: Record<string, string> = { towers: 'village', fog: 'fog', ridge: 'ridge', valley: 'valley' };
export const photoOf = (scene: string) => forScene[scene];
export function Photo({ name, className = '', plain, eager }: { name: string; className?: string; plain?: boolean; eager?: boolean }) {
  const { locale: l } = useApp();
  return <img src={`photos/${name}.webp`} alt={plain ? '' : photos[name][l]} loading={eager ? 'eager' : 'lazy'} width="1172" height="878" className={`block w-full object-cover ${className}`} />;
}
export function PhotoCredit({ name, className = '' }: { name: string; className?: string }) {
  const { t, locale: l } = useApp(), p = photos[name];
  return <p className={`text-sm ${className}`}>{p[l]}. {t.aseer.photo}: <a className="underline underline-offset-4" href={p.page} target="_blank" rel="noreferrer"><bdi>Richard Mortel</bdi></a>{l === 'ar' ? '، ' : ', '}<a className="underline underline-offset-4" href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer"><bdi>CC BY 2.0</bdi></a></p>;
}

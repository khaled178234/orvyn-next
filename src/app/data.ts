export type Person = { id: string; name: string; avatar: string; bio: string };
export type Item = {
  id: string;
  uid: string;
  kind: string;
  target: string;
  body: string;
  media: string;
  options: string[];
  time: number;
};
export const defaults = [50, 50, 50];
export const guest = { name: "زائر", id: "guest", avatar: "/a11.jpg", bio: "" };
export const samples: Person[] = [
  "عمر خالد",
  "سارة أحمد",
  "يوسف علي",
  "لينا حسن",
  "ماجد عبدالله",
  "نور محمد",
  "كريم سمير",
  "ريم صالح",
  "أحمد ناصر",
].map((name, i) => ({
  name,
  id: [
    "omar.k",
    "sara_ahmed",
    "yousef.ali",
    "lina.art",
    "majed_ab",
    "nour.m",
    "karim.s",
    "reem_s",
    "ahmad.n",
  ][i],
  avatar: `/a${[60, 32, 68, 47, 14, 49, 12, 5, 11][i]}.jpg`,
  bio: "",
}));
export const groups = [
  "عشاق التصوير",
  "التقنية والابتكار",
  "سفر ومغامرات",
  "التصميم والإبداع",
];
export const groupImg = ["/s7.jpg", "/s8.jpg", "/s1.jpg", "/s12.jpg"];
export const demo: Item[] = [
  "بعض الأماكن لا تحتاج إلى فلتر، فقط لحظة صمت وتأمل.\n#طبيعة #تصوير #سفر",
  "مساحة بسيطة، أفكار كبيرة. كيف تبدو مساحة عملكم؟\n#تصميم #إبداع",
  "من رحلتي الأخيرة بين الجبال\n#سفر #طبيعة",
  "ما أكثر ما يهمك في كاميرا هاتفك؟\n#تقنية #تصوير",
  "قهوة الصباح وبداية يوم جديد",
  "آخر أضواء النهار #سفر",
].map((body, i) => ({
  body,
  kind: i === 5 ? "reel" : "post",
  id: "p" + i,
  uid: samples[i].id,
  media: ["/peak.jpg", "/s12.jpg", "/s1.jpg", "", "/s2.jpg", "/reel.mp4"][i],
  target: groups[[0, 3, 2, 1, 0, 2][i]],
  options: i === 3 ? ["التصوير الليلي", "الفيديو", "التقريب"] : [],
  time: 0,
}));
export const stories: Item[] = [1, 2, 3, 5, 4, 12, 10, 11].map((n, i) => ({
  id: "s" + i,
  kind: "story",
  uid: samples[[2, 1, 4, 3, 6, 5, 7, 0][i]].id,
  media: `/s${n}.jpg`,
  body: "",
  time: 0,
  target: "",
  options: [],
}));

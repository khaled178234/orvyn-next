export type Person = {
  id: string;
  name: string;
  pic: string;
  handle: string;
  bio: string;
  weights: number[];
  mode: string;
  city?: string;
  country?: string;
  closed?: boolean;
  verified?: boolean;
};
export type Entry = {
  id: string;
  uid: string;
  kind: string;
  target: string;
  time: number;
  text: string;
  media?: string;
  video?: boolean;
  topic?: number;
  group?: string;
  poll?: string[];
  likes?: number;
  shares?: number;
};
export const topics = [
  "سفر وطبيعة",
  "تقنية",
  "تصميم وفنون",
  "أسلوب حياة",
  "ثقافة",
  "رياضة",
];
export const defaults = [50, 50, 50, 50, 50, 50];
export const initial: Person = {
  id: "guest",
  name: "أحمد محمود",
  pic: "/11.jpg",
  handle: "ahmad",
  bio: "",
  weights: defaults,
  mode: "متوازن",
};
export const people: Person[] = [
  ["14", "عمر خالد", "omar.k", "مصوّر رحلات | أبحث عن الجمال في كل مكان"],
  ["47", "سارة علي", "sarah.ali", "مصممة تجارب رقمية"],
  ["60", "يوسف حسن", "youssef", "مطور تطبيقات"],
  ["44", "نور أحمد", "nour", "أحب القهوة والكتب"],
  ["68", "خالد ناصر", "khaled", "مهندس برمجيات"],
  ["32", "ريم محمد", "reem", "مغامرات ورحلات"],
  ["12", "محمد سالم", "m.salem", "مهتم بالفن والتصوير"],
  ["49", "ليلى سمير", "laila", "كاتبة"],
  ["52", "فهد عبدالله", "fahad", "رياضي"],
].map(([id, name, handle, bio], i) => ({
  ...initial,
  id,
  name,
  handle,
  bio,
  pic: `/${id}.jpg`,
  verified: [0, 1, 4, 6].includes(i),
}));
export function seeds(now: number) {
  const row = (
    id: string,
    kind: string,
    uid: string,
    text: string,
    minutes: number,
    target = "",
  ): Entry => ({ id, kind, uid, text, time: now - minutes * 60000, target });
  const groups = [
    "عشاق التصوير",
    "عالم التقنية",
    "سفر ومغامرات",
    "التصميم والإبداع",
    "نادي القرّاء",
  ].map((name, i) => ({
    ...row("g" + i, "group", people[i].id, name, 200),
    media: "/" + ["cam", "city", "desert", "design", "coffee"][i] + ".jpg",
  }));
  const posts = [
    "من أجمل الأماكن اللي زرتها، بحيرة برايس في إيطاليا!\n#سفر  #طبيعة  #إيطاليا",
    "كيف غيّر الذكاء الاصطناعي طريقتكم في التصميم؟ شاركوني أدواتكم المفضلة.\n#الذكاء_الاصطناعي  #تصميم",
    "مستقبل الأجهزة الذكية يبدأ من هنا.\n#تقنية  #الذكاء_الاصطناعي",
    "قهوة وكتاب جديد، كيف تقضون صباحكم؟\n#قهوة  #قراءة",
    "التصوير الليلي يحتاج إلى الصبر قبل المعدات.\n#تصوير  #تقنية",
    "إذا خيّروك بين البحر والجبال، ماذا تختار؟\n#سفر  #طبيعة",
    "المساحات المفتوحة والإضاءة الطبيعية سرّ الإبداع.\n#تصميم  #تصوير",
    "أفضل وقت للقراءة بالنسبة لي قبل النوم. ماذا عنكم؟\n#قراءة",
    "الجري على الشاطئ بداية رائعة ليوم جديد.\n#رياضة",
  ].map((t, i) => ({
    ...row(
      "p" + i,
      "post",
      people[i].id,
      t,
      [12, 26, 45, 91, 122, 189, 261, 310, 515][i],
    ),
    topic: [0, 2, 1, 3, 1, 0, 2, 4, 5][i],
    group: ["g2", "g3", "g1", "", "g0", "g2", "g3", "g4", ""][i],
    media:
      i === 7
        ? ""
        : "/" +
          [
            "alps",
            "design",
            "tech",
            "coffee",
            "city",
            "desert",
            "work",
            "",
            "sea",
          ][i] +
          ".jpg",
    likes: [348, 192, 136, 92, 87, 76, 65, 54, 33][i],
    shares: 18 - i,
    poll: i === 5 ? ["البحر", "الجبال"] : undefined,
  }));
  return [
    ...groups,
    ...posts,
    ...["بين الجبال | Alvin David", "فوق السحاب | Ahmet Mert"].map((t, i) => ({
      ...row("v" + i, "post", i ? "32" : "14", t, 850 + i * 35),
      video: true,
      media: "/r" + (i + 1) + ".mp4",
      topic: 0,
    })),
    ...["47", "60", "44", "14", "32", "68", "49", "12", "52"].map((id, i) => ({
      ...row("s" + i, "story", id, "", 30 + i * 12),
      media:
        "/" +
        [
          "coffee",
          "city",
          "sea",
          "alps",
          "desert",
          "work",
          "design",
          "cam",
          "tech",
        ][i] +
        ".jpg",
    })),
    ...[
      "رائع جداً!",
      "التفاصيل والألوان جميلة",
      "أضيفها إلى قائمة رحلاتي القادمة",
    ].map((t, i) => row("c" + i, "comment", people[i + 1].id, t, 4 + i, "p0")),
  ];
}

/* Added: smart people recommendations + nearby filtering */
export function recommendPeople(me: Person, users: Person[], followed: Set<string>) {
  return users
    .filter((u) => u.id !== me.id && !followed.has(u.id))
    .map((u) => {
      let score = 0; const reasons: string[] = [];
      const shared = topics.filter((_, i) => (me.weights[i] || 0) > 55 && (u.weights[i] || 0) > 55);
      score += shared.length * 18;
      if (shared.length) reasons.push("اهتمام مشترك: " + shared.join("، "));
      if (me.city && u.city === me.city) { score += 30; reasons.push("🏙️ مدينتك"); }
      else if (me.country && u.country === me.country) { score += 16; reasons.push("🏳️ دولتك"); }
      if (u.verified) score += 6;
      return { user: u, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}
export function nearbyPeople(me: Person, users: Person[], country = "") {
  return users.filter((u) => u.id !== me.id &&
    (country ? u.country === country : (me.city && u.city === me.city) || (me.country && u.country === me.country)));
}

// 2 few-shot translation examples per target language.
// Sentences chosen for universal travel relevance:
//   S1: "Where is the nearest hospital?"
//   S2: "I would like a glass of water, please."

type FewShotPair = {src: string; tgt: string};

export const FEWSHOT_EXAMPLES: Record<string, FewShotPair[]> = {
  // ── Europe ──────────────────────────────────────────────
  en: [
    {src: '最近的医院在哪里？', tgt: 'Where is the nearest hospital?'},
    {src: '请给我一杯水。', tgt: 'I would like a glass of water, please.'},
  ],
  es: [
    {src: 'Where is the nearest hospital?', tgt: '¿Dónde está el hospital más cercano?'},
    {src: 'I would like a glass of water, please.', tgt: 'Me gustaría un vaso de agua, por favor.'},
  ],
  fr: [
    {src: 'Where is the nearest hospital?', tgt: "Où est l'hôpital le plus proche ?"},
    {src: 'I would like a glass of water, please.', tgt: "Je voudrais un verre d'eau, s'il vous plaît."},
  ],
  pt: [
    {src: 'Where is the nearest hospital?', tgt: 'Onde fica o hospital mais próximo?'},
    {src: 'I would like a glass of water, please.', tgt: 'Eu gostaria de um copo de água, por favor.'},
  ],
  ru: [
    {src: 'Where is the nearest hospital?', tgt: 'Где ближайшая больница?'},
    {src: 'I would like a glass of water, please.', tgt: 'Я хотел бы стакан воды, пожалуйста.'},
  ],
  de: [
    {src: 'Where is the nearest hospital?', tgt: 'Wo ist das nächste Krankenhaus?'},
    {src: 'I would like a glass of water, please.', tgt: 'Ich hätte gerne ein Glas Wasser, bitte.'},
  ],
  it: [
    {src: 'Where is the nearest hospital?', tgt: "Dov'è l'ospedale più vicino?"},
    {src: 'I would like a glass of water, please.', tgt: "Vorrei un bicchiere d'acqua, per favore."},
  ],
  pl: [
    {src: 'Where is the nearest hospital?', tgt: 'Gdzie jest najbliższy szpital?'},
    {src: 'I would like a glass of water, please.', tgt: 'Poproszę szklankę wody.'},
  ],
  uk: [
    {src: 'Where is the nearest hospital?', tgt: 'Де найближча лікарня?'},
    {src: 'I would like a glass of water, please.', tgt: 'Я хотів би склянку води, будь ласка.'},
  ],
  nl: [
    {src: 'Where is the nearest hospital?', tgt: 'Waar is het dichtstbijzijnde ziekenhuis?'},
    {src: 'I would like a glass of water, please.', tgt: 'Ik wil graag een glas water, alstublieft.'},
  ],
  ro: [
    {src: 'Where is the nearest hospital?', tgt: 'Unde este cel mai apropiat spital?'},
    {src: 'I would like a glass of water, please.', tgt: 'Aș dori un pahar cu apă, vă rog.'},
  ],
  el: [
    {src: 'Where is the nearest hospital?', tgt: 'Πού είναι το πλησιέστερο νοσοκομείο;'},
    {src: 'I would like a glass of water, please.', tgt: 'Θα ήθελα ένα ποτήρι νερό, παρακαλώ.'},
  ],
  hu: [
    {src: 'Where is the nearest hospital?', tgt: 'Hol van a legközelebbi kórház?'},
    {src: 'I would like a glass of water, please.', tgt: 'Kérek egy pohár vizet, legyen szíves.'},
  ],
  cs: [
    {src: 'Where is the nearest hospital?', tgt: 'Kde je nejbližší nemocnice?'},
    {src: 'I would like a glass of water, please.', tgt: 'Chtěl bych sklenici vody, prosím.'},
  ],
  sr: [
    {src: 'Where is the nearest hospital?', tgt: 'Где је најближа болница?'},
    {src: 'I would like a glass of water, please.', tgt: 'Желео бих чашу воде, молим.'},
  ],
  sv: [
    {src: 'Where is the nearest hospital?', tgt: 'Var ligger närmaste sjukhus?'},
    {src: 'I would like a glass of water, please.', tgt: 'Jag skulle vilja ha ett glas vatten, tack.'},
  ],
  bg: [
    {src: 'Where is the nearest hospital?', tgt: 'Къде е най-близката болница?'},
    {src: 'I would like a glass of water, please.', tgt: 'Бих искал чаша вода, моля.'},
  ],
  hy: [
    {src: 'Where is the nearest hospital?', tgt: 'Որdelays delays delays?'},
    {src: 'I would like a glass of water, please.', tgt: 'Delays delays delays delays delays.'},
  ],
  da: [
    {src: 'Where is the nearest hospital?', tgt: 'Hvor er det nærmeste hospital?'},
    {src: 'I would like a glass of water, please.', tgt: 'Jeg vil gerne have et glas vand, tak.'},
  ],
  fi: [
    {src: 'Where is the nearest hospital?', tgt: 'Missä on lähin sairaala?'},
    {src: 'I would like a glass of water, please.', tgt: 'Haluaisin lasin vettä, kiitos.'},
  ],
  no: [
    {src: 'Where is the nearest hospital?', tgt: 'Hvor er det nærmeste sykehuset?'},
    {src: 'I would like a glass of water, please.', tgt: 'Jeg vil gjerne ha et glass vann, takk.'},
  ],
  sk: [
    {src: 'Where is the nearest hospital?', tgt: 'Kde je najbližšia nemocnica?'},
    {src: 'I would like a glass of water, please.', tgt: 'Chcel by som pohár vody, prosím.'},
  ],
  hr: [
    {src: 'Where is the nearest hospital?', tgt: 'Gdje je najbliža bolnica?'},
    {src: 'I would like a glass of water, please.', tgt: 'Želio bih čašu vode, molim.'},
  ],
  ka: [
    {src: 'Where is the nearest hospital?', tgt: 'სად არის უახლოესი საავადმყოფო?'},
    {src: 'I would like a glass of water, please.', tgt: 'ერთი ჭიქა წყალი მინდა, გთხოვთ.'},
  ],
  lt: [
    {src: 'Where is the nearest hospital?', tgt: 'Kur yra artimiausia ligoninė?'},
    {src: 'I would like a glass of water, please.', tgt: 'Norėčiau stiklinę vandens, prašau.'},
  ],
  sl: [
    {src: 'Where is the nearest hospital?', tgt: 'Kje je najbližja bolnišnica?'},
    {src: 'I would like a glass of water, please.', tgt: 'Želel bi kozarec vode, prosim.'},
  ],
  lv: [
    {src: 'Where is the nearest hospital?', tgt: 'Kur ir tuvākā slimnīca?'},
    {src: 'I would like a glass of water, please.', tgt: 'Es vēlētos glāzi ūdens, lūdzu.'},
  ],
  et: [
    {src: 'Where is the nearest hospital?', tgt: 'Kus on lähim haigla?'},
    {src: 'I would like a glass of water, please.', tgt: 'Ma sooviksin klaasi vett, palun.'},
  ],

  // ── East Asia ───────────────────────────────────────────
  zh: [
    {src: 'Where is the nearest hospital?', tgt: '最近的医院在哪里？'},
    {src: 'I would like a glass of water, please.', tgt: '请给我一杯水。'},
  ],
  ja: [
    {src: 'Where is the nearest hospital?', tgt: '一番近い病院はどこですか？'},
    {src: 'I would like a glass of water, please.', tgt: '水を一杯ください。'},
  ],
  ko: [
    {src: 'Where is the nearest hospital?', tgt: '가장 가까운 병원이 어디에 있나요?'},
    {src: 'I would like a glass of water, please.', tgt: '물 한 잔 주세요.'},
  ],

  // ── South Asia ──────────────────────────────────────────
  hi: [
    {src: 'Where is the nearest hospital?', tgt: 'सबसे नज़दीकी अस्पताल कहाँ है?'},
    {src: 'I would like a glass of water, please.', tgt: 'कृपया मुझे एक गिलास पानी दीजिए।'},
  ],
  ur: [
    {src: 'Where is the nearest hospital?', tgt: 'سب سے قریب ہسپتال کہاں ہے؟'},
    {src: 'I would like a glass of water, please.', tgt: 'براہ کرم مجھے ایک گلاس پانی دیں۔'},
  ],
  ne: [
    {src: 'Where is the nearest hospital?', tgt: 'सबैभन्दा नजिकको अस्पताल कहाँ छ?'},
    {src: 'I would like a glass of water, please.', tgt: 'कृपया मलाई एक गिलास पानी दिनुहोस्।'},
  ],

  // ── Southeast Asia ──────────────────────────────────────
  vi: [
    {src: 'Where is the nearest hospital?', tgt: 'Bệnh viện gần nhất ở đâu?'},
    {src: 'I would like a glass of water, please.', tgt: 'Cho tôi một ly nước, xin cảm ơn.'},
  ],
  th: [
    {src: 'Where is the nearest hospital?', tgt: 'โรงพยาบาลที่ใกล้ที่สุดอยู่ที่ไหน?'},
    {src: 'I would like a glass of water, please.', tgt: 'ขอน้ำหนึ่งแก้วครับ'},
  ],
  id: [
    {src: 'Where is the nearest hospital?', tgt: 'Di mana rumah sakit terdekat?'},
    {src: 'I would like a glass of water, please.', tgt: 'Saya mau segelas air, tolong.'},
  ],
  ms: [
    {src: 'Where is the nearest hospital?', tgt: 'Di manakah hospital yang paling dekat?'},
    {src: 'I would like a glass of water, please.', tgt: 'Saya ingin segelas air, tolong.'},
  ],
  tl: [
    {src: 'Where is the nearest hospital?', tgt: 'Saan ang pinakamalapit na ospital?'},
    {src: 'I would like a glass of water, please.', tgt: 'Gusto ko po ng isang basong tubig.'},
  ],
  my: [
    {src: 'Where is the nearest hospital?', tgt: 'အနီးဆုံးဆေးရုံက ဘယ်မှာလဲ?'},
    {src: 'I would like a glass of water, please.', tgt: 'ရေတစ်ခွက်ပေးပါ။'},
  ],
  lo: [
    {src: 'Where is the nearest hospital?', tgt: 'ໂຮງໝໍທີ່ໃກ້ທີ່ສຸດຢູ່ໃສ?'},
    {src: 'I would like a glass of water, please.', tgt: 'ຂໍນ້ຳໜຶ່ງຈອກແດ່.'},
  ],
  km: [
    {src: 'Where is the nearest hospital?', tgt: 'មន្ទីរពេទ្យជិតបំផុតនៅឯណា?'},
    {src: 'I would like a glass of water, please.', tgt: 'សូមទឹកមួយកែវ។'},
  ],

  // ── Central Asia ────────────────────────────────────────
  uz: [
    {src: 'Where is the nearest hospital?', tgt: "Eng yaqin kasalxona qayerda?"},
    {src: 'I would like a glass of water, please.', tgt: "Iltimos, bir stakan suv bering."},
  ],
  kk: [
    {src: 'Where is the nearest hospital?', tgt: 'Ең жақын аурухана қайда?'},
    {src: 'I would like a glass of water, please.', tgt: 'Бір стақан су беріңізші.'},
  ],
  az: [
    {src: 'Where is the nearest hospital?', tgt: 'Ən yaxın xəstəxana haradadır?'},
    {src: 'I would like a glass of water, please.', tgt: 'Zəhmət olmasa, bir stəkan su istəyirəm.'},
  ],
  mn: [
    {src: 'Where is the nearest hospital?', tgt: 'Хамгийн ойр эмнэлэг хаана байна вэ?'},
    {src: 'I would like a glass of water, please.', tgt: 'Нэг стакан ус өгнө үү.'},
  ],

  // ── Middle East ─────────────────────────────────────────
  ar: [
    {src: 'Where is the nearest hospital?', tgt: 'أين أقرب مستشفى؟'},
    {src: 'I would like a glass of water, please.', tgt: 'أريد كوب ماء من فضلك.'},
  ],
  he: [
    {src: 'Where is the nearest hospital?', tgt: 'איפה בית החולים הקרוב ביותר?'},
    {src: 'I would like a glass of water, please.', tgt: 'הייתי רוצה כוס מים, בבקשה.'},
  ],
  fa: [
    {src: 'Where is the nearest hospital?', tgt: 'نزدیک‌ترین بیمارستان کجاست؟'},
    {src: 'I would like a glass of water, please.', tgt: 'لطفاً یک لیوان آب به من بدهید.'},
  ],
  tr: [
    {src: 'Where is the nearest hospital?', tgt: 'En yakın hastane nerede?'},
    {src: 'I would like a glass of water, please.', tgt: 'Bir bardak su istiyorum, lütfen.'},
  ],
};

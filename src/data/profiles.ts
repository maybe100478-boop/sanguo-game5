// 장수 카드 정보: 태어난 해(나이), 성별, 한 줄 설명, 특기, 보물.
// 태어난 해는 역사 기록 기준, 기록이 없는 장수는 대략으로 정했다. 설명은 우리가 쓴 글.

export type SkillId = "charge" | "wall" | "fire" | "duel" | "plot" | "insight" | "virtue" | "farm" | "build" | "drill";

/** 특기: 실제로 효과가 있다 (효과 숫자는 SKILL_EFFECT) */
export const SKILLS: Record<SkillId, { name: string; desc: string }> = {
  charge:  { name: "돌격", desc: "「돌격」 작전 피해 +15%" },
  wall:    { name: "철벽", desc: "「수비」 작전 때 받는 피해 −15%" },
  fire:    { name: "화공", desc: "화계를 더 자주 놓는다" },
  duel:    { name: "일기", desc: "일기토 때 무력 +10" },
  plot:    { name: "신산", desc: "계략 성공 +10%" },
  insight: { name: "간파", desc: "지키는 도시가 계략에 강해진다 (지력 +10으로 막는다)" },
  virtue:  { name: "인덕", desc: "등용·빼 오기·외교 +10%" },
  farm:    { name: "농정", desc: "개간·상업 +50%" },
  build:   { name: "축성", desc: "성벽 수리 +50%" },
  drill:   { name: "연병", desc: "훈련 +50%" }
};

export const SKILL_EFFECT = { charge: 0.15, wall: 0.15, fireMul: 1.5, duel: 10, plot: 0.1, insight: 10, virtue: 0.1, dev: 1.5 };

export type ItemId = "greenDragon" | "serpentSpear" | "redHare" | "heavenSword" | "blueBlade" | "featherFan";

/** 보물: 전투에서 효과 */
export const ITEMS: Record<ItemId, { name: string; desc: string; duel?: number; power?: number; fire?: number }> = {
  greenDragon:  { name: "청룡언월도", desc: "무게 여든두 근의 큰 칼. 일기토 때 무력 +5", duel: 5 },
  serpentSpear: { name: "장팔사모", desc: "뱀처럼 휜 긴 창. 일기토 때 무력 +5", duel: 5 },
  redHare:      { name: "적토마", desc: "하루 천 리를 달리는 붉은 말. 부대 힘 +8%", power: 0.08 },
  heavenSword:  { name: "의천검", desc: "하늘에 기댄다는 보검. 부대 힘 +5%", power: 0.05 },
  blueBlade:    { name: "청강검", desc: "쇠를 진흙처럼 베는 칼. 일기토 때 무력 +4", duel: 4 },
  featherFan:   { name: "백우선", desc: "흰 깃털 부채. 화계를 더 자주 놓는다", fire: 0.3 }
};

export type Profile = { born: number; gender: "남" | "여"; desc: string; skill: SkillId; item?: ItemId };

const p = (born: number, skill: SkillId, desc: string, item?: ItemId): Profile => ({ born, gender: "남", desc, skill, item });

export const PROFILES: Record<string, Profile> = {
  dongzhuo:   p(139, "drill", "서량의 거친 병사를 이끌고 낙양에 들어와 조정을 손에 쥐었다."),
  lubu:       p(161, "duel", "천하제일의 무용. 그러나 주인을 여러 번 바꾼 사람이다.", "redHare"),
  liru:       p(150, "plot", "동탁 곁에서 꾀를 내는 책사. 냉정하고 수가 깊다."),
  huaxiong:   p(155, "charge", "동탁 군의 맹장. 연합군 장수 여럿을 단칼에 꺾었다."),
  zhangliao:  p(169, "charge", "적은 병력으로 대군을 흔드는 날랜 장수."),
  jiaxu:      p(147, "plot", "한 수 앞을 내다보는 책사. 몸을 지키는 데도 능하다."),
  niufu:      p(150, "drill", "동탁의 사위. 서량 병사를 다그쳐 단련시킨다."),
  yuanshao:   p(154, "virtue", "사대에 걸쳐 높은 벼슬을 지낸 명문가의 맹주."),
  yanliang:   p(160, "duel", "하북 제일을 다투는 용장."),
  wenchou:    p(160, "charge", "안량과 이름을 나란히 하는 하북의 맹장."),
  tianfeng:   p(150, "insight", "바른말을 서슴지 않는 원소의 책사."),
  jushou:     p(155, "insight", "큰 그림을 그릴 줄 아는 하북의 지략가."),
  shenpei:    p(155, "build", "굳은 절개의 관리. 성을 쌓고 지키는 데 빈틈이 없다."),
  zhanghe:    p(167, "wall", "진법에 밝고 물러설 때를 아는 장수."),
  caocao:     p(155, "plot", "난세의 간웅. 사람을 알아보고 쓰는 눈이 남다르다.", "heavenSword"),
  xiahoudun:  p(157, "duel", "조조의 첫 번째 장수. 한쪽 눈을 잃고도 물러서지 않았다."),
  xiahouyuan: p(160, "charge", "사흘 길을 하루에 달리는 날랜 기병의 대장."),
  caoren:     p(168, "wall", "성을 지키면 쉽게 무너지지 않는 조조의 아우."),
  caohong:    p(169, "drill", "조조의 목숨을 구한 적이 있는 충직한 일가."),
  yuejin:     p(160, "charge", "작은 몸집에 담력이 커 늘 먼저 성벽에 오른다."),
  xunyu:      p(163, "farm", "왕을 보좌할 재목. 나라 살림을 맡기면 빈틈이 없다."),
  sunjian:    p(155, "charge", "강동의 호랑이. 황건적과 동탁을 상대로 이름을 떨쳤다."),
  sunce:      p(175, "charge", "젊은 소패왕. 강동을 휩쓸 기세를 지녔다."),
  huanggai:   p(150, "fire", "손씨를 삼대째 섬기는 노장. 불로 적을 칠 줄 안다."),
  chengpu:    p(150, "drill", "손견의 오랜 장수. 병사들이 그를 따른다."),
  handang:    p(155, "wall", "말없이 맡은 자리를 지키는 손씨의 장수."),
  sunquan:    p(182, "virtue", "손견의 둘째 아들. 어려도 사람을 다룰 줄 안다."),
  liubei:     p(161, "virtue", "한 황실의 먼 후손. 사람을 끄는 덕이 있다."),
  guanyu:     p(160, "duel", "긴 수염의 의리 있는 장수. 유비와 형제의 연을 맺었다.", "greenDragon"),
  zhangfei:   p(165, "charge", "고리눈에 범 같은 목소리. 혼자서 다리를 막아선 맹장.", "serpentSpear"),
  jianyong:   p(160, "virtue", "유비의 고향 친구. 말솜씨로 사신 일을 잘 해낸다."),
  zhaoyun:    p(168, "duel", "백마를 탄 상산의 장수. 혼자 적진을 뚫고 나왔다.", "blueBlade"),
  taishici:   p(166, "duel", "활을 잘 쏘고 약속을 목숨처럼 지키는 장수."),
  xuhuang:    p(169, "wall", "큰 도끼를 쓰는 신중한 장수. 법도를 지킨다."),
  xuchu:      p(170, "duel", "범 같은 미치광이라 불린 장사. 주군 곁을 떠나지 않는다."),
  guojia:     p(170, "insight", "상대의 속을 꿰뚫어 보는 젊은 책사."),
  dianwei:    p(160, "wall", "두 자루 쇠창을 쓰는 장사. 주군의 막사를 지킨다."),
  chengyu:    p(141, "plot", "모질고 과감한 꾀를 내는 노련한 책사."),
  xushu:      p(170, "insight", "협객에서 책사가 된 사람. 어머니에 대한 효심이 깊다."),
  zhugeliang: p(181, "fire", "와룡이라 불리는 은자. 천하를 셋으로 나눌 계책을 품었다.", "featherFan"),
  pangtong:   p(179, "plot", "봉추라 불리는 기재. 겉모습과 달리 수가 깊다."),
  weiyan:     p(175, "charge", "용맹하고 자신감이 넘치지만 고집이 세다."),
  huangzhong: p(148, "duel", "늙어서도 활시위를 당기는 백발의 명궁."),
  ganning:    p(175, "charge", "방울 소리를 울리며 강을 누비던 협객 출신 장수."),
  zhouyu:     p(175, "fire", "음악에도 밝은 강동의 미주랑. 불로 대군을 꺾을 재주."),
  lusu:       p(172, "virtue", "재산을 털어 사람을 돕는 넉넉한 책사."),
  zhoutai:    p(170, "wall", "몸의 상처로 충성을 증명한 손씨의 장수."),
  machao:     p(176, "charge", "서량의 비단 같은 장수. 기병 돌격이 날카롭다."),
  menghuo:    p(180, "drill", "남쪽 땅의 왕. 사나운 부족들을 거느린다."),
  mizhu:      p(165, "farm", "서주의 큰 부자. 재산을 내어 주군을 돕는다."),
  sunqian:    p(165, "virtue", "부드러운 말씨로 여러 군주 사이를 오간 사신."),
  liaohua:    p(170, "wall", "황건적 출신에서 일어나 오래 살아남은 장수."),
  gongsunzan: p(152, "charge", "흰 말을 탄 기병 백마의종을 거느린 북방의 장수."),
  tianyu:     p(171, "farm", "변방을 잘 다스리는 젊은 인재. 오랑캐도 그를 따른다."),
  yangang:    p(160, "charge", "공손찬의 기병을 이끄는 장수."),
  liubiao:    p(142, "virtue", "학문을 아끼는 형주의 군주. 다툼보다 평화를 바란다."),
  caimao:     p(155, "drill", "형주 수군을 이끄는 채씨 가문의 장수."),
  kuaiyue:    p(160, "plot", "형주의 이름난 책사. 사람과 형세를 보는 눈이 있다."),
  huangzu:    p(150, "wall", "강가 요새를 지키는 유표의 장수."),
  wenpin:     p(165, "wall", "형주 북쪽 문을 지키는 성실한 장수."),
  yuanshu:    p(155, "virtue", "원소의 아우. 옥새를 손에 넣고 황제를 꿈꾼다."),
  jiling:     p(160, "duel", "세 갈래 창을 쓰는 원술의 맹장."),
  zhangxun:   p(160, "charge", "원술의 대장군. 군을 거칠게 몰아붙인다."),
  yanghong:   p(160, "plot", "원술 곁에서 꾀를 내는 장사."),
  madeng:     p(156, "drill", "강족과 가까운 서량의 장수. 기병을 잘 기른다."),
  pangde:     p(170, "duel", "관을 짊어지고 싸울 만큼 굳센 서량의 장수."),
  hansui:     p(145, "plot", "서량에서 오래 살아남은 노회한 군벌."),
  liuzhang:   p(162, "virtue", "익주를 물려받은 온화한 군주."),
  zhangren:   p(160, "wall", "익주 제일의 장수. 매복과 수비에 능하다."),
  yanyan:     p(150, "wall", "늙어서도 굽히지 않는 파군의 장수."),
  huangquan:  p(165, "insight", "익주의 바른말 하는 신하. 형세를 잘 읽는다."),
  fazheng:    p(176, "plot", "기묘한 꾀를 내는 익주의 책사. 은혜와 원수를 잊지 않는다."),
  yufan:      p(164, "insight", "역학과 의술에 밝은 강동의 선비."),
  jiangqin:   p(168, "wall", "강동의 수군 장수. 묵묵히 자리를 지킨다."),
  zhangsong:  p(165, "farm", "볼품없는 겉모습과 달리 기억력이 뛰어난 익주의 관리.")
};

export const skillOf = (id: string): SkillId => PROFILES[id].skill;
export const hasSkill = (id: string | null | undefined, skill: SkillId) => !!id && PROFILES[id]?.skill === skill;
export const itemOf = (id: string | null | undefined) => (id && PROFILES[id]?.item ? ITEMS[PROFILES[id].item!] : null);

// Sơ đồ mẫu cho sân 5 và sân 7. Toạ độ 0–1: y = 0 là khung thành đối phương, y = 1 là khung thành nhà.

export const POSITION_COLORS = ['#FFFFFF', '#FAC775', '#EF9F27', '#E24B4A', '#378ADD', '#7F77DD', '#ED93B1', '#2C2C2A'];
export const DEFAULT_COLOR = '#FFFFFF';
export const OPPONENT_COLOR = '#E24B4A';

const ROLES = {
  TM: 'Hô hàng thủ, phát bóng nhanh ra hai cánh, không phát bóng bổng vô hướng.',
  HV: 'Chốt chặn cuối, không dâng quá giữa sân, kèm tiền đạo đối phương.',
  HVT: 'Giữ cánh trái phần sân nhà, theo người bên cánh đó, chỉ dâng khi đồng đội lùi bù.',
  HVP: 'Giữ cánh phải phần sân nhà, theo người bên cánh đó, chỉ dâng khi đồng đội lùi bù.',
  CT: 'Dâng biên trái khi có bóng, lùi về hỗ trợ phòng ngự khi mất bóng.',
  CP: 'Dâng biên phải khi có bóng, lùi về hỗ trợ phòng ngự khi mất bóng.',
  TV: 'Nhận bóng từ hàng thủ, chia bóng ra cánh, mất bóng thì pressing ngay.',
  TVT: 'Kiểm soát giữa sân lệch trái, nối hàng thủ với tấn công, lùi về khi mất bóng.',
  TVP: 'Kiểm soát giữa sân lệch phải, nối hàng thủ với tấn công, lùi về khi mất bóng.',
  TVPN: 'Đứng trước hàng thủ, cắt bóng và đánh chặn, chuyền đơn giản, ít dâng.',
  TĐ: 'Đứng cao làm tường, dứt điểm, mất bóng thì ép người cầm bóng đầu tiên.',
  TĐT: 'Hoạt động lệch trái hàng công, chạy chỗ sau lưng hậu vệ, sẵn sàng dứt điểm.',
  TĐP: 'Hoạt động lệch phải hàng công, chạy chỗ sau lưng hậu vệ, sẵn sàng dứt điểm.',
};

function f(field, name, list) {
  return {
    id: `${field}-${name}`,
    field,
    name,
    positions: list.map(([key, x, y]) => ({ key, label: key, x, y, role: ROLES[key] })),
  };
}

export const FORMATIONS = [
  f(5, '1-2-1', [['TM', .5, .9], ['HV', .5, .68], ['CT', .2, .47], ['CP', .8, .47], ['TĐ', .5, .15]]),
  f(5, '2-2', [['TM', .5, .9], ['HVT', .3, .68], ['HVP', .7, .68], ['TĐT', .3, .3], ['TĐP', .7, .3]]),
  f(5, '2-1-1', [['TM', .5, .9], ['HVT', .3, .7], ['HVP', .7, .7], ['TV', .5, .47], ['TĐ', .5, .18]]),
  f(5, '3-1', [['TM', .5, .9], ['HVT', .2, .65], ['HV', .5, .7], ['HVP', .8, .65], ['TĐ', .5, .25]]),
  f(7, '2-3-1', [['TM', .5, .92], ['HVT', .32, .74], ['HVP', .68, .74], ['CT', .15, .48], ['TV', .5, .5], ['CP', .85, .48], ['TĐ', .5, .17]]),
  f(7, '3-2-1', [['TM', .5, .92], ['HVT', .2, .72], ['HV', .5, .72], ['HVP', .8, .72], ['TVT', .33, .48], ['TVP', .67, .48], ['TĐ', .5, .17]]),
  f(7, '2-1-2-1', [['TM', .5, .92], ['HVT', .32, .74], ['HVP', .68, .74], ['TVPN', .5, .6], ['CT', .2, .4], ['CP', .8, .4], ['TĐ', .5, .17]]),
  f(7, '3-1-2', [['TM', .5, .92], ['HVT', .2, .72], ['HV', .5, .72], ['HVP', .8, .72], ['TV', .5, .5], ['TĐT', .32, .2], ['TĐP', .68, .2]]),
];

export function getFormations(field) {
  return FORMATIONS.filter(x => x.field === field);
}

export function getFormation(id) {
  return FORMATIONS.find(x => x.id === id);
}

const DARK_COLORS = ['#2C2C2A', '#E24B4A', '#378ADD', '#7F77DD'];
/** Màu chữ đặt trên vòng tròn vị trí có màu `color`. */
export function textColorFor(color) {
  return DARK_COLORS.includes(String(color).toUpperCase()) ? '#FFFFFF' : '#173404';
}

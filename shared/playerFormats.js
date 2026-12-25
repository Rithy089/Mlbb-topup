export const mcggId = /^\d{5,12}$/;
export const hokId = /^\d{6,20}$/;
const riotId = /^[^\s#](?:[^\s#]| )*[^\s#]#[A-Za-z0-9]{2,6}$/u;

export function validRiotId(id) {
  const length = Array.from(id.split("#", 1)[0]).length;
  return length >= 2 && length <= 16 && riotId.test(id);
}

export function genshinServer(uid) {
  if (/^18\d{8}$/.test(uid)) return "Asia";
  if (!/^\d{9}$/.test(uid)) return undefined;
  return { 6: "America", 7: "Europe", 8: "Asia", 9: "TW/HK/MO" }[uid[0]];
}

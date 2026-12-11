import { customAlphabet } from "nanoid";
const alpha = customAlphabet("0123456789abcdefghijkmnpqrstuvwxyz", 16);
const token = customAlphabet("0123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", 32);
export const newId = (prefix = "") => (prefix ? prefix + "_" : "") + alpha();
export const newToken = () => token();

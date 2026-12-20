import sharp from "sharp";
import jsQR from "jsqr";
import { badRequest } from "../utils/errors";

export interface TlvMap {
  [tag: string]: string;
}

export function parseTlv(raw: string): TlvMap {
  const result: TlvMap = {};
  let index = 0;
  while (index < raw.length) {
    if (index + 4 > raw.length) throw badRequest("Format TLV QRIS tidak valid");
    const tag = raw.slice(index, index + 2);
    const length = Number(raw.slice(index + 2, index + 4));
    if (!Number.isInteger(length) || index + 4 + length > raw.length) {
      throw badRequest("Format TLV QRIS tidak valid");
    }
    result[tag] = raw.slice(index + 4, index + 4 + length);
    index += 4 + length;
  }
  return result;
}

export function computeCrc16Ccitt(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0
        ? ((crc << 1) ^ 0x1021) & 0xffff
        : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function validateStaticQris(rawString: string) {
  if (!rawString || rawString.length < 8 || rawString.slice(-8, -4) !== "6304") {
    throw badRequest("QRIS tidak memiliki format TLV CRC yang valid");
  }
  const tlv = parseTlv(rawString);
  const crc = tlv["63"];
  if (crc && rawString.slice(-4) !== crc) throw badRequest("CRC16 QRIS tidak valid");
  const payload = rawString.slice(0, -8);
  if (computeCrc16Ccitt(payload + "6304") !== crc) throw badRequest("CRC16 QRIS tidak valid");
  if (tlv["00"] !== "01") throw badRequest("Payload Format Indicator QRIS tidak valid");
  if (tlv["01"] !== "11") throw badRequest("QRIS harus berupa QRIS statis");
  return true;
}

export function generateNominalQris(rawStaticString: string, totalBayar: bigint) {
  validateStaticQris(rawStaticString);
  const tlv = parseTlv(rawStaticString);
  delete tlv["63"];
  tlv["01"] = "12";
  tlv["54"] = totalBayar.toString();

  let payload = "";
  for (const tag of Object.keys(tlv).sort()) {
    const value = tlv[tag];
    payload += `${tag}${value.length.toString().padStart(2, "0")}${value}`;
  }
  const crcPayload = `${payload}6304`;
  return `${crcPayload}${computeCrc16Ccitt(crcPayload)}`;
}

export async function decodeQrFromImageBuffer(buffer: Buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const qr = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  if (!qr?.data) throw badRequest("Gambar tidak berisi QR valid");
  return qr.data;
}

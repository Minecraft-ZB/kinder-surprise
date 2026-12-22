/**
 * 纯 Node.js 内置 Buffer 实现的 PNG chunk 解析、CRC32 校验与 SillyTavern 角色卡 payload 编解码器。
 * 零第三方依赖，保留原始图像壳（IHDR/sRGB/gAMA/pHYs/IDAT/IEND）字节并在 IEND 前注入 chara 与 ccv3 tEXt chunk。
 */

export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/**
 * 计算 Buffer 的标准 IEEE 802.3 CRC32（无符号 32 位整数）。
 * @param {Buffer|Uint8Array} buffer
 * @returns {number}
 */
export function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    c = CRC32_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * 验证 PNG 签名并逐块解析全部 chunk 与 CRC32。
 * @param {Buffer} buffer
 */
export function parsePng(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    throw new TypeError('parsePng 需要传入 Buffer');
  }
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('无效的 PNG 文件头签名');
  }

  const chunks = [];
  let offset = 8;
  let index = 0;
  let allCrcOk = true;
  let iendIndex = -1;

  while (offset < buffer.length) {
    if (offset + 12 > buffer.length) {
      throw new Error(`PNG chunk #${index} 在偏移 ${offset} 处头部被截断`);
    }
    const length = buffer.readUInt32BE(offset);
    const totalLen = 12 + length;
    if (offset + totalLen > buffer.length) {
      throw new Error(`PNG chunk #${index} 在偏移 ${offset} 处数据被截断（声明长度 ${length}）`);
    }

    const typeBuf = buffer.subarray(offset + 4, offset + 8);
    const type = typeBuf.toString('ascii');
    if (!/^[A-Za-z]{4}$/.test(type)) {
      throw new Error(`PNG chunk #${index} 类型非法: ${JSON.stringify(type)}`);
    }

    const data = buffer.subarray(offset + 8, offset + 8 + length);
    const storedCrc = buffer.readUInt32BE(offset + 8 + length);
    const expectedCrc = crc32(buffer.subarray(offset + 4, offset + 8 + length));
    const crcOk = storedCrc === expectedCrc;
    if (!crcOk) {
      allCrcOk = false;
    }

    let textKeyword = null;
    if (type === 'tEXt') {
      const nul = data.indexOf(0);
      if (nul > 0) {
        textKeyword = data.subarray(0, nul).toString('latin1');
      }
    }

    chunks.push({
      index,
      type,
      length,
      offset,
      data,
      storedCrc,
      expectedCrc,
      crcOk,
      textKeyword,
      rawChunk: buffer.subarray(offset, offset + totalLen),
    });

    if (type === 'IEND' && iendIndex === -1) {
      iendIndex = index;
    }

    offset += totalLen;
    index++;
  }

  const trailingBytes = buffer.length - offset;
  const startsWithIhdr = chunks.length > 0 && chunks[0].type === 'IHDR';
  const lastChunk = chunks.length > 0 ? chunks[chunks.length - 1] : null;
  const endsWithIend = Boolean(
    lastChunk &&
    lastChunk.type === 'IEND' &&
    lastChunk.length === 0 &&
    iendIndex === chunks.length - 1 &&
    trailingBytes === 0
  );

  return {
    hasValidSignature: true,
    startsWithIhdr,
    endsWithIend,
    trailingBytes,
    allCrcOk,
    chunks,
  };
}

/**
 * 解码单个 tEXt chunk。
 * @param {{ type: string, data: Buffer, index?: number }} chunk
 */
export function decodeTextChunk(chunk) {
  if (chunk.type !== 'tEXt') {
    throw new Error(`期望 tEXt chunk，实际为 ${chunk.type}`);
  }
  const nul = chunk.data.indexOf(0);
  if (nul <= 0) {
    throw new Error(`tEXt chunk #${chunk.index ?? '?'} 缺少关键字 NUL 分隔符`);
  }
  const keyword = chunk.data.subarray(0, nul).toString('latin1');
  const textBuf = chunk.data.subarray(nul + 1);
  const text = textBuf.toString('latin1');
  return { keyword, text, textBuf };
}

/**
 * 从 PNG Buffer 完整校验并提取 chara 与 ccv3 两个角色卡 payload。
 * @param {Buffer} pngBuffer
 */
export function decodeCardPayloads(pngBuffer) {
  const parsed = parsePng(pngBuffer);
  if (!parsed.startsWithIhdr) {
    throw new Error('PNG 首个 chunk 不是 IHDR');
  }
  if (!parsed.endsWithIend) {
    throw new Error(`PNG 未正确以空 IEND chunk 结尾（trailingBytes=${parsed.trailingBytes}）`);
  }
  if (!parsed.allCrcOk) {
    const bad = parsed.chunks.filter((c) => !c.crcOk).map((c) => `#${c.index}(${c.type})`);
    throw new Error(`PNG 存在 CRC32 校验失败的 chunk: ${bad.join(', ')}`);
  }

  const payloads = {};
  for (const chunk of parsed.chunks) {
    if (chunk.type !== 'tEXt') continue;
    const { keyword, text } = decodeTextChunk(chunk);
    if (keyword !== 'chara' && keyword !== 'ccv3') continue;
    if (Object.prototype.hasOwnProperty.call(payloads, keyword)) {
      throw new Error(`PNG 中出现重复的 ${keyword} tEXt chunk（#${chunk.index}）`);
    }
    if (text.length === 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4 !== 0) {
      throw new Error(`PNG 中 ${keyword} chunk 的 Base64 数据格式非法`);
    }
    const jsonBuffer = Buffer.from(text, 'base64');
    const jsonText = jsonBuffer.toString('utf8');
    let jsonObject;
    try {
      jsonObject = JSON.parse(jsonText);
    } catch (err) {
      throw new Error(`PNG 中 ${keyword} chunk 解码后不是合法 JSON: ${err.message}`);
    }
    payloads[keyword] = {
      chunkIndex: chunk.index,
      chunkLength: chunk.length,
      base64Length: text.length,
      jsonBuffer,
      jsonText,
      jsonObject,
    };
  }

  return { parsed, payloads };
}

/**
 * 构造任意 PNG chunk（含长度、类型、数据与 CRC32）。
 * @param {string} type 4 字节 ASCII chunk 类型
 * @param {Buffer} dataBuf
 * @returns {Buffer}
 */
export function createChunk(type, dataBuf) {
  if (typeof type !== 'string' || !/^[A-Za-z]{4}$/.test(type)) {
    throw new Error(`非法 PNG chunk 类型: ${JSON.stringify(type)}`);
  }
  if (!Buffer.isBuffer(dataBuf)) {
    throw new TypeError('createChunk 的 dataBuf 必须为 Buffer');
  }
  const out = Buffer.allocUnsafe(12 + dataBuf.length);
  out.writeUInt32BE(dataBuf.length, 0);
  out.write(type, 4, 4, 'ascii');
  dataBuf.copy(out, 8);
  const checksum = crc32(out.subarray(4, 8 + dataBuf.length));
  out.writeUInt32BE(checksum, 8 + dataBuf.length);
  return out;
}

/**
 * 构造 PNG tEXt chunk（keyword + 0x00 + latin1 text）。
 * @param {string} keyword
 * @param {string} text
 * @returns {Buffer}
 */
export function createTextChunk(keyword, text) {
  if (typeof keyword !== 'string' || keyword.length < 1 || keyword.length > 79 || keyword.includes('\0')) {
    throw new Error(`非法 tEXt keyword: ${JSON.stringify(keyword)}`);
  }
  const kwBuf = Buffer.from(keyword, 'latin1');
  const textBuf = Buffer.from(text, 'latin1');
  const data = Buffer.allocUnsafe(kwBuf.length + 1 + textBuf.length);
  kwBuf.copy(data, 0);
  data[kwBuf.length] = 0x00;
  textBuf.copy(data, kwBuf.length + 1);
  return createChunk('tEXt', data);
}

/**
 * 从封面图像壳 PNG 提取非 chara/ccv3 chunk，在 IEND 前注入 chara 与 ccv3 两个 tEXt chunk。
 * @param {Buffer} shellPngBuffer 源封面 PNG（如 src/card/cover.png）
 * @param {Buffer} cardJsonBuffer 角色卡 UTF-8 JSON 字节流
 * @returns {Buffer}
 */
export function embedCardIntoPng(shellPngBuffer, cardJsonBuffer) {
  const parsed = parsePng(shellPngBuffer);
  if (!parsed.startsWithIhdr || !parsed.endsWithIend || !parsed.allCrcOk) {
    throw new Error('源 PNG 图像壳校验失败，无法安全注入角色卡 payload');
  }
  if (!Buffer.isBuffer(cardJsonBuffer)) {
    throw new TypeError('cardJsonBuffer 必须为 Buffer');
  }

  const preIendChunks = [];
  let iendRawChunk = null;

  for (const chunk of parsed.chunks) {
    if (chunk.type === 'IEND') {
      iendRawChunk = chunk.rawChunk;
      continue;
    }
    if (chunk.type === 'tEXt' && (chunk.textKeyword === 'chara' || chunk.textKeyword === 'ccv3')) {
      continue;
    }
    preIendChunks.push(chunk.rawChunk);
  }

  if (!iendRawChunk) {
    throw new Error('源 PNG 缺少 IEND chunk');
  }

  const base64Payload = cardJsonBuffer.toString('base64');
  const charaChunk = createTextChunk('chara', base64Payload);
  const ccv3Chunk = createTextChunk('ccv3', base64Payload);

  return Buffer.concat([PNG_SIGNATURE, ...preIendChunks, charaChunk, ccv3Chunk, iendRawChunk]);
}

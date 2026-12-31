/**
 * Serverless Peer-to-Peer WebRTC DataChannel module for Chess 2.
 * Uses compact copy-paste Offer/Answer codes (optional #join=<CODE> URL)
 * with no backend or external dependencies.
 */

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const ICE_GATHER_TIMEOUT_MS = 2500;
const PREFIX_ZIP = "C2Z:";
const PREFIX_PLAIN = "C2P:";

function bytesToBase64Url(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(b64url) {
  const normalized = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 ? "=".repeat(4 - (normalized.length % 4)) : "";
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodeSignalPayload(payload) {
  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream === "function") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const writer = cs.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return PREFIX_ZIP + bytesToBase64Url(new Uint8Array(buf));
    } catch {
      // Fall back to plain base64url if compression fails
    }
  }

  return PREFIX_PLAIN + bytesToBase64Url(rawBytes);
}

export function extractSignalCode(rawInput) {
  if (typeof rawInput !== "string") return "";
  const trimmed = rawInput.trim();
  if (!trimmed) return "";

  const hashMatch = trimmed.match(/#join=([A-Za-z0-9:_\-]+)/);
  if (hashMatch) {
    return hashMatch[1];
  }

  const queryMatch = trimmed.match(/[?&]join=([A-Za-z0-9:_\-]+)/);
  if (queryMatch) {
    return queryMatch[1];
  }

  return trimmed.replace(/\s+/g, "");
}

export async function decodeSignalPayload(rawInput) {
  const code = extractSignalCode(rawInput);
  if (!code) {
    throw new Error("Bitte einen Einladungs- oder Antwort-Code eingeben.");
  }

  let jsonBytes;
  try {
    if (code.startsWith(PREFIX_ZIP)) {
      if (typeof DecompressionStream !== "function") {
        throw new Error("Browser unterstützt keine Dekomprimierung für diesen Code.");
      }
      const compressed = base64UrlToBytes(code.slice(PREFIX_ZIP.length));
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(compressed);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      jsonBytes = new Uint8Array(buf);
    } else if (code.startsWith(PREFIX_PLAIN)) {
      jsonBytes = base64UrlToBytes(code.slice(PREFIX_PLAIN.length));
    } else {
      throw new Error("Unbekanntes Code-Format.");
    }
  } catch (err) {
    if (err.message && err.message.includes("Code-Format")) throw err;
    throw new Error("Code konnte nicht dekodiert werden. Bitte vollständig kopieren.");
  }

  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(jsonBytes));
  } catch {
    throw new Error("Ungültiger Code-Inhalt (kein gültiges JSON).");
  }

  if (!parsed || typeof parsed !== "object" || !parsed.t || !parsed.s) {
    throw new Error("Unvollständiger P2P-Signaling-Code.");
  }
  return parsed;
}

function waitForIceGathering(pc, timeoutMs = ICE_GATHER_TIMEOUT_MS) {
  if (pc.iceGatheringState === "complete") {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener("icegatheringstatechange", onChange);
      clearTimeout(timer);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === "complete") {
        finish();
      }
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener("icegatheringstatechange", onChange);
  });
}

export class P2PConnection {
  constructor(callbacks = {}) {
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onMessage = callbacks.onMessage || (() => {});
    this.onError = callbacks.onError || (() => {});

    this.pc = null;
    this.dc = null;
    this.role = null; // "host" | "guest"
    this.state = "idle";
    this._closedManually = false;
  }

  _setState(next) {
    if (this.state === next) return;
    this.state = next;
    this.onStateChange(next);
  }

  _createPeer() {
    this.close();
    this._closedManually = false;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;

    pc.onconnectionstatechange = () => {
      if (this._closedManually) return;
      if (pc.connectionState === "connected") {
        if (this.dc && this.dc.readyState === "open") {
          this._setState("connected");
        }
      } else if (
        pc.connectionState === "failed" ||
        pc.connectionState === "disconnected" ||
        pc.connectionState === "closed"
      ) {
        this._setState("disconnected");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (this._closedManually) return;
      if (pc.iceConnectionState === "failed") {
        this._setState("disconnected");
        this.onError(new Error("ICE-Verbindung fehlgeschlagen."));
      }
    };

    return pc;
  }

  _attachDataChannel(dc) {
    this.dc = dc;

    dc.onopen = () => {
      if (this._closedManually) return;
      this._setState("connected");
    };

    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.onMessage(msg);
      } catch (err) {
        this.onError(err);
      }
    };

    dc.onclose = () => {
      if (this._closedManually) return;
      this._setState("disconnected");
    };

    dc.onerror = () => {
      if (this._closedManually) return;
      this.onError(new Error("DataChannel-Fehler."));
    };
  }

  async createOffer(meta = {}) {
    const pc = this._createPeer();
    this.role = "host";
    const dc = pc.createDataChannel("chess2", { ordered: true });
    this._attachDataChannel(dc);

    this._setState("gathering");
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc);

    if (!pc.localDescription || !pc.localDescription.sdp) {
      this._setState("error");
      throw new Error("SDP-Angebot konnte nicht erstellt werden.");
    }

    const code = await encodeSignalPayload({
      v: 1,
      t: "offer",
      s: pc.localDescription.sdp,
      m: meta,
    });
    this._setState("waiting_answer");
    return code;
  }

  async acceptAnswer(answerCode) {
    if (!this.pc || this.role !== "host") {
      throw new Error("Kein aktiver Host-Einladungs-Code vorhanden.");
    }
    const payload = await decodeSignalPayload(answerCode);
    if (payload.t !== "answer") {
      throw new Error("Bitte einen gültigen Antwort-Code (kein Einladungs-Code) einfügen.");
    }

    this._setState("connecting");
    await this.pc.setRemoteDescription({
      type: "answer",
      sdp: payload.s,
    });
  }

  async acceptOfferAndCreateAnswer(offerCode) {
    const payload = await decodeSignalPayload(offerCode);
    if (payload.t !== "offer") {
      throw new Error("Bitte einen gültigen Einladungs-Code einfügen.");
    }

    const pc = this._createPeer();
    this.role = "guest";
    pc.ondatachannel = (event) => {
      this._attachDataChannel(event.channel);
    };

    this._setState("gathering");
    await pc.setRemoteDescription({
      type: "offer",
      sdp: payload.s,
    });

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceGathering(pc);

    if (!pc.localDescription || !pc.localDescription.sdp) {
      this._setState("error");
      throw new Error("Antwort-SDP konnte nicht erstellt werden.");
    }

    const answerCode = await encodeSignalPayload({
      v: 1,
      t: "answer",
      s: pc.localDescription.sdp,
    });
    this._setState("connecting");
    return { answerCode, meta: payload.m || {} };
  }

  isOpen() {
    return Boolean(this.dc && this.dc.readyState === "open");
  }

  send(obj) {
    if (!this.isOpen()) return false;
    try {
      this.dc.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  }

  close() {
    this._closedManually = true;
    if (this.dc) {
      try {
        this.dc.close();
      } catch {}
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {}
      this.pc = null;
    }
    this.role = null;
    this.state = "idle";
  }
}

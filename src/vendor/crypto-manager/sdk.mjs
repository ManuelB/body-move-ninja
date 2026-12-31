/*! Crypto Manager SDK, https://github.com/ManuelB/crypto-manager. Contains nostr-tools (Unlicense) and noble and scure cryptography (MIT, Paul Miller), see LICENSES.txt */
var ls = [
	"wss://nos.lol",
	"wss://relay.primal.net",
	"wss://nostr.mom",
	"wss://offchain.pub"
], ld = /^[a-z][a-z0-9-]{0,39}$/, up = /^[a-z][a-z0-9_]{0,39}$/, r_ = /^[A-Za-z0-9_-]{8,32}$/, i = /^0x[0-9a-fA-F]{40}$/, a = (e) => typeof e == "string" && ld.test(e), o = (e) => typeof e == "string" && i.test(e);
function s(e) {
	return e.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").trim().slice(0, 64);
}
function c(e) {
	if (!d(e) || typeof e.n != "string" || !up.test(e.n) || typeof e.t != "number" || !Number.isFinite(e.t) || e.t < 0) return null;
	let t = {};
	if (d(e.d)) for (let [n, r] of Object.entries(e.d).slice(0, 12)) up.test(n) && (typeof r == "string" ? t[n] = s(r) : (typeof r == "boolean" || typeof r == "number" && Number.isFinite(r)) && (t[n] = r));
	return {
		n: e.n,
		t: Math.floor(e.t),
		d: t
	};
}
function l(e) {
	if (!d(e) || e.v !== 1 || !a(e.app) || !u(e.s) || !u(e.p) || !Array.isArray(e.ev)) return null;
	let t = e.ev.slice(0, 200).map(c).filter((e) => e !== null);
	if (t.length === 0) return null;
	let n = {
		v: 1,
		app: e.app,
		s: e.s,
		p: e.p,
		ev: t
	};
	return o(e.ref) && (n.ref = e.ref.toLowerCase()), n;
}
var u = (e) => typeof e == "string" && r_.test(e), d = (e) => typeof e == "object" && !!e && !Array.isArray(e);
// node_modules/@noble/curves/node_modules/@noble/hashes/utils.js
function f(e) {
	return e instanceof Uint8Array || ArrayBuffer.isView(e) && e.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in e && e.BYTES_PER_ELEMENT === 1;
}
var p = (e) => e ? `"${e}" ` : "";
function m(e, t = "") {
	if (typeof e != "number") throw TypeError(p(t) + "expected number, got " + typeof e);
	if (!Number.isSafeInteger(e) || e < 0) throw RangeError(p(t) + "expected integer >= 0, got " + e);
	return e;
}
function h(e, t, n = "") {
	if (f(e) && (t === void 0 || e.length === t)) return e;
	t !== void 0 && m(t, "length");
	let r = f(e), i = t === void 0 ? "" : ` of length ${t}`, a = r ? `length=${e.length}` : `type=${typeof e}`, o = p(n) + "expected Uint8Array" + i + ", got " + a;
	throw r ? RangeError(o) : TypeError(o);
}
function g(e) {
	if (typeof e != "function" || typeof e.create != "function") throw TypeError("expected hash wrapped by utils.createHasher");
	if (m(e.outputLen), m(e.blockLen), e.outputLen < 1 || e.blockLen < 1) throw Error("hash blockLen / outputLen must be >= 1");
}
var _ = (e, t) => {
	if (typeof e != "object" || !e || Array.isArray(e)) throw TypeError((t === "object" ? "" : `"${t}" `) + "expected object, got type=" + typeof e);
}, v = (e, t) => {
	_(e, t);
	let n = Object.getPrototypeOf(e);
	if (n !== Object.prototype && n !== null) throw TypeError(`"${t}" expected plain object`);
	if (Object.hasOwn(e, "__proto__")) throw TypeError(`"${t}.__proto__" is not allowed`);
};
function y(e, t = !0) {
	if (e.destroyed) throw Error("hash was destroyed");
	if (t && e.finished) throw Error("digest() was already called");
}
function b(e, t) {
	h(e, void 0, "output");
	let n = t.outputLen;
	if (!(e.length >= n)) throw RangeError("\"output\" expected length >= " + n);
}
function x(...e) {
	for (let t = 0; t < e.length; t++) e[t].fill(0);
}
function S(e) {
	return new DataView(e.buffer, e.byteOffset, e.byteLength);
}
function C(e, t) {
	return e << 32 - t | e >>> t;
}
var w = typeof Uint8Array.from([]).toHex == "function" && typeof Uint8Array.fromHex == "function", T = /* @__PURE__ */ Array.from({ length: 256 }, (e, t) => t.toString(16).padStart(2, "0"));
function E(e) {
	if (h(e), w) return e.toHex();
	let t = "";
	for (let n = 0; n < e.length; n++) t += T[e[n]];
	return t;
}
function D(e) {
	return e >= 48 && e <= 57 ? e - 48 : e >= 65 && e <= 70 ? e - 55 : e >= 97 && e <= 102 ? e - 87 : void 0;
}
function O(e) {
	if (typeof e != "string") throw TypeError("hex string expected, got " + typeof e);
	if (w) try {
		return Uint8Array.fromHex(e);
	} catch (e) {
		throw e instanceof SyntaxError ? RangeError(e.message) : e;
	}
	let t = e.length, n = t / 2;
	if (t % 2) throw RangeError("hex string expected, got unpadded hex of length " + t);
	let r = new Uint8Array(n);
	for (let t = 0, i = 0; t < n; t++, i += 2) {
		let n = D(e.charCodeAt(i)), a = D(e.charCodeAt(i + 1));
		if (n === void 0 || a === void 0) {
			let t = e[i] + e[i + 1];
			throw RangeError("hex string expected, got non-hex character \"" + t + "\" at index " + i);
		}
		r[t] = n * 16 + a;
	}
	return r;
}
function k(...e) {
	let t = 0;
	for (let n = 0; n < e.length; n++) {
		let r = e[n];
		h(r), t += r.length;
	}
	let n = new Uint8Array(t);
	for (let t = 0, r = 0; t < e.length; t++) {
		let i = e[t];
		n.set(i, r), r += i.length;
	}
	return n;
}
function A(e, t, n = "opts") {
	return v(e, "defaults"), t !== void 0 && v(t, n), Object.assign(Object.create(null), e, t);
}
function j(e = 32) {
	m(e, "bytesLength");
	let t = typeof globalThis == "object" ? globalThis.crypto : null;
	if (typeof t?.getRandomValues != "function") throw Error("crypto.getRandomValues must be defined");
	if (e > 65536) throw RangeError(`"bytesLength" expected <= 65536, got ${e}`);
	return t.getRandomValues(new Uint8Array(e));
}
// \0@oxc-project+runtime@0.164.0/helpers/esm/typeof.js
function M(e) {
	"@babel/helpers - typeof";
	return M = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(e) {
		return typeof e;
	} : function(e) {
		return e && typeof Symbol == "function" && e.constructor === Symbol && e !== Symbol.prototype ? "symbol" : typeof e;
	}, M(e);
}
// \0@oxc-project+runtime@0.164.0/helpers/esm/defineProperty.js
function N(e, t, n) {
	return (t = (
	// \0@oxc-project+runtime@0.164.0/helpers/esm/toPropertyKey.js
	function(e) {
		var t = (
		// \0@oxc-project+runtime@0.164.0/helpers/esm/toPrimitive.js
		function(e, t) {
			if (M(e) != "object" || !e) return e;
			var n;
			if (typeof Symbol < "u" && (n = e[Symbol.toPrimitive]) !== void 0) {
				var r = n.call(e, t);
				if (M(r) != "object") return r;
				throw TypeError("@@toPrimitive must return a primitive value.");
			}
			return String(e);
		})(e, "string");
		return M(t) == "symbol" ? t : t + "";
	})(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
// node_modules/@noble/curves/node_modules/@noble/hashes/_md.js
function P(e, t, n) {
	return e & t ^ ~e & n;
}
function F(e, t, n) {
	return e & t ^ e & n ^ t & n;
}
var I = class {
	constructor(e, t, n, r) {
		N(this, "blockLen", void 0), N(this, "outputLen", void 0), N(this, "canXOF", !1), N(this, "padOffset", void 0), N(this, "isLE", void 0), N(this, "buffer", void 0), N(this, "view", void 0), N(this, "finished", !1), N(this, "length", 0), N(this, "pos", 0), N(this, "destroyed", !1), this.blockLen = e, this.outputLen = t, this.padOffset = n, this.isLE = r, this.buffer = new Uint8Array(e), this.view = S(this.buffer);
	}
	update(e) {
		y(this), h(e);
		let { view: t, buffer: n, blockLen: r } = this, i = e.length, a = !1;
		for (let o = 0; o < i;) {
			let s = Math.min(r - this.pos, i - o);
			if (s === r) {
				let t = S(e);
				for (; r <= i - o; o += r) this.process(t, o);
				a = !0;
			} else n.set(o === 0 && s === i ? e : e.subarray(o, o + s), this.pos), this.pos += s, o += s, this.pos === r && (this.process(t, 0), this.pos = 0, a = !0);
		}
		return this.length += e.length, a && this.roundClean(), this;
	}
	digestInto(e) {
		y(this), b(e, this), this.finished = !0;
		let { buffer: t, view: n, blockLen: r, isLE: i } = this, { pos: a } = this;
		t[a++] = 128, t.fill(0, a), this.padOffset > r - a && (this.process(n, 0), t.fill(0)), function(e, t, n, r) {
			let i = n / 2 ** 32 | 0, a = n >>> 0;
			e.setUint32(t, r ? a : i, r), e.setUint32(t + 4, r ? i : a, r);
		}(n, r - 8, this.length * 8, i), this.process(n, 0), this.roundClean();
		let o = e === t ? n : S(e), s = this.outputLen, c = s / 4, l = this.get();
		if (s % 4 || c > l.length) throw Error("invalid outputLen");
		for (let e = 0; e < c; e++) o.setUint32(4 * e, l[e], i);
	}
	digest() {
		let { buffer: e, outputLen: t } = this;
		this.digestInto(e);
		let n = e.slice(0, t);
		return this.destroy(), n;
	}
	_cloneIntoMeta(e) {
		let { buffer: t, length: n, finished: r, destroyed: i, pos: a } = this;
		return e.destroyed = i, e.finished = r, e.length = n, e.pos = a, a && e.buffer.set(t), e;
	}
	clone() {
		return this._cloneInto();
	}
}, L = /* @__PURE__ */ Uint32Array.from([
	0x6a09e667,
	0xbb67ae85,
	0x3c6ef372,
	0xa54ff53a,
	0x510e527f,
	0x9b05688c,
	528734635,
	0x5be0cd19
]), 
// node_modules/@noble/curves/node_modules/@noble/hashes/sha2.js
ee = /* @__PURE__ */ Uint32Array.from([
	0x428a2f98,
	0x71374491,
	0xb5c0fbcf,
	0xe9b5dba5,
	961987163,
	0x59f111f1,
	0x923f82a4,
	0xab1c5ed5,
	0xd807aa98,
	310598401,
	607225278,
	0x550c7dc3,
	0x72be5d74,
	0x80deb1fe,
	0x9bdc06a7,
	0xc19bf174,
	0xe49b69c1,
	0xefbe4786,
	0xfc19dc6,
	604807628,
	770255983,
	0x4a7484aa,
	0x5cb0a9dc,
	0x76f988da,
	0x983e5152,
	0xa831c66d,
	0xb00327c8,
	0xbf597fc7,
	0xc6e00bf3,
	0xd5a79147,
	0x6ca6351,
	338241895,
	666307205,
	773529912,
	0x4d2c6dfc,
	0x53380d13,
	0x650a7354,
	0x766a0abb,
	0x81c2c92e,
	0x92722c85,
	0xa2bfe8a1,
	0xa81a664b,
	0xc24b8b70,
	0xc76c51a3,
	0xd192e819,
	0xd6990624,
	0xf40e3585,
	275423344,
	430227734,
	506948616,
	659060556,
	883997877,
	958139571,
	0x4ed8aa4a,
	0x5b9cca4f,
	0x682e6ff3,
	0x748f82ee,
	0x78a5636f,
	0x84c87814,
	0x8cc70208,
	0x90befffa,
	0xa4506ceb,
	0xbef9a3f7,
	0xc67178f2
]), R = /* @__PURE__ */ new Uint32Array(64), te = class extends I {
	constructor(e, t) {
		super(64, e, 8, !1), N(this, "A", 0), N(this, "B", 0), N(this, "C", 0), N(this, "D", 0), N(this, "E", 0), N(this, "F", 0), N(this, "G", 0), N(this, "H", 0), this.A = t[0] | 0, this.B = t[1] | 0, this.C = t[2] | 0, this.D = t[3] | 0, this.E = t[4] | 0, this.F = t[5] | 0, this.G = t[6] | 0, this.H = t[7] | 0;
	}
	get() {
		let { A: e, B: t, C: n, D: r, E: i, F: a, G: o, H: s } = this;
		return [
			e,
			t,
			n,
			r,
			i,
			a,
			o,
			s
		];
	}
	set(e, t, n, r, i, a, o, s) {
		this.A = e | 0, this.B = t | 0, this.C = n | 0, this.D = r | 0, this.E = i | 0, this.F = a | 0, this.G = o | 0, this.H = s | 0;
	}
	_cloneInto(e) {
		return (e || (e = new this.constructor())).set(...this.get()), this._cloneIntoMeta(e);
	}
	process(e, t) {
		for (let n = 0; n < 16; n++, t += 4) R[n] = e.getUint32(t, !1);
		for (let e = 16; e < 64; e++) {
			let t = R[e - 15], n = R[e - 2], r = C(t, 7) ^ C(t, 18) ^ t >>> 3, i = C(n, 17) ^ C(n, 19) ^ n >>> 10;
			R[e] = i + R[e - 7] + r + R[e - 16] | 0;
		}
		let { A: n, B: r, C: i, D: a, E: o, F: s, G: c, H: l } = this;
		for (let e = 0; e < 64; e++) {
			let t = C(o, 6) ^ C(o, 11) ^ C(o, 25), u = l + t + P(o, s, c) + ee[e] + R[e] | 0, d = (C(n, 2) ^ C(n, 13) ^ C(n, 22)) + F(n, r, i) | 0;
			l = c, c = s, s = o, o = a + u | 0, a = i, i = r, r = n, n = u + d | 0;
		}
		n = n + this.A | 0, r = r + this.B | 0, i = i + this.C | 0, a = a + this.D | 0, o = o + this.E | 0, s = s + this.F | 0, c = c + this.G | 0, l = l + this.H | 0, this.set(n, r, i, a, o, s, c, l);
	}
	roundClean() {
		x(R);
	}
	destroy() {
		this.destroyed = !0, this.set(0, 0, 0, 0, 0, 0, 0, 0), x(this.buffer);
	}
}, ne = class extends te {
	constructor() {
		super(32, L);
	}
}, re = /* @__PURE__ */ function(e, t = {}) {
	if (typeof e != "function") throw TypeError("\"hashCons\" expected function, got type=" + typeof e);
	t = A({}, t, "info");
	let n = (t, n) => e(n).update(t).digest(), r = e(void 0);
	return n.outputLen = r.outputLen, n.blockLen = r.blockLen, n.canXOF = r.canXOF, n.create = (t) => e(t), Object.assign(n, t), Object.freeze(n);
}(() => new ne(), { oid: Uint8Array.from([
	6,
	9,
	96,
	134,
	72,
	1,
	101,
	3,
	4,
	2,
	1
]) });
// node_modules/@noble/curves/utils.js
function ie(e, t, n = () => {}) {
	if (!Array.isArray(e)) throw TypeError(`"${t}" expected array, got type=${typeof e}`);
	for (let r = 0; r < e.length; r++) n(e[r], `${t}[${r}]`);
	return e;
}
var z = (e, t, n) => h(e, t, n), ae = m;
function oe(e, t = "") {
	if (typeof e != "string") {
		let n = t && `"${t}" `;
		throw TypeError(n + "expected string, got type=" + typeof e);
	}
	return e;
}
function se(e, t = "object") {
	if (typeof e != "object" || !e || Array.isArray(e)) throw TypeError(t === "object" ? "expected valid options object" : `"${t}" expected object, got type=${typeof e}`);
	return e;
}
function ce(e, t) {
	if (typeof e != "function") throw TypeError(`"${t}" is invalid: expected function, got ${typeof e}`);
	return e;
}
var le = E, B = (...e) => k(...e), ue = (e) => O(e), de = f, et = (e) => j(e), tt = /* @__PURE__ */ BigInt(0), nt = /* @__PURE__ */ BigInt(1), rt = (e) => e ? `"${e}" ` : "";
function it(e, t = "") {
	if (typeof e != "boolean") throw TypeError(rt(t) + "expected boolean, got type=" + typeof e);
	return e;
}
function at(e) {
	if (typeof e == "bigint") {
		if (!nn(e)) throw RangeError("positive bigint expected, got " + e);
	} else ae(e);
	return e;
}
function ot(e, t = "") {
	if (typeof e != "number") {
		let n = t && `"${t}" `;
		throw TypeError(n + "expected number, got type=" + typeof e);
	}
	if (!Number.isSafeInteger(e)) {
		let n = t && `"${t}" `;
		throw RangeError(n + "expected safe integer, got " + e);
	}
}
function st(e) {
	let t = at(e).toString(16);
	return t.length & 1 ? "0" + t : t;
}
function ct(e) {
	if (typeof e != "string") throw TypeError("hex string expected, got " + typeof e);
	return e === "" ? tt : BigInt("0x" + e);
}
function lt(e) {
	return ct(E(e));
}
function ut(e) {
	return ct(E(tn(h(e)).reverse()));
}
function dt(e, t) {
	if (m(t), t === 0) throw Error("zero output length is invalid");
	e = at(e);
	let n = t * 2, r = e.toString(16);
	if (r.length > n) throw RangeError("number is too large");
	return O(r.padStart(n, "0"));
}
function en(e, t) {
	return dt(e, t).reverse();
}
function tn(e) {
	return Uint8Array.from(z(e));
}
function nn(e) {
	return typeof e == "bigint" && tt <= e;
}
function rn(e, t, n) {
	return nn(e) && nn(t) && nn(n) && t <= e && e < n;
}
function an(e, t, n, r) {
	if (!rn(t, n, r)) throw RangeError("expected valid " + e + ": " + n + " <= n < " + r + ", got " + t);
}
function on(e) {
	if (e < tt) throw Error("expected non-negative bigint, got " + e);
	return e === tt ? 0 : e.toString(2).length;
}
var sn = (e) => (ot(e, "n"), (nt << BigInt(e)) - nt);
function cn(e, t = {}, n = {}, r = "object") {
	se(e, r), se(t, "fields"), se(n, "optFields");
	let i = (t, n) => Object.entries(t).forEach(([t, i]) => function(t, n, i) {
		let a = r === "object" ? `param "${String(t)}"` : `"${r}.${String(t)}"`, o = e[t];
		if (!Object.hasOwn(e, t) && (i ? o !== void 0 : n !== "function")) throw TypeError(`${a} is invalid: expected own property`);
		if (i && o === void 0) return;
		let s = typeof o;
		if (s !== n || o === null) throw TypeError(`${a} is invalid: expected ${n}, got ${s}`);
	}(t, i, n));
	i(t, !1), i(n, !0);
}
// node_modules/@noble/curves/abstract/modular.js
var V = /* @__PURE__ */ BigInt(0), H = /* @__PURE__ */ BigInt(1), U = /* @__PURE__ */ BigInt(2), ln = /* @__PURE__ */ BigInt(3), un = /* @__PURE__ */ BigInt(4), dn = /* @__PURE__ */ BigInt(5), er = /* @__PURE__ */ BigInt(7), tr = /* @__PURE__ */ BigInt(8), nr = /* @__PURE__ */ BigInt(9), rr = /* @__PURE__ */ BigInt(15), ir = /* @__PURE__ */ BigInt(16), ar = /* @__PURE__ */ BigInt("0x10000000000000000");
function W(e, t) {
	if (t <= V) throw Error("mod: expected positive modulus, got " + t);
	let n = e % t;
	return n >= V ? n : t + n;
}
function or(e, t, n) {
	if (n <= H) throw Error("pow: expected modulus > 1, got " + n);
	if (typeof t != "bigint") throw TypeError("invalid exponent: expected bigint, got " + typeof t);
	if (t < V) throw Error("invalid exponent, negatives unsupported");
	if (t === V) return H;
	if (t === H) return e;
	let r = e % n;
	if (r < V && (r += n), t < ar) {
		let e = H;
		for (; t > V;) t & H && (e = e * r % n), r = r * r % n, t >>= H;
		return e;
	}
	let i = [];
	for (; t > V;) i.push(Number(t & rr)), t >>= un;
	let a = Array(16);
	a[0] = H, a[1] = r;
	for (let e = 2; e < 16; e++) a[e] = a[e - 1] * r % n;
	let o = a[i[i.length - 1]];
	for (let e = i.length - 2; e >= 0; e--) {
		o = o * o % n, o = o * o % n, o = o * o % n, o = o * o % n;
		let t = i[e];
		t !== 0 && (o = o * a[t] % n);
	}
	return o;
}
function G(e, t, n) {
	if (n <= H) throw Error("pow2: expected modulus > 1, got " + n);
	if (t < V) throw Error("pow2: expected non-negative exponent, got " + t);
	let r = e;
	for (; t-- > V;) r *= r, r %= n;
	return r;
}
function sr(e, t) {
	if (e === V) throw Error("invert: expected non-zero number");
	if (t <= H) throw Error("invert: expected modulus > 1, got " + t);
	let n = W(e, t), r = t, i = V, a = H;
	for (; n !== V;) {
		let e = r / n, t = r - n * e, o = i - a * e;
		r = n, n = t, i = a, a = o;
	}
	if (r !== H) throw Error("invert: does not exist");
	return W(i, t);
}
function cr(e, t, n) {
	if (!e.eql(e.sqr(t), n)) throw Error("Cannot find square root");
}
function lr(e, t) {
	if ((e & H) === V) throw Error(t + ": expected odd modulus, got " + e);
}
function ur(e, t) {
	let n = (e.ORDER + H) / un, r = e.pow(t, n);
	return cr(e, r, t), r;
}
function dr(e, t) {
	let n = (e.ORDER - dn) / tr, r = e.mul(t, U), i = e.pow(r, n), a = e.mul(t, i), o = e.mul(e.mul(a, U), i), s = e.mul(a, e.sub(o, e.ONE));
	return cr(e, s, t), s;
}
function ei(e) {
	if (e < ln) throw Error("sqrt is not defined for small field");
	lr(e, "tonelliShanks");
	let t = e - H, n = 0;
	for (; t % U === V;) t /= U, n++;
	let r = U, i = si(e);
	for (; ii(i, r) === 1;) if (r++ > 1e3) throw Error("Cannot find square root: probably non-prime P");
	if (n === 1) return ur;
	let a = i.pow(r, t), o = (t + H) / U;
	return function(e, r) {
		if (e.is0(r)) return r;
		if (ii(e, r) !== 1) throw Error("Cannot find square root");
		let i = n, s = e.mul(e.ONE, a), c = e.pow(r, t), l = e.pow(r, o);
		for (; !e.eql(c, e.ONE);) {
			if (e.is0(c)) throw Error("Cannot find square root: probably non-prime P");
			let t = 1, n = e.sqr(c);
			for (; !e.eql(n, e.ONE);) if (t++, n = e.sqr(n), t === i) throw Error("Cannot find square root");
			let r = H << BigInt(i - t - 1), a = e.pow(s, r);
			i = t, s = e.sqr(a), c = e.mul(c, s), l = e.mul(l, a);
		}
		return l;
	};
}
var ti = [
	"create",
	"isValid",
	"is0",
	"neg",
	"inv",
	"sqrt",
	"sqr",
	"eql",
	"add",
	"sub",
	"mul",
	"pow",
	"div",
	"addN",
	"subN",
	"mulN",
	"sqrN"
];
function ni(e) {
	if (se(e, "field"), typeof e.ORDER != "bigint") throw TypeError("param \"ORDER\" is invalid: expected bigint, got " + typeof e.ORDER);
	ot(e.BYTES, "BYTES"), ot(e.BITS, "BITS");
	for (let t of ti) ce(e[t], "field." + t);
	if (e.BYTES < 1 || e.BITS < 1) throw Error("invalid field: expected BYTES/BITS > 0");
	if (e.ORDER <= H) throw Error("invalid field: expected ORDER > 1, got " + e.ORDER);
	return e;
}
function ri(e, t, n = !1) {
	ni(e), ie(t, "nums"), it(n, "passZero");
	let r = e, i = Array(t.length).fill(n ? r.ZERO : void 0), a = t.reduce((e, t, n) => r.is0(t) ? e : (i[n] = e, r.mul(e, t)), r.ONE), o = r.inv(a);
	return t.reduceRight((e, t, n) => r.is0(t) ? e : (i[n] = r.mul(e, i[n]), r.mul(e, t)), o), i;
}
function ii(e, t) {
	ni(e), lr(e.ORDER, "FpLegendre");
	let n = (e.ORDER - H) / U, r = e.pow(t, n), i = e.eql(r, e.ONE), a = e.eql(r, e.ZERO), o = e.eql(r, e.neg(e.ONE));
	if (!i && !a && !o) throw Error("invalid Legendre symbol result");
	return i ? 1 : a ? 0 : -1;
}
var ai = /* @__PURE__ */ new WeakMap(), oi = class {
	constructor(e, t = {}) {
		if (N(this, "ORDER", void 0), N(this, "BITS", void 0), N(this, "BYTES", void 0), N(this, "isLE", void 0), N(this, "ZERO", V), N(this, "ONE", H), N(this, "_lengths", void 0), N(this, "_mod", void 0), e <= H) throw Error("invalid field: expected ORDER > 1, got " + e);
		let n;
		this.isLE = !1, typeof t == "object" && t && (typeof t.BITS == "number" && (n = t.BITS), typeof t.sqrt == "function" && Object.defineProperty(this, "sqrt", {
			value: t.sqrt,
			enumerable: !0
		}), typeof t.isLE == "boolean" && (this.isLE = t.isLE), t.allowedLengths && (this._lengths = Object.freeze(t.allowedLengths.slice())), typeof t.modFromBytes == "boolean" && (this._mod = t.modFromBytes));
		let { nBitLength: r, nByteLength: i } = function(e, t) {
			if (t !== void 0 && ae(t), e <= V) throw Error("invalid n length: expected positive n, got " + e);
			if (t !== void 0 && t < 1) throw Error("invalid n length: expected positive bit length, got " + t);
			let n = on(e);
			if (t !== void 0 && t < n) throw Error(`invalid n length: expected nBitLength (${t}) >= bitLen(n) (${n})`);
			let r = t === void 0 ? n : t;
			return {
				nBitLength: r,
				nByteLength: Math.ceil(r / 8)
			};
		}(e, n);
		if (i > 2048) throw Error("invalid field: expected ORDER of <= 2048 bytes");
		this.ORDER = e, this.BITS = r, this.BYTES = i, Object.freeze(this);
	}
	create(e) {
		return W(e, this.ORDER);
	}
	isValid(e) {
		if (typeof e != "bigint") throw TypeError("invalid field element: expected bigint, got " + typeof e);
		return V <= e && e < this.ORDER;
	}
	is0(e) {
		return e === V;
	}
	isValidNot0(e) {
		return !this.is0(e) && this.isValid(e);
	}
	isOdd(e) {
		return (e & H) === H;
	}
	neg(e) {
		return W(-e, this.ORDER);
	}
	eql(e, t) {
		return e === t;
	}
	sqr(e) {
		return W(e * e, this.ORDER);
	}
	add(e, t) {
		return W(e + t, this.ORDER);
	}
	sub(e, t) {
		return W(e - t, this.ORDER);
	}
	mul(e, t) {
		return W(e * t, this.ORDER);
	}
	pow(e, t) {
		return or(e, t, this.ORDER);
	}
	div(e, t) {
		return W(e * sr(t, this.ORDER), this.ORDER);
	}
	sqrN(e) {
		return e * e;
	}
	addN(e, t) {
		return e + t;
	}
	subN(e, t) {
		return e - t;
	}
	mulN(e, t) {
		return e * t;
	}
	inv(e) {
		return sr(e, this.ORDER);
	}
	sqrt(e) {
		var t;
		let n = ai.get(this);
		return n || ai.set(this, n = (t = this.ORDER, lr(t, "Fp.sqrt"), t % un === ln ? ur : t % tr === dn ? dr : t % ir === nr ? function(e) {
			let t = si(e), n = ei(e), r = n(t, t.neg(t.ONE)), i = n(t, r), a = n(t, t.neg(r)), o = (e + er) / ir;
			return ((e, t) => {
				let n = e.pow(t, o), s = e.mul(n, r), c = e.mul(n, i), l = e.mul(n, a), u = e.eql(e.sqr(s), t), d = e.eql(e.sqr(c), t);
				n = e.cmov(n, s, u), s = e.cmov(l, c, d);
				let f = e.eql(e.sqr(s), t), p = e.cmov(n, s, f);
				return cr(e, p, t), p;
			});
		}(t) : ei(t))), n(this, e);
	}
	toBytes(e) {
		return this.isLE ? en(e, this.BYTES) : dt(e, this.BYTES);
	}
	fromBytes(e, t = !1) {
		z(e);
		let { _lengths: n, BYTES: r, isLE: i, ORDER: a, _mod: o } = this;
		if (n) {
			if (e.length < 1 || !n.includes(e.length) || e.length > r) throw Error("Field.fromBytes: expected " + n + " bytes, got " + e.length);
			let t = new Uint8Array(r);
			t.set(e, i ? 0 : t.length - e.length), e = t;
		}
		if (e.length !== r) throw Error("Field.fromBytes: expected " + r + " bytes, got " + e.length);
		let s = i ? ut(e) : lt(e);
		if (o && (s = W(s, a)), !t && !this.isValid(s)) throw Error("invalid field element: outside of range 0..ORDER");
		return s;
	}
	invertBatch(e) {
		return ri(this, e, !0);
	}
	cmov(e, t, n) {
		return it(n, "condition"), n ? t : e;
	}
};
function si(e, t = {}) {
	return Object.freeze(oi.prototype), new oi(e, t);
}
function ci(e) {
	if (typeof e != "bigint") throw Error("field order must be bigint");
	if (e <= H) throw Error("field order must be greater than 1");
	let t = on(e - H);
	return Math.ceil(t / 8);
}
function li(e) {
	let t = ci(e);
	return t + Math.ceil(t / 2);
}
function ui(e, t, n = !1) {
	z(e);
	let r = e.length, i = ci(t), a = Math.max(li(t), 16);
	if (r < a || r > 1024) throw Error("expected " + a + "-1024 bytes of input, got " + r);
	let o = W(n ? ut(e) : lt(e), t - H) + H;
	return n ? en(o, i) : dt(o, i);
}
// node_modules/@noble/curves/abstract/curve.js
var di = /* @__PURE__ */ BigInt(0), ea = /* @__PURE__ */ BigInt(1), ta = /* @__PURE__ */ BigInt(4), na = 16, ra = 128, ia = 5, aa = 2 ** 31;
function oa(e) {
	if (typeof e != "function") throw TypeError("\"Point\" expected constructor, got type=" + typeof e);
	ce(e.fromAffine, "Point.fromAffine"), ce(e.fromBytes, "Point.fromBytes"), ce(e.fromHex, "Point.fromHex"), se(e.BASE, "Point.BASE"), se(e.ZERO, "Point.ZERO"), ni(e.Fp), ni(e.Fn);
}
function sa(e, t, n = 1) {
	if (!Number.isSafeInteger(e) || e < n || e > t) throw Error("invalid window size, expected [" + n + ".." + t + "], got W=" + e);
}
function ca(e, t) {
	if (e !== void 0) {
		ce(e, "randomBytes");
		try {
			let n = e(t);
			if (!de(n) || n.length !== t) return;
		} catch {
			return;
		}
		return e;
	}
}
function la(e, t) {
	ie(e, "points"), e.forEach((e, n) => {
		if (!(e instanceof t)) throw Error("invalid point at index " + n);
	});
}
var ua = /* @__PURE__ */ new WeakMap();
function da(e) {
	return ua.get(e) || 1;
}
var eo = class {
	constructor(e, t) {
		N(this, "Point", void 0), N(this, "BASE", void 0), N(this, "ZERO", void 0), N(this, "randomBytes", void 0), N(this, "wnafPrecomputes", /* @__PURE__ */ new WeakMap()), N(this, "baseCanBeBlinded", void 0), N(this, "bits", void 0), oa(e), this.randomBytes = ca(t, na), this.Point = e, this.BASE = e.BASE, this.ZERO = e.ZERO, this.bits = e.Fn.BITS;
	}
	buildWnafTable(e, t, n) {
		let r = Math.ceil(n / t) + 1, i = 2 ** (t - 1), a = [], o = e;
		for (let e = 0; e < r; e++) {
			let e = o;
			for (let t = 0; t < i; t++) a.push(e), e = e.add(o);
			o = a[a.length - 1].double();
		}
		return {
			W: t,
			bits: n,
			windows: r,
			comp: a
		};
	}
	wnafCachedCT(e, t) {
		let { W: n, windows: r, comp: i } = e, a = 2 ** (n - 1), o = function(e, t, n) {
			let r = 2 ** t, i = r / 2, a = BigInt(r - 1), o = BigInt(t), s = [];
			for (let t = 0; t < n; t++) {
				let t = Number(e & a);
				e >>= o, t > i && (t -= r, e += ea), s.push(t);
			}
			if (e !== di) throw Error("invalid wnaf");
			return s;
		}(t, n, r), s = this.ZERO, c = this.BASE;
		for (let e = 0; e < r; e++) {
			let t = o[e], n = e * a, r = Math.abs(t) - 1, l = i[n];
			for (let e = 1; e < a; e++) l = e === r ? i[n + e] : l;
			let u = l.negate();
			t === 0 ? c = c.add(i[n]) : s = s.add(t < 0 ? u : l);
		}
		return {
			p: s,
			f: c
		};
	}
	getWnafPrecomputes(e, t, n, r) {
		let i = this.wnafPrecomputes.get(t), a = i?.find((t) => t.W === e && t.bits === n);
		return a || (a = this.buildWnafTable(t, e, n), typeof r == "function" && (a = {
			...a,
			comp: r(a.comp)
		}), i || (i = [], this.wnafPrecomputes.set(t, i)), i.push(a)), a;
	}
	assertPoint(e) {
		if (!(e instanceof this.Point)) throw TypeError("\"point\" expected Point instance, got type=" + typeof e);
	}
	validateMulInput(e, t) {
		if (this.assertPoint(e), !rn(t, ea, this.Point.Fn.ORDER)) throw Error("invalid scalar");
	}
	runCT(e, t, n, r) {
		let i = da(e);
		return i === 1 ? this.fixedWindowCT(e, t, n) : this.wnafCachedCT(this.getWnafPrecomputes(i, e, n, r), t);
	}
	mulCT(e, t, n) {
		return this.validateMulInput(e, t), this.runCT(e, t, this.bits, n);
	}
	mulCTBlinded(e, t, n) {
		if (this.validateMulInput(e, t), this.randomBytes === void 0) throw Error("randomBytes is required for scalar blinding");
		let r = this.Point.Fn.BITS + ra, i = this.randomBytes(na);
		if (!de(i) || i.length !== na) throw Error("randomBytes returned invalid byte array");
		i[0] = i[0] & 63 | 128;
		let a = t + lt(i) * this.Point.Fn.ORDER;
		return this.runCT(e, a, r, n);
	}
	fixedWindowCT(e, t, n) {
		let r = ia, i = sn(r), a = Array(32);
		a[0] = this.ZERO;
		for (let t = 1; t < 32; t++) a[t] = a[t - 1].add(e);
		let o = Math.ceil(n / r), s = this.ZERO;
		for (let e = o - 1; e >= 0; e--) {
			if (e !== o - 1) for (let e = 0; e < r; e++) s = s.double();
			let n = Number(t >> BigInt(e * r) & i), c = a[0];
			for (let e = 1; e < 32; e++) c = e === n ? a[e] : c;
			s = s.add(c);
		}
		return {
			p: s,
			f: s
		};
	}
	shouldBlind(e, t) {
		return this.randomBytes === void 0 ? !1 : t === ea || e === this.BASE && (this.baseCanBeBlinded === void 0 && (this.baseCanBeBlinded = this.mulUnsafe(this.BASE, this.Point.Fn.ORDER).is0()), this.baseCanBeBlinded);
	}
	mulSecret(e, t, n, r) {
		return this.shouldBlind(e, n) ? this.mulCTBlinded(e, t, r) : this.mulCT(e, t, r);
	}
	mulUnsafe(e, t, n) {
		if (this.assertPoint(e), !nn(t)) throw Error("invalid scalar");
		let r = da(e);
		if (r === 1 || t >= this.Point.Fn.ORDER) return to(this.Point, [e], [t], !0);
		let i = this.getWnafPrecomputes(r, e, this.bits, n);
		return this.wnafCachedCT(i, t).p;
	}
	setWindowSize(e, t) {
		this.assertPoint(e), sa(t, this.bits), function(e, t) {
			let n = e * (4 * t + 128);
			if (n > aa) throw Error("invalid window size: table would need ~" + Math.ceil(n / 2 ** 20) + " MiB, max " + aa / 2 ** 20 + " MiB");
		}((Math.ceil((this.bits + ra) / t) + 1) * 2 ** (t - 1), this.Point.Fp.BYTES), ua.set(e, t), this.wnafPrecomputes.delete(e);
	}
	hasWindowSize(e) {
		return da(e) !== 1;
	}
};
function to(e, t, n, r = !1) {
	if (oa(e), la(t, e), it(r, "allowOversized"), function(e, t, n) {
		if (!Array.isArray(e)) throw Error("array of scalars expected");
		e.forEach((e, r) => {
			if (!(n === void 0 ? t.isValid(e) : nn(e) && e < n)) throw Error("invalid scalar at index " + r);
		});
	}(n, e.Fn, r ? e.Fn.ORDER ** ta : void 0), t.length !== n.length) throw Error("arrays of points and scalars must have equal length");
	let i = t.map((e) => function(e, t) {
		let n = e.double(), r = [e];
		for (let e = 1; e < t; e++) r.push(r[e - 1].add(n));
		return r;
	}(e, 4)), a = n.map((e) => function(e, t) {
		let n = BigInt(15), r = [];
		for (; e > di;) {
			let t = 0;
			e & ea && ((t = Number(e & n)) >= 8 && (t -= 16), e -= BigInt(t)), r.push(t), e >>= ea;
		}
		return r;
	}(e, 4));
	return function(e, t, n) {
		let r = 0;
		for (let e of n) r = Math.max(r, e.length);
		let i = e;
		for (let e = r - 1; e >= 0; e--) {
			e !== r - 1 && (i = i.double());
			for (let r = 0; r < n.length; r++) {
				let a = n[r][e];
				if (a) {
					let e = t[r][Math.abs(a) - 1 >> 1];
					i = i.add(a < 0 ? e.negate() : e);
				}
			}
		}
		return i;
	}(e.ZERO, i, a);
}
function no(e, t, n) {
	if (t) {
		if (t.ORDER !== e) throw Error("Field.ORDER must match order: Fp == p, Fn == n");
		return ni(t), t;
	}
	return si(e, { isLE: n });
}
function ro(e, t, n = {}, r) {
	if (e !== "weierstrass" && e !== "edwards") throw Error("expected curve type \"weierstrass\" or \"edwards\"");
	if (r === void 0 && (r = e === "edwards"), !t || typeof t != "object") throw Error(`expected valid ${e} CURVE object`);
	cn(n);
	for (let e of [
		"p",
		"n",
		"h"
	]) {
		let n = t[e];
		if (!(nn(n) && n !== di)) throw Error(`CURVE.${e} must be positive bigint`);
	}
	let i = no(t.p, n.Fp, r), a = no(t.n, n.Fn, r), o = [
		"Gx",
		"Gy",
		"a",
		e === "weierstrass" ? "b" : "d"
	];
	for (let e of o) if (!i.isValid(t[e])) throw Error(`CURVE.${e} must be valid field element of CURVE.Fp`);
	return t = Object.freeze(Object.assign({}, t)), {
		CURVE: t,
		Fp: i,
		Fn: a
	};
}
function io(e, t) {
	return function(n) {
		let r = e(n);
		return {
			secretKey: r,
			publicKey: t(r)
		};
	};
}
// node_modules/@noble/curves/node_modules/@noble/hashes/hmac.js
var ao = class {
	constructor(e, t) {
		if (N(this, "oHash", void 0), N(this, "iHash", void 0), N(this, "blockLen", void 0), N(this, "outputLen", void 0), N(this, "canXOF", !1), N(this, "finished", !1), N(this, "destroyed", !1), g(e), h(t, void 0, "key"), this.iHash = e.create(), typeof this.iHash.update != "function") throw Error("expected Hash instance");
		this.blockLen = this.iHash.blockLen, this.outputLen = this.iHash.outputLen;
		let n = this.blockLen, r = new Uint8Array(n);
		r.set(t.length > n ? e.create().update(t).digest() : t);
		for (let e = 0; e < r.length; e++) r[e] ^= 54;
		this.iHash.update(r), this.oHash = e.create();
		for (let e = 0; e < r.length; e++) r[e] ^= 106;
		this.oHash.update(r), x(r);
	}
	update(e) {
		return y(this), this.iHash.update(e), this;
	}
	digestInto(e) {
		y(this), b(e, this), this.finished = !0;
		let t = e.subarray(0, this.outputLen);
		this.iHash.digestInto(t), this.oHash.update(t), this.oHash.digestInto(t), this.destroy();
	}
	digest() {
		let e = new Uint8Array(this.oHash.outputLen);
		return this.digestInto(e), e;
	}
	_cloneInto(e) {
		e || (e = Object.create(Object.getPrototypeOf(this), {}));
		let { oHash: t, iHash: n, finished: r, destroyed: i, blockLen: a, outputLen: o, canXOF: s } = this;
		return e = e, e.finished = r, e.destroyed = i, e.blockLen = a, e.outputLen = o, e.canXOF = s, e.oHash = t._cloneInto(e.oHash), e.iHash = n._cloneInto(e.iHash), e;
	}
	clone() {
		return this._cloneInto();
	}
	destroy() {
		this.destroyed = !0, this.oHash.destroy(), this.iHash.destroy();
	}
}, oo = /* @__PURE__ */ (() => {
	let e = ((e, t, n) => new ao(e, t).update(n).digest());
	return e.create = (e, t) => new ao(e, t), e;
})(), 
// node_modules/@noble/curves/abstract/der.js
so = /* @__PURE__ */ BigInt(0), K = {
	Err: class extends Error {
		constructor(e = "") {
			super(e);
		}
	},
	_tlv: {
		encode: (e, t) => {
			let { Err: n } = K;
			if (ot(e, "tag"), e < 0 || e > 255) throw new n("tlv.encode: wrong tag");
			if (oe(t, "data"), t.length & 1) throw new n("tlv.encode: unpadded data");
			let r = t.length / 2, i = st(r);
			if (i.length / 2 & 128) throw new n("tlv.encode: long form length too big");
			let a = r > 127 ? st(i.length / 2 | 128) : "";
			return st(e) + a + i + t;
		},
		decode(e, t) {
			let { Err: n } = K;
			t = z(t, void 0, "DER data");
			let r = 0;
			if (e < 0 || e > 255) throw new n("tlv.decode: wrong tag");
			if (t.length < 2 || t[r++] !== e) throw new n("tlv.decode: wrong tlv");
			let i = t[r++], a = !!(i & 128), o = 0;
			if (!a) o = i;
			else {
				let e = i & 127;
				if (!e) throw new n("tlv.decode(long): indefinite length not supported");
				if (e > 4) throw new n("tlv.decode(long): byte length is too big");
				let a = t.subarray(r, r + e);
				if (a.length !== e) throw new n("tlv.decode: length bytes not complete");
				if (a[0] === 0) throw new n("tlv.decode(long): zero leftmost byte");
				for (let e of a) o = o << 8 | e;
				if (r += e, o < 128) throw new n("tlv.decode(long): not minimal encoding");
			}
			let s = t.subarray(r, r + o);
			if (s.length !== o) throw new n("tlv.decode: wrong value length");
			return {
				v: s,
				l: t.subarray(r + o)
			};
		}
	},
	_int: {
		encode(e) {
			let { Err: t } = K;
			if (at(e), e < so) throw new t("integer: negative integers are not allowed");
			let n = st(e);
			if (Number.parseInt(n[0], 16) & 8 && (n = "00" + n), n.length & 1) throw new t("unexpected DER parsing assertion: unpadded hex");
			return n;
		},
		decode(e) {
			let { Err: t } = K;
			if (e.length < 1) throw new t("invalid signature integer: empty");
			if (e[0] & 128) throw new t("invalid signature integer: negative");
			if (e.length > 1 && e[0] === 0 && !(e[1] & 128)) throw new t("invalid signature integer: unnecessary leading zero");
			return lt(e);
		}
	},
	toSig(e, t) {
		let { Err: n, _int: r, _tlv: i } = K;
		if (t !== void 0 && (ot(t, "maxScalarBytes"), t < 1)) throw new n("invalid signature: maxScalarBytes must be positive");
		let a = z(e, void 0, "signature"), { v: o, l: s } = i.decode(48, a);
		if (s.length) throw new n("invalid signature: left bytes after parsing");
		let { v: c, l } = i.decode(2, o), { v: u, l: d } = i.decode(2, l);
		if (d.length) throw new n("invalid signature: left bytes after parsing");
		if (t !== void 0 && (c.length > t || u.length > t)) throw new n("invalid signature: integer too large");
		return {
			r: r.decode(c),
			s: r.decode(u)
		};
	},
	hexFromSig(e) {
		let { _tlv: t, _int: n } = K;
		cn(e, {
			r: "bigint",
			s: "bigint"
		}, {}, "sig");
		let r = t.encode(2, n.encode(e.r)) + t.encode(2, n.encode(e.s));
		return t.encode(48, r);
	}
}, co = (Object.freeze(K._tlv), Object.freeze(K._int), Object.freeze(K)), 
// node_modules/@noble/curves/abstract/weierstrass.js
lo = (e, t) => (e + (e >= 0 ? t : -t) / ns) / t;
function uo(e) {
	if (![
		"compact",
		"recovered",
		"der"
	].includes(e)) throw Error("Signature format must be \"compact\", \"recovered\", or \"der\"");
	return e;
}
function es(e, t) {
	cn(e);
	let n = {};
	for (let r of Object.keys(t)) n[r] = e[r] === void 0 ? t[r] : e[r];
	return it(n.lowS, "lowS"), it(n.prehash, "prehash"), n.format !== void 0 && uo(n.format), n;
}
var q = /* @__PURE__ */ BigInt(0), ts = /* @__PURE__ */ BigInt(1), ns = /* @__PURE__ */ BigInt(2), rs = /* @__PURE__ */ BigInt(3), is = /* @__PURE__ */ BigInt(4);
function as(e) {
	return Uint8Array.of(e ? 2 : 3);
}
function os(e, t) {
	return {
		secretKey: t.BYTES,
		publicKey: 1 + e.BYTES,
		publicKeyUncompressed: 1 + 2 * e.BYTES,
		publicKeyHasPrefix: !0,
		signature: 2 * t.BYTES
	};
}
function ss(e, t = {}) {
	oa(e);
	let { Fn: n } = e, r = t.randomBytes === void 0 ? et : t.randomBytes, i = Object.assign(os(e.Fp, n), { seed: Math.max(li(n.ORDER), 16) });
	function a(e) {
		return e = e === void 0 ? r(i.seed) : e, ui(z(e, i.seed, "seed"), n.ORDER);
	}
	function o(t, r = !0) {
		return e.BASE.multiply(n.fromBytes(t)).toBytes(r);
	}
	function s(e) {
		let { secretKey: t, publicKey: r, publicKeyUncompressed: a } = i, o = n._lengths;
		if (!de(e)) return;
		let s = z(e, void 0, "key").length, c = s === r || s === a, l = s === t || !!o?.includes(s);
		if (!(c && l)) return c;
	}
	let c = {
		isValidSecretKey: function(e) {
			try {
				let t = n.fromBytes(e);
				return n.isValidNot0(t);
			} catch {
				return !1;
			}
		},
		isValidPublicKey: function(t, n) {
			let { publicKey: r, publicKeyUncompressed: a } = i;
			try {
				let i = t.length;
				return n === !0 && i !== r || n === !1 && i !== a ? !1 : !e.fromBytes(t).is0();
			} catch {
				return !1;
			}
		},
		randomSecretKey: a
	}, l = io(a, o);
	return Object.freeze(c), Object.freeze(i), Object.freeze({
		getPublicKey: o,
		getSharedSecret: function(t, r, i = !0) {
			if (s(t) === !0) throw Error("first arg must be private key");
			if (s(r) === !1) throw Error("second arg must be public key");
			let a = n.fromBytes(t), o = e.fromBytes(r);
			if (o.is0()) throw Error("invalid public key: point at infinity");
			return o.multiply(a).toBytes(i);
		},
		keygen: l,
		Point: e,
		utils: c,
		lengths: i
	});
}
// node_modules/@noble/curves/secp256k1.js
var cs = {
	p: BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"),
	n: BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141"),
	h: BigInt(1),
	a: BigInt(0),
	b: BigInt(7),
	Gx: BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"),
	Gy: BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8")
}, e = {
	beta: BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"),
	basises: [[BigInt("0x3086d221a7d46bcde86c90e49284eb15"), -BigInt("0xe4437ed6010e88286f547fa90abfe4c3")], [BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8"), BigInt("0x3086d221a7d46bcde86c90e49284eb15")]]
}, us = /* @__PURE__ */ BigInt(0), ds = /* @__PURE__ */ BigInt(2), ec = /* @__PURE__ */ si(cs.p, { sqrt: function(e) {
	let t = cs.p, n = BigInt(3), r = BigInt(6), i = BigInt(11), a = BigInt(22), o = BigInt(23), s = BigInt(44), c = BigInt(88), l = e * e * e % t, u = l * l * e % t, d = G(G(G(u, n, t) * u % t, n, t) * u % t, ds, t) * l % t, f = G(d, i, t) * d % t, p = G(f, a, t) * f % t, m = G(p, s, t) * p % t, h = G(G(G(G(G(G(m, c, t) * m % t, s, t) * p % t, n, t) * u % t, o, t) * f % t, r, t) * l % t, ds, t);
	if (!ec.eql(ec.sqr(h), e)) throw Error("Cannot find square root");
	return h;
} }), tc = /* @__PURE__ */ function(e, t = {}) {
	var n;
	let r = ro("weierstrass", e, t), i = r.Fp, a = r.Fn, o = r.CURVE, { h: s, n: c } = o;
	cn(t, {}, {
		allowInfinityPoint: "boolean",
		clearCofactor: "function",
		isTorsionFree: "function",
		fromBytes: "function",
		toBytes: "function",
		endo: "object",
		randomBytes: "function"
	});
	let { endo: l, allowInfinityPoint: u, clearCofactor: d, isTorsionFree: f, fromBytes: p, toBytes: m } = t, h = t.randomBytes === void 0 ? et : t.randomBytes;
	if (l && (!i.is0(o.a) || typeof l.beta != "bigint" || !Array.isArray(l.basises))) throw Error("invalid endo: expected \"beta\": bigint and \"basises\": array");
	let g = l ? {
		beta: l.beta,
		basises: l.basises.map((e) => [...e])
	} : void 0, _ = os(i, a);
	function v() {
		if (!i.isOdd) throw Error("compression is not supported: Field does not have .isOdd()");
	}
	let y = m === void 0 ? function(e, t, n) {
		if (t.is0()) {
			if (!u) throw Error("bad point: ZERO");
			return Uint8Array.of(0);
		}
		let { x: r, y: a } = t.toAffine(), o = i.toBytes(r);
		return it(n, "isCompressed"), n ? (v(), B(as(!i.isOdd(a)), o)) : B(Uint8Array.of(4), o, i.toBytes(a));
	} : m, b = p === void 0 ? function(e) {
		z(e, void 0, "Point");
		let { publicKey: t, publicKeyUncompressed: n } = _, r = e.length, a = e[0], o = e.subarray(1);
		if (u && r === 1 && a === 0) return {
			x: i.ZERO,
			y: i.ZERO
		};
		if (r === t && (a === 2 || a === 3)) {
			let e = i.fromBytes(o);
			if (!i.isValid(e)) throw Error("bad point: is not on curve, wrong x");
			let t = C(e), n;
			try {
				n = i.sqrt(t);
			} catch (e) {
				let t = e instanceof Error ? ": " + e.message : "";
				throw Error("bad point: is not on curve, sqrt error" + t);
			}
			v();
			let r = i.isOdd(n);
			return (a & 1) == 1 !== r && (n = i.neg(n)), {
				x: e,
				y: n
			};
		}
		if (r === n && a === 4) {
			let e = i.BYTES, t = i.fromBytes(o.subarray(0, e)), n = i.fromBytes(o.subarray(e, e * 2));
			if (!w(t, n)) throw Error("bad point: is not on curve");
			return {
				x: t,
				y: n
			};
		}
		throw Error(`bad point: got length ${r}, expected compressed=${t} or uncompressed=${n}`);
	} : p, x = i.mul(o.b, rs), S = i.is0(o.a) ? (e) => i.ZERO : (e) => i.mul(o.a, e);
	function C(e) {
		let t = i.sqr(e), n = i.mul(t, e);
		return i.add(i.add(n, i.mul(e, o.a)), o.b);
	}
	function w(e, t) {
		let n = i.sqr(t), r = C(e);
		return i.eql(n, r);
	}
	if (!w(o.Gx, o.Gy)) throw Error("bad curve params: generator point");
	let T = i.mul(i.pow(o.a, rs), is), E = i.mul(i.sqr(o.b), BigInt(27));
	if (i.is0(i.add(T, E))) throw Error("bad curve params: a or b");
	function D(e, t, n = !1) {
		if (!i.isValid(t) || n && i.is0(t)) throw Error(`bad point coordinate ${e}`);
		return typeof t == "object" && t ? i.create(t) : t;
	}
	function O(e) {
		if (!(e instanceof j)) throw Error("Weierstrass Point expected");
	}
	function k(e, t, n, r) {
		if (!a.isValid(r)) throw RangeError("invalid scalar: out of range");
		if (g) {
			let { k1neg: o, k1: s, k2neg: c, k2: l } = function(e) {
				if (!g || !g.basises) throw Error("no endo");
				return function(e, t, n) {
					an("scalar", e, q, n);
					let [[r, i], [a, o]] = t, s = lo(o * e, n), c = lo(-i * e, n), l = e - s * r - c * a, u = -s * i - c * o, d = l < q, f = u < q;
					d && (l = -l), f && (u = -u);
					let p = sn(Math.ceil(on(n) / 2)) + ts;
					if (l < q || l >= p || u < q || u >= p) throw Error("splitScalar (endomorphism): failed for k");
					return {
						k1neg: d,
						k1: l,
						k2neg: f,
						k2: u
					};
				}(e, g.basises, a.ORDER);
			}(r), u = new j(i.mul(n.X, g.beta), n.Y, n.Z);
			e.push(o ? n.negate() : n, c ? u.negate() : u), t.push(s, l);
		} else e.push(n), t.push(r);
	}
	let A = /* @__PURE__ */ new WeakSet();
	class j {
		constructor(e, t, n) {
			N(this, "X", void 0), N(this, "Y", void 0), N(this, "Z", void 0), this.X = D("x", e), this.Y = D("y", t, !0), this.Z = D("z", n), Object.freeze(this);
		}
		static CURVE() {
			return o;
		}
		static fromAffine(e) {
			let { x: t, y: n } = e || {};
			if (!e || !i.isValid(t) || !i.isValid(n)) throw Error("invalid affine point");
			if (e instanceof j) throw Error("projective point not allowed");
			return i.is0(t) && i.is0(n) ? j.ZERO : new j(t, n, i.ONE);
		}
		static fromBytes(e) {
			let t = j.fromAffine(b(z(e, void 0, "point")));
			return t.assertValidity(), t;
		}
		static fromHex(e) {
			return j.fromBytes(ue(e));
		}
		get x() {
			return this.toAffine().x;
		}
		get y() {
			return this.toAffine().y;
		}
		precompute(e = 6, t = !0) {
			return P.setWindowSize(this, e), t || this.multiply(rs), this;
		}
		assertValidity() {
			let e = this;
			if (e.is0()) {
				if (u && i.is0(e.X) && i.eql(e.Y, i.ONE) && i.is0(e.Z)) return;
				throw Error("bad point: ZERO");
			}
			if (A.has(e)) return;
			let { x: t, y: n } = e.toAffine();
			if (!i.isValid(t) || !i.isValid(n)) throw Error("bad point: x or y not field elements");
			if (!w(t, n)) throw Error("bad point: equation left != right");
			if (!e.isTorsionFree()) throw Error("bad point: not in prime-order subgroup");
			A.add(e);
		}
		hasEvenY() {
			let { y: e } = this.toAffine();
			if (!i.isOdd) throw Error("Field doesn't support isOdd");
			return !i.isOdd(e);
		}
		equals(e) {
			O(e);
			let { X: t, Y: n, Z: r } = this, { X: a, Y: o, Z: s } = e, c = i.eql(i.mul(t, s), i.mul(a, r)), l = i.eql(i.mul(n, s), i.mul(o, r));
			return c && l;
		}
		negate() {
			return new j(this.X, i.neg(this.Y), this.Z);
		}
		double() {
			let { X: e, Y: t, Z: n } = this, r = i.ZERO, a = i.ZERO, o = i.ZERO, s = i.mul(e, e), c = i.mul(t, t), l = i.mul(n, n), u = i.mul(e, t);
			return u = i.add(u, u), o = i.mul(e, n), o = i.add(o, o), r = S(o), a = i.mul(x, l), a = i.add(r, a), r = i.sub(c, a), a = i.add(c, a), a = i.mul(r, a), r = i.mul(u, r), o = i.mul(x, o), l = S(l), u = i.sub(s, l), u = S(u), u = i.add(u, o), o = i.add(s, s), s = i.add(o, s), s = i.add(s, l), s = i.mul(s, u), a = i.add(a, s), l = i.mul(t, n), l = i.add(l, l), s = i.mul(l, u), r = i.sub(r, s), o = i.mul(l, c), o = i.add(o, o), o = i.add(o, o), new j(r, a, o);
		}
		add(e) {
			O(e);
			let { X: t, Y: n, Z: r } = this, { X: a, Y: o, Z: s } = e, c = i.ZERO, l = i.ZERO, u = i.ZERO, d = i.mul(t, a), f = i.mul(n, o), p = i.mul(r, s), m = i.add(t, n), h = i.add(a, o);
			m = i.mul(m, h), h = i.add(d, f), m = i.sub(m, h), h = i.add(t, r);
			let g = i.add(a, s);
			return h = i.mul(h, g), g = i.add(d, p), h = i.sub(h, g), g = i.add(n, r), c = i.add(o, s), g = i.mul(g, c), c = i.add(f, p), g = i.sub(g, c), u = S(h), c = i.mul(x, p), u = i.add(c, u), c = i.sub(f, u), u = i.add(f, u), l = i.mul(c, u), f = i.add(d, d), f = i.add(f, d), p = S(p), h = i.mul(x, h), f = i.add(f, p), p = i.sub(d, p), p = S(p), h = i.add(h, p), d = i.mul(f, h), l = i.add(l, d), d = i.mul(g, h), c = i.mul(m, c), c = i.sub(c, d), d = i.mul(m, f), u = i.mul(g, u), u = i.add(u, d), new j(c, l, u);
		}
		subtract(e) {
			return O(e), this.add(e.negate());
		}
		is0() {
			return this.equals(j.ZERO);
		}
		multiply(e) {
			if (!a.isValidNot0(e)) throw RangeError("invalid scalar: out of range");
			let { p: t, f: n } = P.mulSecret(this, e, s, M);
			return M([t, n])[0];
		}
		multiplyUnsafe(e) {
			let t = this;
			if (!a.isValid(e)) throw RangeError("invalid scalar: out of range");
			if (e === q || t.is0()) return j.ZERO;
			if (e === ts) return t;
			if (P.hasWindowSize(this)) return P.mulUnsafe(t, e, M);
			let n = [], r = [];
			return k(n, r, t, e), to(j, n, r);
		}
		mulAddUnsafe(e, t, n) {
			O(t);
			let r = [], i = [];
			return k(r, i, this, e), k(r, i, t, n), to(j, r, i);
		}
		toAffine(e) {
			let t = this, n = e;
			if (n != null && !i.isValid(n)) throw RangeError("\"invertedZ\" expected valid field element");
			let { X: r, Y: a, Z: o } = t;
			if (i.eql(o, i.ONE)) return {
				x: r,
				y: a
			};
			let s = t.is0();
			n ?? (n = s ? i.ONE : i.inv(o));
			let c = i.mul(r, n), l = i.mul(a, n), u = i.mul(o, n);
			if (s) return {
				x: i.ZERO,
				y: i.ZERO
			};
			if (!i.eql(u, i.ONE)) throw Error("invZ was invalid");
			return {
				x: c,
				y: l
			};
		}
		isTorsionFree() {
			return s === ts ? !0 : f ? f(j, this) : P.mulUnsafe(this, c).is0();
		}
		clearCofactor() {
			return s === ts ? this : d ? d(j, this) : this.multiplyUnsafe(s);
		}
		isSmallOrder() {
			return s === ts ? this.is0() : this.clearCofactor().is0();
		}
		toBytes(e = !0) {
			return it(e, "isCompressed"), this.assertValidity(), y(j, this, e);
		}
		toHex(e = !0) {
			return le(this.toBytes(e));
		}
		toString() {
			return `<Point ${this.is0() ? "ZERO" : this.toHex()}>`;
		}
	}
	n = j, N(j, "BASE", new n(o.Gx, o.Gy, i.ONE)), N(j, "ZERO", new n(i.ZERO, i.ONE, i.ZERO)), N(j, "Fp", i), N(j, "Fn", a);
	let M = (e) => function(e, t) {
		oa(e), la(t, e);
		let n = ri(e.Fp, t.map((e) => e.Z));
		return t.map((t, r) => e.fromAffine(t.toAffine(n[r])));
	}(j, e), P = new eo(j, h);
	return P.bits >= 6 && j.BASE.precompute(6), Object.freeze(j.prototype), Object.freeze(j), j;
}(cs, {
	Fp: ec,
	endo: e
}), nc = /* @__PURE__ */ function(e, t, n = {}) {
	oa(e);
	let r = t;
	g(r), cn(n, {}, {
		hmac: "function",
		lowS: "boolean",
		randomBytes: "function",
		bits2int: "function",
		bits2int_modN: "function"
	});
	let i = Object.assign({}, n), a = i.randomBytes === void 0 ? et : i.randomBytes, o = i.hmac === void 0 ? (e, t) => oo(r, e, t) : i.hmac, { Fp: s, Fn: c } = e, { ORDER: l, BITS: u } = c, d = li(l), f = ca(a, d), { keygen: p, getPublicKey: h, getSharedSecret: _, utils: v, lengths: y } = ss(e, i), b = {
		prehash: !0,
		lowS: typeof i.lowS != "boolean" || i.lowS,
		format: "compact",
		extraEntropy: !1
	}, x = l * ns + ts < s.ORDER;
	function S(e) {
		return e > l >> ts;
	}
	function C(e, t) {
		if (!c.isValidNot0(t)) throw Error(`invalid signature ${e}: out of range 1..Point.Fn.ORDER`);
		return t;
	}
	function w(e, t, n) {
		return function() {
			if (!s.isOdd) throw Error("Field doesn't support isOdd");
		}(), (e === n ? 0 : 2) | Number(s.isOdd(t));
	}
	function T() {
		if (x) throw Error("\"recovered\" sig type is not supported for cofactor >2 curves");
	}
	function E(e, t) {
		uo(t);
		let n = y.signature;
		return z(e, t === "compact" ? n : t === "recovered" ? n + 1 : void 0);
	}
	class D {
		constructor(e, t, n) {
			if (N(this, "r", void 0), N(this, "s", void 0), N(this, "recovery", void 0), this.r = C("r", e), this.s = C("s", t), n != null) {
				if (T(), ![
					0,
					1,
					2,
					3
				].includes(n)) throw Error("invalid recovery id");
				this.recovery = n;
			}
			Object.freeze(this);
		}
		static fromBytes(e, t = b.format) {
			E(e, t);
			let n;
			if (t === "der") {
				if (e.length > 2 * c.BYTES + 16) throw new co.Err("invalid signature: DER signature too long");
				let { r: t, s: n } = co.toSig(z(e), c.BYTES + 1);
				return new D(t, n);
			}
			t === "recovered" && (n = e[0], t = "compact", e = e.subarray(1));
			let r = y.signature / 2, i = e.subarray(0, r), a = e.subarray(r, r * 2);
			return new D(c.fromBytes(i), c.fromBytes(a), n);
		}
		static fromHex(e, t) {
			return this.fromBytes(ue(e), t);
		}
		assertRecovery() {
			let { recovery: e } = this;
			if (e == null) throw Error("invalid recovery id: must be present");
			return e;
		}
		addRecoveryBit(e) {
			return new D(this.r, this.s, e);
		}
		recoverPublicKey(t) {
			let { r: n, s: r } = this, i = this.assertRecovery(), a = i === 2 || i === 3 ? n + l : n;
			if (!s.isValid(a)) throw Error("invalid recovery id: sig.r+curve.n != R.x");
			let o = s.toBytes(a), u = e.fromBytes(B(as(!(i & 1)), o)), d = c.inv(a), f = k(z(t, void 0, "msgHash")), p = c.create(-f * d), m = c.create(r * d), h = e.BASE.mulAddUnsafe(p, u, m);
			if (h.is0()) throw Error("invalid recovery: point at infinify");
			return h.assertValidity(), h;
		}
		hasHighS() {
			return S(this.s);
		}
		toBytes(e = b.format) {
			if (uo(e), e === "der") return ue(co.hexFromSig(this));
			let { r: t, s: n } = this, r = c.toBytes(t), i = c.toBytes(n);
			return e === "recovered" ? (T(), B(Uint8Array.of(this.assertRecovery()), r, i)) : B(r, i);
		}
		toHex(e) {
			return le(this.toBytes(e));
		}
	}
	Object.freeze(D.prototype), Object.freeze(D);
	let O = i.bits2int === void 0 ? function(e) {
		if (e.length > 8192) throw Error("input is too large");
		let t = lt(e), n = e.length * 8 - u;
		return n > 0 ? t >> BigInt(n) : t;
	} : i.bits2int, k = i.bits2int_modN === void 0 ? function(e) {
		return c.create(O(e));
	} : i.bits2int_modN, A = sn(u);
	function j(e) {
		return an("num < 2^" + u, e, q, A), c.toBytes(e);
	}
	function M(e, t) {
		return z(e, void 0, "message"), t ? z(r(e), void 0, "prehashed message") : e;
	}
	return Object.freeze({
		keygen: p,
		getPublicKey: h,
		getSharedSecret: _,
		utils: v,
		lengths: y,
		Point: e,
		sign: function(t, n, i = {}) {
			let { seed: s, k2sig: u } = function(t, n, r) {
				let { lowS: i, prehash: o, extraEntropy: s } = es(r, b);
				t = M(t, o);
				let u = k(t), p = c.fromBytes(n);
				if (!c.isValidNot0(p)) throw Error("invalid private key");
				let m = [j(p), j(u)];
				if (s != null && s !== !1) {
					let e = s === !0 ? a(y.secretKey) : s;
					m.push(z(e, void 0, "extraEntropy"));
				}
				let h = B(...m), g = u;
				return {
					seed: h,
					k2sig: function(t) {
						let n = O(t);
						if (!c.isValidNot0(n)) return;
						let r = e.BASE.multiply(n).toAffine(), a = c.create(r.x), o;
						if (a === q) return;
						if (f !== void 0) {
							let e = lt(ui(f(d), l)), t = c.inv(c.mul(e, n)), r = c.mul(e, g), i = c.mul(e, p);
							o = c.create(t * c.create(r + i * a));
						} else {
							let e = function(e, t) {
								if (t <= H) throw Error("invertCt: expected prime modulus > 1, got " + t);
								let n = W(e, t);
								if (n === V) throw Error("invertCt: expected non-zero number");
								let r = or(n, t - U, t);
								if (W(n * r, t) !== H) throw Error("invertCt: does not exist");
								return r;
							}(n, l);
							o = c.create(e * c.create(g + a * p));
						}
						if (o === q) return;
						let s = w(r.x, r.y, a), u = o;
						return i && S(o) && (u = c.neg(o), s ^= 1), new D(a, u, x ? void 0 : s);
					}
				};
			}(t, n, i);
			return function(e, t, n) {
				if (m(e, "hashLen"), m(t, "qByteLen"), typeof n != "function") throw TypeError("hmacFn must be a function");
				let r = (e) => new Uint8Array(e), i = Uint8Array.of(), a = Uint8Array.of(0), o = Uint8Array.of(1), s = r(e), c = r(e), l = 0, u = () => {
					s.fill(1), c.fill(0), l = 0;
				}, d = (...e) => n(c, B(s, ...e)), f = (e = i) => {
					c = d(a, e), s = d(), e.length !== 0 && (c = d(o, e), s = d());
				}, p = () => {
					if (l++ >= 1e3) throw Error("drbg: tried max amount of iterations");
					let e = 0, n = [];
					for (; e < t;) {
						s = d();
						let t = s.slice();
						n.push(t), e += s.length;
					}
					return B(...n);
				};
				return (e, t) => {
					u(), f(e);
					let n;
					for (; (n = t(p())) === void 0;) f();
					return u(), n;
				};
			}(r.outputLen, c.BYTES, o)(s, u).toBytes(i.format);
		},
		verify: function(t, n, r, i = {}) {
			let { lowS: a, prehash: o, format: s } = es(i, b);
			if (r = z(r, void 0, "publicKey"), n = M(n, o), !de(t)) {
				let e = t instanceof D ? ", use sig.toBytes()" : "";
				throw Error("verify expects Uint8Array signature" + e);
			}
			E(t, s);
			try {
				let i = D.fromBytes(t, s), o = e.fromBytes(r);
				if (o.is0() || a && i.hasHighS()) return !1;
				let { r: l, s: u } = i, d = k(n), f = c.inv(u), p = c.create(d * f), m = c.create(l * f), h = e.BASE.mulAddUnsafe(p, o, m);
				if (h.is0()) return !1;
				let g = h.toAffine();
				return !(c.create(g.x) !== l || s === "recovered" && i.recovery !== w(g.x, g.y, l));
			} catch {
				return !1;
			}
		},
		recoverPublicKey: function(e, t, n = {}) {
			let { prehash: r } = es(n, b);
			return t = M(t, r), D.fromBytes(e, "recovered").recoverPublicKey(t).toBytes();
		},
		Signature: D,
		hash: r
	});
}(tc, re), rc = Object.create(null);
function ic(e, ...t) {
	let n = rc[e];
	if (n === void 0) {
		let t = re(function(e) {
			if (typeof e != "string") throw TypeError("ascii string expected, got " + typeof e);
			return Uint8Array.from(e, (t, n) => {
				let r = t.charCodeAt(0);
				if (t.length !== 1 || r > 127) throw RangeError(`string contains non-ASCII character "${e[n]}" with code ${r} at position ${n}`);
				return r;
			});
		}(e));
		n = B(t, t), rc[e] = n;
	}
	return re(B(n, ...t));
}
var ac = (e) => e.toBytes(!0).slice(1), oc = ({ x: e }) => ec.toBytes(e), sc = (e) => !ec.isOdd(e);
function cc(e) {
	let { Fn: t, BASE: n } = tc, r = t.fromBytes(z(e, 32, "secretKey")), i = n.multiply(r).toAffine();
	return {
		scalar: sc(i.y) ? r : t.neg(r),
		bytes: oc(i)
	};
}
function lc(e) {
	let t = ec;
	if (!t.isValidNot0(e)) throw Error("invalid x: Fail if x ≥ p");
	let n = t.sqr(e), r = t.add(t.mulN(n, e), BigInt(7)), i = t.sqrt(r);
	sc(i) || (i = t.neg(i));
	let a = tc.fromAffine({
		x: e,
		y: i
	});
	return a.assertValidity(), a;
}
var uc = lt;
function dc(...e) {
	return tc.Fn.create(uc(ic("BIP0340/challenge", ...e)));
}
function el(e) {
	return cc(e).bytes;
}
function tl(e, t, n = j(32)) {
	let { Fn: r, BASE: i } = tc, a = tn(z(e, void 0, "message")), { bytes: o, scalar: s } = cc(t), c = z(n, 32, "auxRand"), l = ic("BIP0340/nonce", r.toBytes(s ^ uc(ic("BIP0340/aux", c))), o, a), u = r.create(uc(l));
	if (u === us) throw Error("sign failed: k is zero");
	let d = i.multiply(u).toAffine(), f = sc(d.y) ? u : r.neg(u), p = oc(d), m = dc(p, o, a), h = /* @__PURE__ */ new Uint8Array(64);
	if (h.set(p, 0), h.set(r.toBytes(r.create(f + m * s)), 32), !nl(h, a, o)) throw Error("sign: Invalid signature produced");
	return h;
}
function nl(e, t, n) {
	let { Fp: r, Fn: i, BASE: a } = tc, o = z(e, 64, "signature"), s = z(t, void 0, "message"), c = z(n, 32, "publicKey");
	try {
		let e = lc(uc(c)), t = o.subarray(0, 32), n = uc(t);
		if (!r.isValidNot0(n)) return !1;
		let l = uc(o.subarray(32, 64));
		if (!i.isValidNot0(l)) return !1;
		let u = dc(t, ac(e), s), d = a.mulAddUnsafe(l, e, i.neg(u)), { x: f, y: p } = d.toAffine();
		return !(d.is0() || !sc(p) || !r.eql(f, n));
	} catch {
		return !1;
	}
}
var rl = /* @__PURE__ */ (() => {
	let e = (e) => (e = e === void 0 ? j(48) : e, ui(z(e, 48, "seed"), cs.n));
	return Object.freeze({
		keygen: io(e, el),
		getPublicKey: el,
		sign: tl,
		verify: nl,
		Point: tc,
		utils: Object.freeze({
			randomSecretKey: e,
			taggedHash: ic,
			lift_x: lc,
			pointToBytes: ac
		}),
		lengths: Object.freeze({
			secretKey: 32,
			publicKey: 32,
			publicKeyHasPrefix: !1,
			signature: 64,
			seed: 48
		})
	});
})();
// node_modules/nostr-tools/node_modules/@noble/hashes/utils.js
function il(e) {
	return e instanceof Uint8Array || ArrayBuffer.isView(e) && e.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in e && e.BYTES_PER_ELEMENT === 1;
}
var al = (e) => e ? `"${e}" ` : "";
function ol(e, t = "") {
	if (typeof e != "number") throw TypeError(al(t) + "expected number, got " + typeof e);
	if (!Number.isSafeInteger(e) || e < 0) throw RangeError(al(t) + "expected integer >= 0, got " + e);
	return e;
}
function sl(e, t, n = "") {
	if (il(e) && (t === void 0 || e.length === t)) return e;
	t !== void 0 && ol(t, "length");
	let r = il(e), i = t === void 0 ? "" : ` of length ${t}`, a = r ? `length=${e.length}` : `type=${typeof e}`, o = al(n) + "expected Uint8Array" + i + ", got " + a;
	throw r ? RangeError(o) : TypeError(o);
}
function cl(e) {
	if (typeof e != "function" || typeof e.create != "function") throw TypeError("expected hash wrapped by utils.createHasher");
	if (ol(e.outputLen), ol(e.blockLen), e.outputLen < 1 || e.blockLen < 1) throw Error("hash blockLen / outputLen must be >= 1");
}
var ll = (e, t) => {
	if (typeof e != "object" || !e || Array.isArray(e)) throw TypeError((t === "object" ? "" : `"${t}" `) + "expected object, got type=" + typeof e);
}, ul = (e, t) => {
	ll(e, t);
	let n = Object.getPrototypeOf(e);
	if (n !== Object.prototype && n !== null) throw TypeError(`"${t}" expected plain object`);
	if (Object.hasOwn(e, "__proto__")) throw TypeError(`"${t}.__proto__" is not allowed`);
};
function dl(e, t = !0) {
	if (e.destroyed) throw Error("hash was destroyed");
	if (t && e.finished) throw Error("digest() was already called");
}
function eu(e, t) {
	sl(e, void 0, "output");
	let n = t.outputLen;
	if (!(e.length >= n)) throw RangeError("\"output\" expected length >= " + n);
}
function tu(...e) {
	for (let t = 0; t < e.length; t++) e[t].fill(0);
}
function nu(e) {
	return new DataView(e.buffer, e.byteOffset, e.byteLength);
}
function J(e, t) {
	return e << 32 - t | e >>> t;
}
var ru = typeof Uint8Array.from([]).toHex == "function" && typeof Uint8Array.fromHex == "function", iu = /* @__PURE__ */ Array.from({ length: 256 }, (e, t) => t.toString(16).padStart(2, "0"));
function Y(e) {
	if (sl(e), ru) return e.toHex();
	let t = "";
	for (let n = 0; n < e.length; n++) t += iu[e[n]];
	return t;
}
function au(e) {
	return e >= 48 && e <= 57 ? e - 48 : e >= 65 && e <= 70 ? e - 55 : e >= 97 && e <= 102 ? e - 87 : void 0;
}
function X(e) {
	if (typeof e != "string") throw TypeError("hex string expected, got " + typeof e);
	if (ru) try {
		return Uint8Array.fromHex(e);
	} catch (e) {
		throw e instanceof SyntaxError ? RangeError(e.message) : e;
	}
	let t = e.length, n = t / 2;
	if (t % 2) throw RangeError("hex string expected, got unpadded hex of length " + t);
	let r = new Uint8Array(n);
	for (let t = 0, i = 0; t < n; t++, i += 2) {
		let n = au(e.charCodeAt(i)), a = au(e.charCodeAt(i + 1));
		if (n === void 0 || a === void 0) {
			let t = e[i] + e[i + 1];
			throw RangeError("hex string expected, got non-hex character \"" + t + "\" at index " + i);
		}
		r[t] = n * 16 + a;
	}
	return r;
}
function ou(...e) {
	let t = 0;
	for (let n = 0; n < e.length; n++) {
		let r = e[n];
		sl(r), t += r.length;
	}
	let n = new Uint8Array(t);
	for (let t = 0, r = 0; t < e.length; t++) {
		let i = e[t];
		n.set(i, r), r += i.length;
	}
	return n;
}
function su(e, t, n = "opts") {
	return ul(e, "defaults"), t !== void 0 && ul(t, n), Object.assign(Object.create(null), e, t);
}
function cu(e = 32) {
	ol(e, "bytesLength");
	let t = typeof globalThis == "object" ? globalThis.crypto : null;
	if (typeof t?.getRandomValues != "function") throw Error("crypto.getRandomValues must be defined");
	if (e > 65536) throw RangeError(`"bytesLength" expected <= 65536, got ${e}`);
	return t.getRandomValues(new Uint8Array(e));
}
// node_modules/nostr-tools/node_modules/@noble/hashes/_md.js
function lu(e, t, n) {
	return e & t ^ ~e & n;
}
function uu(e, t, n) {
	return e & t ^ e & n ^ t & n;
}
var du = class {
	constructor(e, t, n, r) {
		N(this, "blockLen", void 0), N(this, "outputLen", void 0), N(this, "canXOF", !1), N(this, "padOffset", void 0), N(this, "isLE", void 0), N(this, "buffer", void 0), N(this, "view", void 0), N(this, "finished", !1), N(this, "length", 0), N(this, "pos", 0), N(this, "destroyed", !1), this.blockLen = e, this.outputLen = t, this.padOffset = n, this.isLE = r, this.buffer = new Uint8Array(e), this.view = nu(this.buffer);
	}
	update(e) {
		dl(this), sl(e);
		let { view: t, buffer: n, blockLen: r } = this, i = e.length, a = !1;
		for (let o = 0; o < i;) {
			let s = Math.min(r - this.pos, i - o);
			if (s === r) {
				let t = nu(e);
				for (; r <= i - o; o += r) this.process(t, o);
				a = !0;
			} else n.set(o === 0 && s === i ? e : e.subarray(o, o + s), this.pos), this.pos += s, o += s, this.pos === r && (this.process(t, 0), this.pos = 0, a = !0);
		}
		return this.length += e.length, a && this.roundClean(), this;
	}
	digestInto(e) {
		dl(this), eu(e, this), this.finished = !0;
		let { buffer: t, view: n, blockLen: r, isLE: i } = this, { pos: a } = this;
		t[a++] = 128, t.fill(0, a), this.padOffset > r - a && (this.process(n, 0), t.fill(0)), function(e, t, n, r) {
			let i = n / 2 ** 32 | 0, a = n >>> 0;
			e.setUint32(t, r ? a : i, r), e.setUint32(t + 4, r ? i : a, r);
		}(n, r - 8, this.length * 8, i), this.process(n, 0), this.roundClean();
		let o = e === t ? n : nu(e), s = this.outputLen, c = s / 4, l = this.get();
		if (s % 4 || c > l.length) throw Error("invalid outputLen");
		for (let e = 0; e < c; e++) o.setUint32(4 * e, l[e], i);
	}
	digest() {
		let { buffer: e, outputLen: t } = this;
		this.digestInto(e);
		let n = e.slice(0, t);
		return this.destroy(), n;
	}
	_cloneIntoMeta(e) {
		let { buffer: t, length: n, finished: r, destroyed: i, pos: a } = this;
		return e.destroyed = i, e.finished = r, e.length = n, e.pos = a, a && e.buffer.set(t), e;
	}
	clone() {
		return this._cloneInto();
	}
}, ed = /* @__PURE__ */ Uint32Array.from([
	0x6a09e667,
	0xbb67ae85,
	0x3c6ef372,
	0xa54ff53a,
	0x510e527f,
	0x9b05688c,
	528734635,
	0x5be0cd19
]), 
// node_modules/nostr-tools/node_modules/@noble/hashes/sha2.js
td = /* @__PURE__ */ Uint32Array.from([
	0x428a2f98,
	0x71374491,
	0xb5c0fbcf,
	0xe9b5dba5,
	961987163,
	0x59f111f1,
	0x923f82a4,
	0xab1c5ed5,
	0xd807aa98,
	310598401,
	607225278,
	0x550c7dc3,
	0x72be5d74,
	0x80deb1fe,
	0x9bdc06a7,
	0xc19bf174,
	0xe49b69c1,
	0xefbe4786,
	0xfc19dc6,
	604807628,
	770255983,
	0x4a7484aa,
	0x5cb0a9dc,
	0x76f988da,
	0x983e5152,
	0xa831c66d,
	0xb00327c8,
	0xbf597fc7,
	0xc6e00bf3,
	0xd5a79147,
	0x6ca6351,
	338241895,
	666307205,
	773529912,
	0x4d2c6dfc,
	0x53380d13,
	0x650a7354,
	0x766a0abb,
	0x81c2c92e,
	0x92722c85,
	0xa2bfe8a1,
	0xa81a664b,
	0xc24b8b70,
	0xc76c51a3,
	0xd192e819,
	0xd6990624,
	0xf40e3585,
	275423344,
	430227734,
	506948616,
	659060556,
	883997877,
	958139571,
	0x4ed8aa4a,
	0x5b9cca4f,
	0x682e6ff3,
	0x748f82ee,
	0x78a5636f,
	0x84c87814,
	0x8cc70208,
	0x90befffa,
	0xa4506ceb,
	0xbef9a3f7,
	0xc67178f2
]), Z = /* @__PURE__ */ new Uint32Array(64), nd = class extends du {
	constructor(e, t) {
		super(64, e, 8, !1), N(this, "A", 0), N(this, "B", 0), N(this, "C", 0), N(this, "D", 0), N(this, "E", 0), N(this, "F", 0), N(this, "G", 0), N(this, "H", 0), this.A = t[0] | 0, this.B = t[1] | 0, this.C = t[2] | 0, this.D = t[3] | 0, this.E = t[4] | 0, this.F = t[5] | 0, this.G = t[6] | 0, this.H = t[7] | 0;
	}
	get() {
		let { A: e, B: t, C: n, D: r, E: i, F: a, G: o, H: s } = this;
		return [
			e,
			t,
			n,
			r,
			i,
			a,
			o,
			s
		];
	}
	set(e, t, n, r, i, a, o, s) {
		this.A = e | 0, this.B = t | 0, this.C = n | 0, this.D = r | 0, this.E = i | 0, this.F = a | 0, this.G = o | 0, this.H = s | 0;
	}
	_cloneInto(e) {
		return (e || (e = new this.constructor())).set(...this.get()), this._cloneIntoMeta(e);
	}
	process(e, t) {
		for (let n = 0; n < 16; n++, t += 4) Z[n] = e.getUint32(t, !1);
		for (let e = 16; e < 64; e++) {
			let t = Z[e - 15], n = Z[e - 2], r = J(t, 7) ^ J(t, 18) ^ t >>> 3, i = J(n, 17) ^ J(n, 19) ^ n >>> 10;
			Z[e] = i + Z[e - 7] + r + Z[e - 16] | 0;
		}
		let { A: n, B: r, C: i, D: a, E: o, F: s, G: c, H: l } = this;
		for (let e = 0; e < 64; e++) {
			let t = J(o, 6) ^ J(o, 11) ^ J(o, 25), u = l + t + lu(o, s, c) + td[e] + Z[e] | 0, d = (J(n, 2) ^ J(n, 13) ^ J(n, 22)) + uu(n, r, i) | 0;
			l = c, c = s, s = o, o = a + u | 0, a = i, i = r, r = n, n = u + d | 0;
		}
		n = n + this.A | 0, r = r + this.B | 0, i = i + this.C | 0, a = a + this.D | 0, o = o + this.E | 0, s = s + this.F | 0, c = c + this.G | 0, l = l + this.H | 0, this.set(n, r, i, a, o, s, c, l);
	}
	roundClean() {
		tu(Z);
	}
	destroy() {
		this.destroyed = !0, this.set(0, 0, 0, 0, 0, 0, 0, 0), tu(this.buffer);
	}
}, rd = class extends nd {
	constructor() {
		super(32, ed);
	}
}, id = /* @__PURE__ */ function(e, t = {}) {
	if (typeof e != "function") throw TypeError("\"hashCons\" expected function, got type=" + typeof e);
	t = su({}, t, "info");
	let n = (t, n) => e(n).update(t).digest(), r = e(void 0);
	return n.outputLen = r.outputLen, n.blockLen = r.blockLen, n.canXOF = r.canXOF, n.create = (t) => e(t), Object.assign(n, t), Object.freeze(n);
}(() => new rd(), { oid: Uint8Array.from([
	6,
	9,
	96,
	134,
	72,
	1,
	101,
	3,
	4,
	2,
	1
]) });
// node_modules/nostr-tools/lib/esm/pure.js
new TextDecoder("utf-8");
var ad = new TextEncoder(), od = Symbol("verified"), sd = (e) => e instanceof Object;
function cd(e) {
	return Y(id(ad.encode(function(e) {
		if (!function(e) {
			if (!sd(e) || typeof e.kind != "number" || typeof e.content != "string" || typeof e.created_at != "number" || typeof e.pubkey != "string" || !function(e) {
				if (e.length !== 64) return !1;
				for (let t = 0; t < 64; t++) {
					let n = e.charCodeAt(t);
					if (isNaN(n) || n < 48 || n > 102 || n > 57 && n < 97) return !1;
				}
				return !0;
			}(e.pubkey) || !Array.isArray(e.tags)) return !1;
			for (let t = 0; t < e.tags.length; t++) {
				let n = e.tags[t];
				if (!Array.isArray(n)) return !1;
				for (let e = 0; e < n.length; e++) if (typeof n[e] != "string") return !1;
			}
			return !0;
		}(e)) throw Error("can't serialize event with wrong or missing properties");
		return JSON.stringify([
			0,
			e.pubkey,
			e.created_at,
			e.kind,
			e.tags,
			e.content
		]);
	}(e))));
}
var t = new class {
	generateSecretKey() {
		return rl.utils.randomSecretKey();
	}
	getPublicKey(e) {
		return Y(rl.getPublicKey(e));
	}
	finalizeEvent(e, t) {
		return e.pubkey = Y(rl.getPublicKey(t)), e.id = cd(e), e.sig = Y(rl.sign(X(cd(e)), t)), e[od] = !0, e;
	}
	verifyEvent(e) {
		if (typeof e[od] == "boolean") return e[od];
		try {
			let t = cd(e);
			if (t !== e.id) return e[od] = !1, !1;
			let n = rl.verify(X(e.sig), X(t), X(e.pubkey));
			return e[od] = n, n;
		} catch {
			return e[od] = !1, !1;
		}
	}
}(), ud = t.generateSecretKey, dd = t.getPublicKey, ef = t.finalizeEvent, tf = t.verifyEvent;
// node_modules/nostr-tools/lib/esm/filter.js
function nf(e, t) {
	if (e.ids && e.ids.indexOf(t.id) === -1 || e.kinds && e.kinds.indexOf(t.kind) === -1 || e.authors && e.authors.indexOf(t.pubkey) === -1) return !1;
	for (let n in e) if (n[0] === "#") {
		let r = e[`#${n.slice(1)}`];
		if (r && !t.tags.find(([e, t]) => e === n.slice(1) && r.indexOf(t) !== -1)) return !1;
	}
	return !(e.since && t.created_at < e.since || e.until && t.created_at > e.until);
}
function rf(e, t) {
	for (let n = 0; n < e.length; n++) if (nf(e[n], t)) return !0;
	return !1;
}
// src/shared/listen.ts
var af = 1e3, of = 3e4, 
// src/shared/scores.ts
sf = 30711, cf = 30712, lf = "hidden", uf = /^([a-z][a-z0-9-]{0,39}):([A-Za-z0-9_-]{1,40}):([A-Za-z0-9-]{1,10})$/, df = 600, ep = (e, t, n) => {
	let r = `${e}:${t}:${n}`;
	if (!a(e) || !uf.test(r)) throw Error("board and period: letters, digits and hyphens only");
	return r;
}, tp = (e) => typeof e == "string" ? s([...s(e)].slice(0, 20).join("")) : "", np = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Europe/Berlin",
	year: "numeric",
	month: "2-digit"
}), rp = () => np.format(/* @__PURE__ */ new Date()), ip = (e, t, { maxPoints: n, minSeconds: r }) => Number.isInteger(e) && e >= 0 && e <= n && t >= r, ap = (e, t) => e.tags.find((e) => e[0] === t)?.[1] ?? "";
function op(e) {
	let t = uf.exec(ap(e, "d"));
	if (e.kind !== 30711 || !t) return null;
	try {
		let { name: n, points: r, seconds: i, details: a } = JSON.parse(e.content), o = tp(n);
		return !o || !Number.isSafeInteger(r) || r < 0 || !Number.isFinite(i) || i < 0 ? null : {
			player: e.pubkey,
			app: t[1],
			board: t[2],
			period: t[3],
			name: o,
			points: r,
			seconds: i,
			at: e.created_at,
			details: Object.fromEntries(Object.entries(a ?? {}).filter((e) => Number.isFinite(e[1])).slice(0, 8))
		};
	} catch {
		return null;
	}
}
var sp = class {
	constructor(e) {
		N(this, "latest", /* @__PURE__ */ new Map()), N(this, "hidden", null), N(this, "owner", void 0), this.owner = e;
	}
	add(e) {
		if (e.created_at > Date.now() / 1e3 + df) return !1;
		if (e.kind === 30712 && e.pubkey === this.owner && ap(e, "d") === "hidden") return this.hidden && !lp(e, this.hidden) ? !1 : (this.hidden = e, !0);
		if (e.kind !== 30711) return !1;
		let t = `${e.pubkey}/${ap(e, "d")}`, n = this.latest.get(t);
		return n && !lp(e, n) ? !1 : (this.latest.set(t, e), !0);
	}
	isHidden(e) {
		return cp(this.hidden).includes(e);
	}
	scores() {
		return [...this.latest.values()].map(op).filter((e) => e !== null).sort((e, t) => t.points - e.points || e.at - t.at);
	}
}, cp = (e) => e ? e.tags.filter((e) => e[0] === "p" && e[1]).map((e) => e[1]) : [], lp = (e, t) => e.created_at > t.created_at || e.created_at === t.created_at && e.id < t.id, 
// node_modules/@scure/base/index.js
n = (e) => Object.freeze(e());
function dp(e) {
	return e instanceof Uint8Array || ArrayBuffer.isView(e) && e.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in e && e.BYTES_PER_ELEMENT === 1;
}
function em(e) {
	if (!dp(e)) throw TypeError("Uint8Array expected");
}
function tm(e, t) {
	if (typeof t != "string") throw TypeError(`${e}: string expected`);
	return !0;
}
function nm(e, t = "number") {
	if (typeof e != "number") throw TypeError(`${t}: expected number, got ${typeof e}`);
	if (!Number.isSafeInteger(e)) throw RangeError(`${t}: expected safe integer, got ${e}`);
}
function rm(e, t) {
	if (!Array.isArray(t) || t.length !== 0 && !t.every((e) => Number.isSafeInteger(e))) throw TypeError(`${e}: array of numbers expected`);
}
function im(...e) {
	let t = (e) => e, n = (e, t) => (n) => e(t(n));
	return {
		encode: e.map((e) => e.encode).reduceRight(n, t),
		decode: e.map((e) => e.decode).reduce(n, t)
	};
}
var am = /* @__PURE__ */ (() => {
	let e = [];
	for (let t = 0; t < 40; t++) e.push(2 ** t);
	return e;
})();
function om(e, t = e.length) {
	let n = Array(t);
	for (let r = 0; r < t; r++) n[r] = e[r];
	return n;
}
var sm = /* @__PURE__ */ (() => {
	try {
		let e = new TextDecoder();
		return e.decode(Uint8Array.of(65, 48, 43, 127)) === "A0+" ? e : void 0;
	} catch {}
})(), cm = 8192;
function lm(e) {
	if (nm(e), e <= 0 || e > 8) throw RangeError("radix2: bits should be in (0..8]");
	let t = am[e] - 1;
	return {
		encode: (n) => {
			em(n);
			let r = n.length, i = new Uint8Array(Math.ceil(r * 8 / e)), a = 0, o = 0, s = 0;
			for (let c = 0; c < r;) for (c + 2 < r ? (a = a << 24 | n[c] << 16 | n[c + 1] << 8 | n[c + 2], o += 24, c += 3) : (a = (a << 8 | n[c]) & 65535, o += 8, c++); o -= e, i[s++] = a >> o & t, !(o < e););
			return o > 0 && (i[s] = a << e - o & t), i;
		},
		decode: (t) => {
			let n = t.length, r = new Uint8Array(Math.floor(n * e / 8)), i = 0, a = 0, o = 0;
			for (let s = 0; s < n; s++) for (i = (i << e | t[s]) & 65535, a += e; a >= 8; a -= 8) r[o++] = i >> a - 8 & 255;
			if (i = i << 8 - a & 255, a >= e) throw Error("Excess padding");
			if (i > 0) throw Error(`Non-zero padding: ${i}`);
			return r;
		}
	};
}
function um(e, t) {
	let n = e.length;
	if (n > 128) throw Error("alphabet: max 128 letters");
	let r = new Uint8Array(n), i = (/* @__PURE__ */ new Int8Array(128)).fill(-1);
	for (let t = 0; t < n; t++) {
		let n = e.charCodeAt(t);
		if (e.codePointAt(t) !== n || n > 127) throw Error("alphabet: single-char ASCII letters only");
		r[t] = n, i[n] = t;
	}
	if (t !== void 0) for (let e of Object.keys(t)) {
		let n = e.charCodeAt(0), r = i[t[e].charCodeAt(0)];
		if (e.length !== 1 || n > 127 || r === void 0 || r === -1) throw Error(`alphabet: invalid alias ${e}`);
		i[n] = r;
	}
	return {
		encode: (e) => {
			let t = new Uint8Array(e.length);
			for (let n = 0; n < e.length; n++) {
				let i = e[n], a = r[i];
				if (a === void 0) throw Error(`alphabet.encode: invalid digit ${i}`);
				t[n] = a;
			}
			return function(e) {
				let t = e.length;
				if (sm !== void 0 && t >= 12) return sm.decode(e);
				if (t <= cm) return String.fromCharCode.apply(null, e);
				let n = "";
				for (let r = 0; r < t; r += cm) n += String.fromCharCode.apply(null, e.subarray(r, r + cm));
				return n;
			}(t);
		},
		decode: (t) => {
			tm("decode", t);
			let n = t.length, r = new Uint8Array(n);
			for (let a = 0; a < n; a++) {
				let n = t.charCodeAt(a), o = n < 128 ? i[n] : -1;
				if (o === -1) throw Error(`Unknown letter "${t[a]}". Allowed: ${e}`);
				r[a] = o;
			}
			return r;
		}
	};
}
function dm(e, t = "=") {
	return nm(e), tm("padding", t), {
		encode(n) {
			for (; n.length * e % 8;) n += t;
			return n;
		},
		decode(n) {
			tm("decode", n);
			let r = n.length;
			if (r * e % 8) throw Error("padding: invalid length");
			for (; r > 0 && n[r - 1] === t; r--) if ((r - 1) * e % 8 == 0) throw Error("padding: excess padding");
			return n.slice(0, r);
		}
	};
}
function eh(e) {
	return function(e) {
		if (typeof e != "function") throw TypeError("function expected");
		return !0;
	}(e), function(...t) {
		try {
			return e.apply(null, t);
		} catch {}
	};
}
var th = typeof Uint8Array.from([]).toBase64 == "function" && typeof Uint8Array.fromBase64 == "function", nh = /[\t\n\f\r ]/, rh = (e, t) => {
	tm("base64", e);
	let n = t ? "base64url" : "base64";
	if (e.length > 0 && nh.test(e)) throw Error("invalid base64");
	return Uint8Array.fromBase64(e, {
		alphabet: n,
		lastChunkHandling: "strict"
	});
}, ih = /* @__PURE__ */ n(() => im(lm(6), um("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"), dm(6))), ah = /* @__PURE__ */ n(() => th ? {
	encode(e) {
		return em(e), e.toBase64();
	},
	decode(e) {
		return rh(e, !1);
	}
} : ih), oh = /* @__PURE__ */ um("qpzry9x8gf2tvdw0s3jn54khce6mua7l"), sh = /^[\x21-\x60\x7b-\x7e]+$/;
function ch(e, t) {
	for (let n = 0; n < t.length; n++) {
		let r = t.charCodeAt(n);
		if (r < 33 || r > 126) throw Error(`${e}: printable ASCII expected`);
	}
}
var lh = [
	996825010,
	642813549,
	513874426,
	0x3d4233dd,
	705979059
];
function uh(e) {
	let t = e >> 25, n = (e & 33554431) << 5;
	for (let e = 0; e < lh.length; e++) (t >> e & 1) == 1 && (n ^= lh[e]);
	return n;
}
function dh(e, t, n = 1) {
	let r = e.length, i = 1;
	for (let t = 0; t < r; t++) {
		let n = e.charCodeAt(t);
		if (n < 33 || n > 126) throw Error(`Invalid prefix (${e})`);
		i = uh(i) ^ n >> 5;
	}
	i = uh(i);
	for (let t = 0; t < r; t++) i = uh(i) ^ e.charCodeAt(t) & 31;
	for (let e of t) i = uh(i) ^ e;
	for (let e = 0; e < 6; e++) i = uh(i);
	i ^= n;
	let a = /* @__PURE__ */ new Uint8Array(6);
	for (let e = 0; e < 6; e++) a[e] = i >>> 5 * (5 - e) & 31;
	return oh.encode(a);
}
var eg = /* @__PURE__ */ n(() => function(e) {
	let t = lm(5), n = (e) => {
		em(e);
		let t = e.length, n = Array(Math.ceil(t * 8 / 5)), r = 0, i = 0, a = 0;
		for (let o = 0; o < t; o++) for (r = r << 8 | e[o], i += 8; i >= 5; i -= 5) n[a++] = r >> i - 5 & 31;
		return i > 0 && (n[a] = r << 5 - i & 31), n;
	}, r = (e) => {
		rm("radix2.decode", e);
		let n = e.length, r = new Uint8Array(n);
		for (let t = 0; t < n; t++) {
			let n = e[t];
			if (n < 0 || n >= 32) throw Error(`convertRadix2: invalid word=${n}`);
			r[t] = n;
		}
		return t.decode(r);
	}, i = eh(r);
	function a(e, t, n = 90) {
		tm("bech32.encode prefix", e), n !== !1 && nm(n, "limit"), dp(t) && (t = om(t)), rm("bech32.encode", t);
		let r = e.length;
		if (r === 0) throw TypeError(`Invalid prefix length ${r}`);
		let i = r + 7 + t.length;
		if (n !== !1 && i > n) throw TypeError(`Length ${i} exceeds limit ${n}`);
		ch("bech32.encode prefix", e);
		let a = e.toLowerCase(), o = dh(a, t, 1);
		return `${a}1${oh.encode(function(e) {
			let t = e.length, n = new Uint8Array(t);
			for (let r = 0; r < t; r++) {
				let t = e[r];
				if (t < 0 || t >= 32) throw Error(`alphabet.encode: invalid digit ${t}`);
				n[r] = t;
			}
			return n;
		}(t))}${o}`;
	}
	function o(e, t = 90) {
		tm("bech32.decode input", e), t !== !1 && nm(t, "limit");
		let n = e.length;
		if (n < 8 || t !== !1 && n > t) throw TypeError(`invalid string length ${n}, expected (8..${t})`);
		let r = e.toLowerCase();
		if (e !== r && !sh.test(e)) throw ch("bech32.decode input", e), Error("mixed-case string not allowed");
		let i = r.lastIndexOf("1");
		if (i === 0 || i === -1) throw Error("invalid separator \"1\"");
		let a = r.slice(0, i), o = r.slice(i + 1);
		if (o.length < 6) throw Error("invalid data length");
		let s = oh.decode(o), c = om(s, s.length - 6), l = dh(a, c, 1);
		if (!o.endsWith(l)) throw Error(`Invalid checksum in ${e}`);
		return {
			prefix: a,
			words: c
		};
	}
	return {
		encode: a,
		decode: o,
		encodeFromBytes: function(e, t) {
			return a(e, n(t));
		},
		decodeToBytes: function(e, t = 90) {
			let { prefix: n, words: i } = o(e, t);
			return {
				prefix: n,
				words: i,
				bytes: r(i)
			};
		},
		decodeUnsafe: eh(o),
		fromWords: r,
		fromWordsUnsafe: i,
		toWords: n
	};
}("bech32")), 
// node_modules/nostr-tools/lib/esm/nip19.js
tg = new TextDecoder("utf-8");
new TextEncoder();
var ng = 5e3;
function rg(e) {
	let t = {}, n = e;
	for (; n.length > 0;) {
		if (n.length < 2) throw Error("not enough data to read TLV");
		let e = n[0], r = n[1], i = n.slice(2, 2 + r);
		if (n = n.slice(2 + r), i.length < r) throw Error(`not enough data to read on TLV ${e}`);
		t[e] = t[e] || [], t[e].push(i);
	}
	return t;
}
// src/sdk/key.ts
function ig(e) {
	if (/^[0-9a-f]{64}$/.test(e)) return e;
	if (e.startsWith("npub1")) {
		let t = function(e) {
			let { prefix: t, words: n } = eg.decode(e, ng), r = new Uint8Array(eg.fromWords(n));
			switch (t) {
				case "nprofile": {
					let e = rg(r);
					if (!e[0]?.[0]) throw Error("missing TLV 0 for nprofile");
					if (e[0][0].length !== 32) throw Error("TLV 0 should be 32 bytes");
					return {
						type: "nprofile",
						data: {
							pubkey: Y(e[0][0]),
							relays: e[1] ? e[1].map((e) => tg.decode(e)) : []
						}
					};
				}
				case "nevent": {
					let e = rg(r);
					if (!e[0]?.[0]) throw Error("missing TLV 0 for nevent");
					if (e[0][0].length !== 32) throw Error("TLV 0 should be 32 bytes");
					if (e[2] && e[2][0].length !== 32) throw Error("TLV 2 should be 32 bytes");
					if (e[3] && e[3][0].length !== 4) throw Error("TLV 3 should be 4 bytes");
					return {
						type: "nevent",
						data: {
							id: Y(e[0][0]),
							relays: e[1] ? e[1].map((e) => tg.decode(e)) : [],
							author: e[2]?.[0] ? Y(e[2][0]) : void 0,
							kind: e[3]?.[0] ? parseInt(Y(e[3][0]), 16) : void 0
						}
					};
				}
				case "naddr": {
					let e = rg(r);
					if (!e[0]?.[0]) throw Error("missing TLV 0 for naddr");
					if (!e[2]?.[0]) throw Error("missing TLV 2 for naddr");
					if (e[2][0].length !== 32) throw Error("TLV 2 should be 32 bytes");
					if (!e[3]?.[0]) throw Error("missing TLV 3 for naddr");
					if (e[3][0].length !== 4) throw Error("TLV 3 should be 4 bytes");
					return {
						type: "naddr",
						data: {
							identifier: tg.decode(e[0][0]),
							pubkey: Y(e[2][0]),
							kind: parseInt(Y(e[3][0]), 16),
							relays: e[1] ? e[1].map((e) => tg.decode(e)) : []
						}
					};
				}
				case "nsec": return {
					type: t,
					data: r
				};
				case "npub":
				case "note": return {
					type: t,
					data: Y(r)
				};
				default: throw Error(`unknown prefix ${t}`);
			}
		}(e);
		if (t.type === "npub") return t.data;
	}
	throw Error("adminKey: public key from Crypto Manager expected (npub…)");
}
// src/sdk/outbox.ts
var ag = 8e3, og = class {
	constructor(e, t) {
		N(this, "relays", void 0), N(this, "key", void 0), N(this, "sockets", /* @__PURE__ */ new Map()), N(this, "idle", void 0), this.relays = e, this.key = t;
	}
	add(e) {
		this.write([...this.read(), e].slice(-100)), this.deliver(e);
	}
	resend() {
		for (let e of this.read()) this.deliver(e);
	}
	discard() {
		this.close();
		try {
			localStorage.removeItem(this.key);
		} catch {}
	}
	deliver(e) {
		let t = JSON.stringify(["EVENT", e]);
		for (let e of this.relays) {
			let n = this.connect(e);
			n && (n.readyState === WebSocket.OPEN ? n.send(t) : n.addEventListener("open", () => n.send(t), { once: !0 }));
		}
		this.closeWhenIdle();
	}
	connect(e) {
		let t = this.sockets.get(e);
		if (t && t.readyState <= WebSocket.OPEN) return t;
		try {
			let t = new WebSocket(e);
			return t.addEventListener("message", (e) => this.onMessage(e.data)), this.sockets.set(e, t), t;
		} catch {
			return null;
		}
	}
	onMessage(e) {
		try {
			let [t, n, r] = JSON.parse(String(e));
			t === "OK" && r === !0 && this.write(this.read().filter((e) => e.id !== n));
		} catch {}
	}
	closeWhenIdle() {
		clearTimeout(this.idle), this.idle = setTimeout(() => this.close(), ag);
	}
	close() {
		clearTimeout(this.idle);
		for (let e of this.sockets.values()) e.close();
		this.sockets.clear();
	}
	read() {
		try {
			let e = JSON.parse(localStorage.getItem(this.key) ?? "[]");
			return Array.isArray(e) ? e : [];
		} catch {
			return [];
		}
	}
	write(e) {
		try {
			e.length === 0 ? localStorage.removeItem(this.key) : localStorage.setItem(this.key, JSON.stringify(e));
		} catch {}
	}
};
// src/sdk/storage.ts
function sg(e) {
	try {
		return JSON.parse(localStorage.getItem(e) ?? "null");
	} catch {
		return null;
	}
}
function cg(e, t) {
	try {
		localStorage.setItem(e, JSON.stringify(t));
	} catch {}
}
function lg(e) {
	try {
		localStorage.removeItem(e);
	} catch {}
}
// src/sdk/leaderboard.ts
var ug = 86400, dg = 5, e_ = 100, t_ = 8e3, n_ = 500;
function r({ app: e, adminKey: t, boards: n, relays: r = ls }) {
	if (!a(e)) throw Error("app: lower-case letters, digits and hyphens only");
	let i = ig(t), o = `cm:${e}:players`, s = new og(r, `cm:${e}:scores-outbox`), c = sg(o) ?? {};
	s.resend();
	function l(e, t, n, r, i) {
		s.add(ef({
			kind: t,
			created_at: n,
			tags: [...r, ["expiration", String(n + 100 * ug)]],
			content: i
		}, X(e.key)));
	}
	return {
		submit: function({ name: t, board: r, points: a, seconds: s, period: u = rp(), details: d = {} }) {
			var f, p;
			let m = tp(t);
			if (!m) throw Error("A pseudonym is needed");
			let h = n[r];
			if (!h) throw Error(`The board "${r}" is not listed in boards`);
			if (!ip(a, s, h)) return !1;
			let g = ep(e, r, u), _ = (f = c)[p = m.toLowerCase()] ?? (f[p] = {
				key: Y(ud()),
				best: {}
			}), v = _.best[g];
			if (v && v.points >= a) return !1;
			let y = Math.max(i_(), (v?.at ?? 0) + 1);
			l(_, sf, y, [["d", g], ["p", i]], JSON.stringify({
				name: m,
				points: a,
				seconds: Math.round(s),
				details: d
			})), _.best[g] = {
				points: a,
				at: y
			};
			for (let [e, t] of Object.entries(_.best)) t.at < i_() - 100 * ug && delete _.best[e];
			return cg(o, c), !0;
		},
		watch: function({ board: t, period: a = rp() }, o) {
			let s = ep(e, t, a), l = n[t], u = new sp(i), d = "loading", f, p = () => {
				f ?? (f = setTimeout(() => {
					f = void 0;
					let e = new Set(Object.values(c).map((e) => dd(X(e.key)))), t = u.scores().filter((e) => !u.isHidden(e.player) && (!l || ip(e.points, e.seconds, l)));
					o({
						state: d,
						rows: t.map((t, n) => ({
							...t,
							place: n + 1,
							own: e.has(t.player)
						}))
					});
				}, e_));
			}, m = function(e, t, n, r) {
				let i = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Set(), s = !1;
				function c(e, l) {
					let u;
					try {
						u = new WebSocket(e);
					} catch {
						return;
					}
					i.add(u), u.onopen = () => u.send(JSON.stringify([
						"REQ",
						"listen",
						...t
					])), u.onmessage = ({ data: e }) => {
						if (!s) try {
							let [i, , a] = JSON.parse(String(e));
							i === "EOSE" ? (l = af, r()) : i === "EVENT" && !o.has(a.id) && rf(t, a) && tf(a) && (o.add(a.id), n(a));
						} catch {}
					}, u.onclose = () => {
						if (i.delete(u), s) return;
						let t = setTimeout(() => {
							a.delete(t), c(e, Math.min(l * 2, of));
						}, l);
						a.add(t);
					};
				}
				return e.forEach((e) => c(e, af)), () => {
					s = !0, a.forEach(clearTimeout), i.forEach((e) => e.close());
				};
			}(r, [{
				kinds: [sf],
				"#p": [i],
				"#d": [s],
				limit: n_
			}, {
				kinds: [cf],
				authors: [i],
				"#d": [lf],
				limit: 1
			}], (e) => {
				u.add(e) && p();
			}, () => {
				d !== "ready" && (d = "ready", p());
			}), h = setTimeout(() => {
				d === "loading" && (d = "offline", p());
			}, t_);
			return () => {
				m(), clearTimeout(h), clearTimeout(f);
			};
		},
		hasEntries: () => Object.keys(c).length > 0,
		removeAll: function() {
			for (let e of Object.values(c)) {
				let t = dd(X(e.key));
				for (let [n, { at: r }] of Object.entries(e.best)) {
					let a = Math.max(i_(), r + 1);
					l(e, sf, a, [["d", n], ["p", i]], ""), l(e, dg, a, [["a", `${sf}:${t}:${n}`], ["k", String(sf)]], "");
				}
			}
			c = {}, lg(o);
		}
	};
}
var i_ = () => Math.floor(Date.now() / 1e3);
// node_modules/@noble/ciphers/utils.js
function a_(e) {
	return e instanceof Uint8Array || ArrayBuffer.isView(e) && e.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in e && e.BYTES_PER_ELEMENT === 1;
}
var o_ = (e) => e ? `"${e}" ` : "";
function s_(e, t = "") {
	if (typeof e != "boolean") throw TypeError(o_(t) + "expected boolean, got type=" + typeof e);
	return e;
}
function c_(e, t = "") {
	if (typeof e != "number") throw TypeError(o_(t) + "expected number, got " + typeof e);
	if (!Number.isSafeInteger(e) || e < 0) throw RangeError(o_(t) + "expected integer >= 0, got " + e);
	return e;
}
function l_(e, t, n = "") {
	if (a_(e) && (t === void 0 || e.length === t)) return e;
	t !== void 0 && c_(t, "length");
	let r = a_(e), i = t === void 0 ? "" : ` of length ${t}`, a = r ? `length=${e.length}` : `type=${typeof e}`, o = o_(n) + "expected Uint8Array" + i + ", got " + a;
	throw r ? RangeError(o) : TypeError(o);
}
var u_ = (e, t) => {
	if (typeof e != "object" || !e || Array.isArray(e)) throw TypeError(t === "object" ? "expected valid options object" : `"${t}" expected object, got type=${typeof e}`);
};
function Q(e) {
	return new Uint32Array(e.buffer, e.byteOffset, Math.floor(e.byteLength / 4));
}
function d_(...e) {
	for (let t = 0; t < e.length; t++) e[t].fill(0);
}
var e1 = new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68;
function t1(e) {
	return e << 24 & 0xff000000 | e << 8 & 0xff0000 | e >>> 8 & 65280 | e >>> 24 & 255;
}
var n1 = e1 ? (e) => e : function(e) {
	for (let t = 0; t < e.length; t++) e[t] = t1(e[t]);
	return e;
};
function r1(e, t, n = !0) {
	if (t === void 0) return new Uint8Array(e);
	if (l_(t, e, "output"), n && !i1(t)) throw Error("invalid output, must be aligned");
	return t;
}
function i1(e) {
	return e.byteOffset % 4 == 0;
}
function a1(e) {
	return Uint8Array.from(l_(e));
}
// node_modules/@noble/ciphers/_arx.js
var o1 = (e) => Uint8Array.from(e.split(""), (e) => e.charCodeAt(0)), s1 = /* @__PURE__ */ n1(Q(o1("expand 16-byte k"))), c1 = /* @__PURE__ */ n1(Q(o1("expand 32-byte k")));
function $(e, t) {
	return e << t | e >>> 32 - t;
}
var l1 = 2 ** 32 - 1, u1 = /* @__PURE__ */ Uint32Array.of();
function d1(e, t, n, r, i, a, o, s) {
	let c = i.length, l = /* @__PURE__ */ new Uint8Array(64), u = Q(l), d = e1 && i1(i) && i1(a), f = d ? Q(i) : u1, p = d ? Q(a) : u1;
	if (e1) for (let m = 0; m < c; o++) {
		if (e(t, n, r, u, o, s), o >= l1) throw Error("arx: counter overflow");
		let h = Math.min(64, c - m);
		if (d && h === 64) {
			let e = m / 4;
			if (m % 4 != 0) throw Error("arx: invalid block position");
			for (let t = 0, n; t < 16; t++) n = e + t, p[n] = f[n] ^ u[t];
			m += 64;
		} else {
			for (let e = 0, t; e < h; e++) t = m + e, a[t] = i[t] ^ l[e];
			m += h;
		}
	}
	else for (let d = 0; d < c; o++) {
		if (e(t, n, r, u, o, s), n1(u), o >= l1) throw Error("arx: counter overflow");
		let f = Math.min(64, c - d);
		for (let e = 0, t; e < f; e++) t = d + e, a[t] = i[t] ^ l[e];
		d += f;
	}
}
var e0 = /* @__PURE__ */ function(e, t) {
	let { allowShortKeys: n, extendNonceFn: r, counterLength: i, counterRight: a, rounds: o } = function(e, t) {
		return u_(e, "defaults"), u_(t, "opts"), Object.assign(e, t);
	}({
		allowShortKeys: !1,
		counterLength: 8,
		counterRight: !1,
		rounds: 20
	}, t);
	if (typeof e != "function") throw Error("core must be a function");
	return c_(i), c_(o), s_(a), s_(n), (t, s, c, l, u = 0) => {
		l_(t, void 0, "key"), l_(s, void 0, "nonce"), l_(c, void 0, "data");
		let d = c.length, f = l !== void 0;
		if (l = r1(d, l, !1), f && function(e, t) {
			if (function(e, t) {
				return !e.byteLength || !t.byteLength ? !1 : e.buffer === t.buffer && e.byteOffset < t.byteOffset + t.byteLength && t.byteOffset < e.byteOffset + e.byteLength;
			}(e, t) && e.byteOffset < t.byteOffset) throw Error("complex overlap of input and output is not supported");
		}(c, l), c_(u), u < 0 || u >= l1) throw Error("arx: counter overflow");
		let p = [], m = t.length, h, g;
		if (m === 32) p.push(h = a1(t)), g = c1;
		else if (m === 16 && n) (h = /* @__PURE__ */ new Uint8Array(32)).set(t), h.set(t, 16), g = s1, p.push(h);
		else throw l_(t, 32, "arx key"), Error("invalid key size");
		e1 && i1(s) || p.push(s = a1(s));
		let _ = Q(h);
		if (r) {
			if (s.length !== 24) throw Error("arx: extended nonce must be 24 bytes");
			let e = s.subarray(0, 16);
			if (e1) r(g, _, Q(e), _);
			else {
				let t = n1(Uint32Array.from(g));
				r(t, _, Q(e), _), d_(t), n1(_);
			}
			s = s.subarray(16);
		} else e1 || n1(_);
		let v = 16 - i;
		if (v !== s.length) throw Error(`arx: nonce must be ${v} or 16 bytes`);
		if (v !== 12) {
			let e = /* @__PURE__ */ new Uint8Array(12);
			e.set(s, a ? 0 : 12 - s.length), s = e, p.push(s);
		}
		let y = n1(Q(s));
		try {
			return d1(e, g, _, y, c, l, u, o), l;
		} finally {
			d_(...p);
		}
	};
}(
	// node_modules/@noble/ciphers/chacha.js
	function(e, t, n, r, i, a = 20) {
		let o = e[0], s = e[1], c = e[2], l = e[3], u = t[0], d = t[1], f = t[2], p = t[3], m = t[4], h = t[5], g = t[6], _ = t[7], v = n[0], y = n[1], b = n[2], x = o, S = s, C = c, w = l, T = u, E = d, D = f, O = p, k = m, A = h, j = g, M = _, N = i, P = v, F = y, I = b;
		for (let e = 0; e < a; e += 2) x = x + T | 0, N = $(N ^ x, 16), k = k + N | 0, T = $(T ^ k, 12), x = x + T | 0, N = $(N ^ x, 8), k = k + N | 0, T = $(T ^ k, 7), S = S + E | 0, P = $(P ^ S, 16), A = A + P | 0, E = $(E ^ A, 12), S = S + E | 0, P = $(P ^ S, 8), A = A + P | 0, E = $(E ^ A, 7), C = C + D | 0, F = $(F ^ C, 16), j = j + F | 0, D = $(D ^ j, 12), C = C + D | 0, F = $(F ^ C, 8), j = j + F | 0, D = $(D ^ j, 7), w = w + O | 0, I = $(I ^ w, 16), M = M + I | 0, O = $(O ^ M, 12), w = w + O | 0, I = $(I ^ w, 8), M = M + I | 0, O = $(O ^ M, 7), x = x + E | 0, I = $(I ^ x, 16), j = j + I | 0, E = $(E ^ j, 12), x = x + E | 0, I = $(I ^ x, 8), j = j + I | 0, E = $(E ^ j, 7), S = S + D | 0, N = $(N ^ S, 16), M = M + N | 0, D = $(D ^ M, 12), S = S + D | 0, N = $(N ^ S, 8), M = M + N | 0, D = $(D ^ M, 7), C = C + O | 0, P = $(P ^ C, 16), k = k + P | 0, O = $(O ^ k, 12), C = C + O | 0, P = $(P ^ C, 8), k = k + P | 0, O = $(O ^ k, 7), w = w + T | 0, F = $(F ^ w, 16), A = A + F | 0, T = $(T ^ A, 12), w = w + T | 0, F = $(F ^ w, 8), A = A + F | 0, T = $(T ^ A, 7);
		let L = 0;
		r[L++] = o + x | 0, r[L++] = s + S | 0, r[L++] = c + C | 0, r[L++] = l + w | 0, r[L++] = u + T | 0, r[L++] = d + E | 0, r[L++] = f + D | 0, r[L++] = p + O | 0, r[L++] = m + k | 0, r[L++] = h + A | 0, r[L++] = g + j | 0, r[L++] = _ + M | 0, r[L++] = i + N | 0, r[L++] = v + P | 0, r[L++] = y + F | 0, r[L++] = b + I | 0;
	},
	{
		counterRight: !1,
		counterLength: 4,
		allowShortKeys: !1
	}
), 
// node_modules/nostr-tools/node_modules/@noble/hashes/hmac.js
t0 = class {
	constructor(e, t) {
		if (N(this, "oHash", void 0), N(this, "iHash", void 0), N(this, "blockLen", void 0), N(this, "outputLen", void 0), N(this, "canXOF", !1), N(this, "finished", !1), N(this, "destroyed", !1), cl(e), sl(t, void 0, "key"), this.iHash = e.create(), typeof this.iHash.update != "function") throw Error("expected Hash instance");
		this.blockLen = this.iHash.blockLen, this.outputLen = this.iHash.outputLen;
		let n = this.blockLen, r = new Uint8Array(n);
		r.set(t.length > n ? e.create().update(t).digest() : t);
		for (let e = 0; e < r.length; e++) r[e] ^= 54;
		this.iHash.update(r), this.oHash = e.create();
		for (let e = 0; e < r.length; e++) r[e] ^= 106;
		this.oHash.update(r), tu(r);
	}
	update(e) {
		return dl(this), this.iHash.update(e), this;
	}
	digestInto(e) {
		dl(this), eu(e, this), this.finished = !0;
		let t = e.subarray(0, this.outputLen);
		this.iHash.digestInto(t), this.oHash.update(t), this.oHash.digestInto(t), this.destroy();
	}
	digest() {
		let e = new Uint8Array(this.oHash.outputLen);
		return this.digestInto(e), e;
	}
	_cloneInto(e) {
		e || (e = Object.create(Object.getPrototypeOf(this), {}));
		let { oHash: t, iHash: n, finished: r, destroyed: i, blockLen: a, outputLen: o, canXOF: s } = this;
		return e = e, e.finished = r, e.destroyed = i, e.blockLen = a, e.outputLen = o, e.canXOF = s, e.oHash = t._cloneInto(e.oHash), e.iHash = n._cloneInto(e.iHash), e;
	}
	clone() {
		return this._cloneInto();
	}
	destroy() {
		this.destroyed = !0, this.oHash.destroy(), this.iHash.destroy();
	}
}, n0 = /* @__PURE__ */ (() => {
	let e = ((e, t, n) => new t0(e, t).update(n).digest());
	return e.create = (e, t) => new t0(e, t), e;
})(), r0 = /* @__PURE__ */ Uint8Array.of(0), i0 = /* @__PURE__ */ Uint8Array.of();
function a0(e, t, n, r = 32, i) {
	cl(e), ol(r, "length"), sl(t, void 0, "prk");
	let a = e.outputLen;
	if (t.length < a) throw Error("\"prk\" must be at least HashLen octets");
	if (r > 255 * a) throw Error("Length must be <= 255*HashLen");
	let o = Math.ceil(r / a);
	if (n === void 0 ? n = i0 : sl(n, void 0, "info"), !o) return i && tu(t), /* @__PURE__ */ new Uint8Array();
	let s = i && o === 1 ? t : new Uint8Array(o * a), { iHash: c, oHash: l } = n0.create(e, t), u = i ? t : new Uint8Array(a), d = o > 1 ? i?.iHash || e.create() : void 0;
	for (let e = 0; e < o - 1; e++) {
		r0[0] = e + 1;
		let t = c._cloneInto(d);
		e && t.update(u), t.update(n).update(r0).digestInto(u), l._cloneInto(d).update(u).digestInto(u), s.set(u, a * e);
	}
	if (r0[0] = o, o > 1 && c.update(u), c.update(n).update(r0).digestInto(u), l.update(u).digestInto(u), s.set(u, a * (o - 1)), c.destroy(), l.destroy(), d?.destroy(), u !== s && tu(u), tu(r0), r === s.length) return s;
	let f = s.slice(0, r);
	return tu(s), f;
}
new TextDecoder("utf-8");
var o0 = new TextEncoder(), s0 = 1, c0 = 0xffffffff, l0 = 65536;
function u0(e, t, n = cu(32)) {
	let { chacha_key: r, chacha_nonce: i, hmac_key: a } = function(e, t) {
		let n = a0(id, e, t, 76);
		return {
			chacha_key: n.subarray(0, 32),
			chacha_nonce: n.subarray(32, 44),
			hmac_key: n.subarray(44, 76)
		};
	}(t, n), o = e0(r, i, function(e) {
		let t = o0.encode(e), n = t.length;
		if (n < s0 || n > c0) throw Error("invalid plaintext size: must be between 1 and 4294967295 bytes");
		return ou(n >= l0 ? ou(new Uint8Array([0, 0]), function(e) {
			if (!Number.isSafeInteger(e) || e < l0 || e > c0) throw Error("invalid plaintext size: must be between 65536 and 4294967295 bytes");
			let t = /* @__PURE__ */ new Uint8Array(4);
			return new DataView(t.buffer).setUint32(0, e, !1), t;
		}(n)) : function(e) {
			if (!Number.isSafeInteger(e) || e < s0 || e > 65535) throw Error("invalid plaintext size: must be between 1 and 65535 bytes");
			let t = /* @__PURE__ */ new Uint8Array(2);
			return new DataView(t.buffer).setUint16(0, e, !1), t;
		}(n), t, new Uint8Array(function(e) {
			if (!Number.isSafeInteger(e) || e < 1) throw Error("expected positive integer");
			if (e <= 32) return 32;
			let t = 2 ** (Math.floor(Math.log2(e - 1)) + 1), n = t <= 256 ? 32 : t / 8;
			return n * (Math.floor((e - 1) / n) + 1);
		}(n) - n));
	}(e)), s = function(e, t, n) {
		if (n.length !== 32) throw Error("AAD associated data must be 32 bytes");
		return n0(id, e, ou(n, t));
	}(a, o, n);
	return ah.encode(ou(new Uint8Array([2]), n, o, s));
}
// src/sdk/device.ts
var d0 = (e, t) => e.find(([, e]) => e.test(t))?.[0] ?? "other", 
// src/sdk/tracker.ts
ev = 86400, tv = 1e4, nv = 2e3, rv = 5, iv = 30, av = 30, ov = 300;
function sv({ app: e, adminKey: t, relays: n = ls }) {
	if (!a(e)) throw Error("app: lower-case letters, digits and hyphens only");
	let r = ig(t), i = {
		player: `cm:${e}:player`,
		ref: `cm:${e}:ref`,
		outbox: `cm:${e}:outbox`
	}, s = new og(n, i.outbox), u = ud(), d = (
	// node_modules/nostr-tools/node_modules/@noble/hashes/hkdf.js
	function(e, t, n) {
		return cl(e), n === void 0 && (n = new Uint8Array(e.outputLen)), n0(e, n, t);
	})(id, nc.getSharedSecret(u, X("02" + r)).subarray(1, 33), o0.encode("nip44-v2")), f = lv(), p = !1, m = "", h, g = [], _, v, y = null, b = av, x = 0;
	function S() {
		T() >= b && (E(), b = ov), w();
	}
	function C(e, t = {}) {
		if (!p) return;
		let n = c({
			n: e,
			t: cv(),
			d: t
		});
		n ? (g.push(n), clearTimeout(v), v = setTimeout(w, nv)) : console.warn(`Crypto Manager: event "${e}" has an invalid format`);
	}
	function w() {
		if (clearTimeout(v), p && g.length !== 0) try {
			let t = l({
				v: 1,
				app: e,
				s: f,
				p: m,
				ref: h,
				ev: g
			});
			if (g = [], !t) return;
			let n = cv();
			s.add(ef({
				kind: 4711,
				created_at: n,
				tags: [["p", r], ["expiration", String(n + 100 * ev)]],
				content: u0(JSON.stringify(t), d)
			}, u));
		} catch (e) {
			console.warn("Crypto Manager:", e);
		}
	}
	let T = () => y === null ? 0 : Math.round((Date.now() - y) / 1e3);
	function E() {
		let e = T();
		e > 0 && C("active", { seconds: e }), y = y === null ? null : Date.now();
	}
	function D(e, t) {
		p && x++ < rv && C("error", {
			type: e instanceof Error ? e.name : "unknown",
			at: t
		});
	}
	return document.addEventListener("visibilitychange", () => {
		p && (document.visibilityState === "visible" ? y = Date.now() : (E(), y = null, w()));
	}), addEventListener("error", (e) => D(e.error, e.filename ? `${e.filename.split(/[?#]/)[0].split("/").pop()}:${e.lineno}` : "unknown")), addEventListener("unhandledrejection", (e) => D(e.reason, "promise")), {
		consent: function(e) {
			if (!e) {
				p = !1, g = [], clearInterval(_), clearTimeout(v), s.discard(), lg(i.player), lg(i.ref);
				return;
			}
			if (p) return;
			p = !0;
			let t = sg(i.player);
			m = t ?? lv(), cg(i.player, m), h = function() {
				let e = new URLSearchParams(location.search).get("ref");
				if (o(e)) return cg(i.ref, {
					ref: e,
					until: cv() + iv * ev
				}), e;
				let t = sg(i.ref);
				return t && t.until > cv() && o(t.ref) ? t.ref : void 0;
			}(), y = document.visibilityState === "visible" ? Date.now() : null, _ = setInterval(S, tv), s.resend(), C("session_start", {
				from: function() {
					try {
						let { host: e } = new URL(document.referrer);
						return e === location.host ? void 0 : e;
					} catch {}
				}(),
				lang: navigator.language,
				returning: !!t,
				...function() {
					let { userAgent: e, maxTouchPoints: t } = navigator, n = matchMedia("(pointer: coarse)").matches, r = /Tizen|Web0S|SMART-TV|SmartTV|AppleTV|GoogleTV/i.test(e), i = /Macintosh/.test(e) && t > 1;
					return {
						device: r ? "tv" : n ? Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet" : "desktop",
						os: i ? "iOS" : d0([
							["TV", /Tizen|Web0S/],
							["Windows", /Windows/],
							["iOS", /iPhone|iPad|iPod/],
							["Android", /Android/],
							["macOS", /Mac OS X/],
							["ChromeOS", /CrOS/],
							["Linux", /Linux/]
						], e),
						browser: d0([
							["Edge", /Edg/],
							["Opera", /OPR/],
							["Samsung Internet", /SamsungBrowser/],
							["Firefox", /Firefox|FxiOS/],
							["Chrome", /Chrome|CriOS/],
							["Safari", /Safari/]
						], e)
					};
				}()
			});
		},
		track: C,
		score: function({ board: e, points: t, seconds: n, nickname: r, wallet: i }) {
			C("score", {
				board: e,
				points: t,
				seconds: n,
				nickname: r,
				wallet: o(i) ? i : void 0
			}), w();
		},
		flush: w
	};
}
var cv = () => Math.floor(Date.now() / 1e3);
function lv() {
	return Array.from(crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(12)), (e) => e.toString(16).padStart(2, "0")).join("");
}
export { ls as DEFAULT_RELAYS, r as createLeaderboard, sv as createTracker };

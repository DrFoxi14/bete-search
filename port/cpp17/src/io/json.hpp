// IDSR · port C++17 · JSON: scriere (numere în cea mai scurtă formă exactă, chei în ordinea dată de apelant) și o
// citire minimă (antetul cererii). Doar STL.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <cmath>
#include <map>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

#include "../js/js.hpp"

namespace io {

// ------------------------------------------------------------------ scriere
class JW {
public:
	std::string out;
	void beginObj() { sep(); out += '{'; first.push_back(true); }
	void endObj() { out += '}'; first.pop_back(); }
	void beginArr() { sep(); out += '['; first.push_back(true); }
	void endArr() { out += ']'; first.pop_back(); }
	void key(const char* k) { sep(); str_(k); out += ':'; pendingValue = true; }
	void num(double v) {
		if (!std::isfinite(v)) throw std::runtime_error("JSON: valoare ne-finită (nu se scrie null în tăcere)");
		sep(); out += js::shortest(v);
	}
	void integer(long long v) { sep(); out += std::to_string(v); }
	void boolean(bool b) { sep(); out += b ? "true" : "false"; }
	void null() { sep(); out += "null"; }
	void str(const std::string& s) { sep(); str_(s); }
	// prescurtări
	void kn(const char* k, double v) { key(k); num(v); }
	void ki(const char* k, long long v) { key(k); integer(v); }
	void kb(const char* k, bool b) { key(k); boolean(b); }
	void ks(const char* k, const std::string& s) { key(k); str(s); }
	void raw(const std::string& s) { sep(); out += s; }

private:
	std::vector<bool> first;
	bool pendingValue = false;
	void sep() {
		if (pendingValue) { pendingValue = false; return; }
		if (!first.empty()) { if (!first.back()) out += ','; first.back() = false; }
	}
	void str_(const std::string& s) {
		out += '"';
		for (unsigned char c : s) {
			if (c == '"') out += "\\\"";
			else if (c == '\\') out += "\\\\";
			else if (c < 0x20) { char b[8]; std::snprintf(b, sizeof(b), "\\u%04x", c); out += b; }
			else out += (char)c;
		}
		out += '"';
	}
};

// ------------------------------------------------------------------ citire minimă
struct JV {
	enum Kind { Null, Bool, Num, Str, Arr, Obj } kind = Null;
	bool b = false;
	double n = 0;
	std::string s;
	std::vector<JV> a;
	std::vector<std::pair<std::string, JV>> o;
	const JV* get(const std::string& k) const { for (auto& kv : o) if (kv.first == k) return &kv.second; return nullptr; }
};

class JR {
public:
	explicit JR(const std::string& t) : t(t) {}
	JV parse() { JV v = value(); ws(); if (i != t.size()) fail("text după valoare"); return v; }

private:
	const std::string& t;
	size_t i = 0;
	[[noreturn]] void fail(const char* m) { throw std::runtime_error(std::string("JSON: ") + m + " la poziția " + std::to_string(i)); }
	void ws() { while (i < t.size() && (t[i] == ' ' || t[i] == '\t' || t[i] == '\n' || t[i] == '\r')) i++; }
	JV value() {
		ws();
		if (i >= t.size()) fail("sfârșit neașteptat");
		char c = t[i];
		JV v;
		if (c == '{') {
			v.kind = JV::Obj; i++; ws();
			if (i < t.size() && t[i] == '}') { i++; return v; }
			for (;;) {
				ws(); std::string k = string_(); ws();
				if (i >= t.size() || t[i] != ':') fail("lipsește ':'");
				i++; JV x = value(); v.o.emplace_back(k, std::move(x)); ws();
				if (i < t.size() && t[i] == ',') { i++; continue; }
				if (i < t.size() && t[i] == '}') { i++; break; }
				fail("obiect neterminat");
			}
		} else if (c == '[') {
			v.kind = JV::Arr; i++; ws();
			if (i < t.size() && t[i] == ']') { i++; return v; }
			for (;;) {
				v.a.push_back(value()); ws();
				if (i < t.size() && t[i] == ',') { i++; continue; }
				if (i < t.size() && t[i] == ']') { i++; break; }
				fail("tablou neterminat");
			}
		} else if (c == '"') { v.kind = JV::Str; v.s = string_(); }
		else if (t.compare(i, 4, "true") == 0) { v.kind = JV::Bool; v.b = true; i += 4; }
		else if (t.compare(i, 5, "false") == 0) { v.kind = JV::Bool; v.b = false; i += 5; }
		else if (t.compare(i, 4, "null") == 0) { v.kind = JV::Null; i += 4; }
		else {
			const char* s0 = t.c_str() + i; char* e = nullptr;
			v.kind = JV::Num; v.n = std::strtod(s0, &e); // strtod: rotunjire corectă (același double ca JSON.parse)
			if (e == s0) fail("număr invalid");
			i += (size_t)(e - s0);
		}
		return v;
	}
	std::string string_() {
		if (t[i] != '"') fail("lipsește '\"'");
		i++; std::string s;
		while (i < t.size() && t[i] != '"') {
			if (t[i] == '\\') {
				i++; if (i >= t.size()) fail("escape neterminat");
				char c = t[i++];
				if (c == 'n') s += '\n'; else if (c == 't') s += '\t'; else if (c == 'r') s += '\r'; else if (c == 'b') s += '\b'; else if (c == 'f') s += '\f';
				else if (c == 'u') {
					if (i + 4 > t.size()) fail("\\u neterminat");
					unsigned cp = (unsigned)std::stoul(t.substr(i, 4), nullptr, 16); i += 4;
					if (cp >= 0xD800 && cp <= 0xDBFF && i + 6 <= t.size() && t[i] == '\\' && t[i + 1] == 'u') {
						unsigned lo = (unsigned)std::stoul(t.substr(i + 2, 4), nullptr, 16); i += 6;
						cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
					}
					if (cp < 0x80) s += (char)cp;
					else if (cp < 0x800) { s += (char)(0xC0 | (cp >> 6)); s += (char)(0x80 | (cp & 0x3F)); }
					else if (cp < 0x10000) { s += (char)(0xE0 | (cp >> 12)); s += (char)(0x80 | ((cp >> 6) & 0x3F)); s += (char)(0x80 | (cp & 0x3F)); }
					else { s += (char)(0xF0 | (cp >> 18)); s += (char)(0x80 | ((cp >> 12) & 0x3F)); s += (char)(0x80 | ((cp >> 6) & 0x3F)); s += (char)(0x80 | (cp & 0x3F)); }
				} else s += c;
			} else s += t[i++];
		}
		if (i >= t.size()) fail("șir neterminat");
		i++;
		return s;
	}
};

} // namespace io

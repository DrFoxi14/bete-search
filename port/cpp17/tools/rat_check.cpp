// IDSR · port C++17 · verificarea aritmeticii exacte a Stratului 4 (src/brain/rat.hpp), față de BigInt din Node
// (test/brain-cpp.js). Nu face parte din motor.
//   stdin : o operație pe linie, operanzii separați prin spațiu:
//           norm a · add a b · sub a b · mul a b · div a b · cmp a b · pow2 k   (Rat: "n" sau "n/d")
//           sum a b c …                                                          (RatSum: totalul unei măsuri)
//           nadd a b · nmul a b                                                   (BigNat: zecimal)
//   stdout: rezultatul pe o linie — fracția redusă, -1 / 0 / 1 (cmp), naturalul zecimal — sau „depășire” (rezultatul
//           redus nu încape în 64 de biți), „zero” (împărțire la zero), „invalid” (operand greșit).
//   rat_check --version → amprenta surselor (aceeași ca la idsr)
#include <cstdio>
#include <cstring>
#include <iostream>
#include <sstream>
#include <string>

#include "../src/brain/rat.hpp"

#ifndef IDSR_SRC_FP
#define IDSR_SRC_FP "necunoscută"
#endif

using brain::BigNat;
using brain::Rat;

int main(int argc, char** argv) {
	if (argc == 2 && !std::strcmp(argv[1], "--version")) { std::printf("{\"src\":\"%s\"}\n", IDSR_SRC_FP); return 0; }
	if (argc != 1) { std::fprintf(stderr, "folosire: rat_check < operații  |  rat_check --version\n"); return 2; }
	std::ios::sync_with_stdio(false);
	std::string line;
	while (std::getline(std::cin, line)) {
		std::istringstream in(line);
		std::string op, a, b;
		in >> op >> a >> b;
		std::string r;
		try {
			if (op == "norm") r = Rat::parse(a).str();
			else if (op == "add") r = (Rat::parse(a) + Rat::parse(b)).str();
			else if (op == "sub") r = (Rat::parse(a) - Rat::parse(b)).str();
			else if (op == "mul") r = (Rat::parse(a) * Rat::parse(b)).str();
			else if (op == "div") r = (Rat::parse(a) / Rat::parse(b)).str();
			else if (op == "cmp") r = std::to_string(cmp(Rat::parse(a), Rat::parse(b)));
			else if (op == "pow2") r = Rat::pow2neg(std::stoi(a)).str();
			else if (op == "sum") {
				brain::RatSum S;
				std::istringstream all(line);
				std::string t;
				all >> t;
				while (all >> t) S.add(Rat::parse(t));
				r = S.value().str();
			}
			else if (op == "nadd") r = (BigNat::parse(a) + BigNat::parse(b)).str();
			else if (op == "nmul") r = (BigNat::parse(a) * BigNat::parse(b)).str();
			else r = "invalid";
		} catch (const brain::Overflow&) { r = "depășire"; }
		catch (const std::domain_error&) { r = "zero"; }
		catch (const std::exception&) { r = "invalid"; }
		std::cout << r << '\n';
	}
	return 0;
}

/* engine2 · Render-and-Subtract: fiecare obiect detectat se redesenează matematic (liniile portativului cu grosimea
   lor măsurată, tija ca fâșie de grosimea ei, capul ca elipsa momentelor, capul gol ca elipsa cavității plus inelul,
   grinda ca bandă de grosimea ei, bara ca fâșie) cu toleranța unui jumătăți de pix (½ w) și se scade din cerneala
   brută. Ce rămâne e cerneala reziduală reală. */
#include "core.hpp"

namespace e2 {

static void capsule(Page& P, Pt a, Pt b, double r, uint8_t cls, int id) {
	int x0 = std::max(0, (int)std::floor(std::min(a.x, b.x) - r)), x1 = std::min(P.W - 1, (int)std::ceil(std::max(a.x, b.x) + r));
	int y0 = std::max(0, (int)std::floor(std::min(a.y, b.y) - r)), y1 = std::min(P.H - 1, (int)std::ceil(std::max(a.y, b.y) + r));
	Pt d = b - a;
	double L2 = dot(d, d), r2 = r * r;
	for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
		Pt p{(double)x, (double)y};
		double t = L2 > 0 ? std::max(0.0, std::min(1.0, dot(p - a, d) / L2)) : 0;
		Pt e = a + d * t - p;
		if (dot(e, e) <= r2) { size_t i = (size_t)y * P.W + x; if (!P.rendered[i]) { P.rendered[i] = cls; P.owner[i] = id; } }
	}
}

static void ellipse(Page& P, Pt c, double ra, double rb, double ang, uint8_t cls, int id) {
	double R = std::max(ra, rb), ca = std::cos(ang), sa = std::sin(ang);
	for (int y = std::max(0, (int)std::floor(c.y - R)); y <= std::min(P.H - 1, (int)std::ceil(c.y + R)); y++)
		for (int x = std::max(0, (int)std::floor(c.x - R)); x <= std::min(P.W - 1, (int)std::ceil(c.x + R)); x++) {
			double dx = x - c.x, dy = y - c.y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
			if ((u * u) / (ra * ra) + (v * v) / (rb * rb) <= 1) { size_t i = (size_t)y * P.W + x; if (!P.rendered[i]) { P.rendered[i] = cls; P.owner[i] = id; } }
		}
}

// liniile suplimentare ale unui cap din afara portativului: câte una pe fiecare treaptă de linie de la portativ până la el
static void ledgers(Page& P, int id, Pt c, double hw) {
	const Staff* f = nullptr;
	double bd = 1e18;
	for (const Staff& s : P.staves) { const double d = std::fabs(c.y - 0.5 * (s.yAt(0, c.x) + s.yAt(4, c.x))); if (d < bd) { bd = d; f = &s; } }
	if (!f) return;
	const double y0 = f->yAt(0, c.x), y4 = f->yAt(4, c.x), st = (y4 - y0) / 4, p = (c.y - y0) / st;
	const Pt e = P.d0 * (hw + 0.6 * P.cal.S);
	for (int l = -1; l >= p - 0.25; l--) capsule(P, Pt{c.x, y0 + l * st} - e, Pt{c.x, y0 + l * st} + e, 0.5 * P.cal.tl + 0.5 * P.cal.w, R_HEAD, id);
	for (int l = 5; l <= p + 0.25; l++) capsule(P, Pt{c.x, y0 + l * st} - e, Pt{c.x, y0 + l * st} + e, 0.5 * P.cal.tl + 0.5 * P.cal.w, R_HEAD, id);
}

void renderSubtract(Page& P) {
	const int W = P.W;
	const double S = P.cal.S, m = 0.5 * P.cal.w;
	P.rendered.assign((size_t)W * P.H, 0);
	P.owner.assign((size_t)W * P.H, -1);
	for (size_t i = 0; i < P.heads.size(); i++) {
		const Head& h = P.heads[i];
		if (h.face) { // (capul recitit: chiar forma învățată, cu aceeași toleranță)
			const Face& F = P.faces[h.face - 1];
			const int r = (int)std::ceil(m), nx = 2 * F.RX + 1, ny = 2 * F.RY + 1;
			for (int iy = 0; iy < ny; iy++) for (int ix = 0; ix < nx; ix++) if (F.v[(size_t)iy * nx + ix] == 1) {
				const Pt q = h.c + P.d0 * (ix - F.RX - F.cx) + P.n0 * (double)(iy - F.RY);
				for (int dy = -r; dy <= r; dy++) for (int dx = -r; dx <= r; dx++) {
					const int x = (int)std::lround(q.x) + dx, y = (int)std::lround(q.y) + dy;
					if (x < 0 || y < 0 || x >= W || y >= P.H) continue;
					const size_t j = (size_t)y * W + x;
					if (!P.rendered[j]) { P.rendered[j] = R_HEAD; P.owner[j] = (int)i; }
				}
			}
			ledgers(P, (int)i, h.c, F.hw);
			continue;
		}
		double g = h.hollow ? h.ring + m : P.cal.w; // conturul mâzgălit al unui cap plin e o trăsătură de pix în jurul miezului
		ellipse(P, h.c, h.a + g, h.b + g, h.ang, R_HEAD, (int)i);
	}
	for (size_t i = 0; i < P.stems.size(); i++) {
		const Stem& st = P.stems[i];
		// tija se redesenează din capătul liber până la cel mai îndepărtat cap al ei, pe propria axă
		Pt u = (st.root - st.tip) * (1 / norm(st.root - st.tip));
		double reach = norm(st.root - st.tip);
		for (int hi : st.heads) reach = std::max(reach, std::min(dot(P.heads[hi].c - st.tip, u), norm(st.root - st.tip) + 5 * S));
		capsule(P, st.tip, st.tip + u * reach, 0.5 * st.s.w + m, R_STEM, (int)i);
	}
	for (size_t i = 0; i < P.beams.size(); i++) { const Beam& b = P.beams[i]; for (size_t k = 1; k < b.pts.size(); k++) capsule(P, b.pts[k - 1], b.pts[k], 0.5 * b.t + m, R_BEAM, (int)i); }
	for (size_t i = 0; i < P.bars.size(); i++) capsule(P, P.bars[i].s.a, P.bars[i].s.b, 0.5 * P.bars[i].s.w + m, R_BAR, (int)i);
	for (size_t si = 0; si < P.staves.size(); si++) for (int li = 0; li < 5; li++) {
		const Staff& st = P.staves[si];
		const StaffLine& L = st.L[li];
		double half = 0.5 * L.th + m;
		for (int i = 0; i < (int)L.y.size(); i++) {
			int x = st.x0 + i;
			for (int y = std::max(0, (int)std::ceil(L.y[i] - half)); y <= std::min(P.H - 1, (int)std::floor(L.y[i] + half)); y++) {
				size_t j = (size_t)y * W + x;
				if (!P.rendered[j]) { P.rendered[j] = R_ROW; P.owner[j] = (int)si * 5 + li; }
			}
		}
	}
	P.inkPx = P.residPx = 0;
	// rezidualul pe câmp: orice cerneală peste granulația hârtiei, cântărită cu intensitatea ei
	const double dust = std::max(0.05, 2 * P.noise);
	for (size_t i = 0; i < P.I.size(); i++) if (P.I[i] > dust) { P.inkPx += P.I[i]; if (!P.rendered[i]) P.residPx += P.I[i]; }
}

} // namespace e2

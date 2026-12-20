/* engine2 · câmpul de cerneală reală: cerneala fără liniile pure, grosimea pixului w (din rulajele orizontale ale
   trăsăturilor), cerneala închisă la scara pixului (umple găurile dintre mâzgălelile unui cap), Distance Transform
   euclidian (grosimea locală reală) și câmpul de orientare (tensorul de structură). Nimic nu se subțiază. */
#include "core.hpp"

namespace e2 {

void prepareField(Page& P) {
	const int W = P.W, H = P.H;
	const size_t N = (size_t)W * H;
	const double S = P.cal.S;
	P.inkNL.assign(N, 0);
	for (size_t i = 0; i < N; i++) P.inkNL[i] = P.ink[i] && !P.pure[i];
	runs(P.inkNL, W, H, false, P.hr);
	// w: moda (ponderată cu pixelii) a rulajelor orizontale ale trăsăturilor, sub ½ S
	std::vector<double> h((size_t)S + 2, 0);
	for (int y = 0; y < H; y++) for (int x = 0; x < W;) {
		size_t i = (size_t)y * W + x;
		if (!P.inkNL[i]) { x++; continue; }
		int L = P.hr[i];
		if (L <= S / 2) h[L] += L;
		x += L;
	}
	int b = 1;
	for (int i = 1; i < (int)h.size(); i++) if (h[i] > h[b]) b = i;
	double s = 0, sw = 0;
	for (int i = std::max(1, b - 1); i <= std::min((int)h.size() - 1, b + 1); i++) { s += i * h[i]; sw += h[i]; }
	P.cal.w = sw > 0 ? s / sw : b;
	const double w = P.cal.w;
	// închiderea cu discul de rază ½ w: golurile mai înguste decât pixul dispar, formele nu se mută
	Fv d2;
	edt(P.inkNL, W, H, d2);
	const float r2 = (float)(0.25 * w * w);
	Mask dil(N), notDil(N);
	for (size_t i = 0; i < N; i++) { dil[i] = d2[i] <= r2; notDil[i] = !dil[i]; }
	edt(notDil, W, H, d2);
	P.closed.assign(N, 0);
	for (size_t i = 0; i < N; i++) P.closed[i] = dil[i] && d2[i] > r2;
	Mask bg(N);
	for (size_t i = 0; i < N; i++) bg[i] = !P.closed[i];
	edt(bg, W, H, d2);
	P.dc.resize(N);
	for (size_t i = 0; i < N; i++) P.dc[i] = std::sqrt(d2[i]);
	// orientarea trăsăturii: tensorul de structură al cernelii (fără liniile pure), la scara pixului
	Fv I(N), gx(N), gy(N);
	for (size_t i = 0; i < N; i++) I[i] = P.inkNL[i] ? 1.f : 0.f;
	gauss(I, W, H, std::max(0.75, 0.25 * w));
	for (int y = 1; y + 1 < H; y++) for (int x = 1; x + 1 < W; x++) {
		size_t i = (size_t)y * W + x;
		gx[i] = 0.5f * (I[i + 1] - I[i - 1]);
		gy[i] = 0.5f * (I[i + W] - I[i - W]);
	}
	Fv& jxx = I;
	Fv jxy(N);
	for (size_t i = 0; i < N; i++) { jxx[i] = gx[i] * gx[i]; jxy[i] = gx[i] * gy[i]; gy[i] = gy[i] * gy[i]; }
	Fv& jyy = gy;
	const double s2 = std::max(1.0, 0.75 * w);
	gauss(jxx, W, H, s2); gauss(jxy, W, H, s2); gauss(jyy, W, H, s2);
	P.ori.assign(N, 0); P.coh.assign(N, 0);
	for (size_t i = 0; i < N; i++) {
		if (!P.inkNL[i]) continue;
		double a = jxx[i], c = jyy[i], bxy = jxy[i];
		P.ori[i] = (float)(0.5 * std::atan2(2 * bxy, a - c) + PI / 2);
		P.coh[i] = (float)(std::sqrt((a - c) * (a - c) + 4 * bxy * bxy) / (a + c + 1e-12));
	}
}

} // namespace e2

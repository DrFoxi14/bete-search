#define INTEGRAL_TEST
#include "graph.cpp"
#include <cassert>
#include <functional>

// Independent flood fill on the complement, with four-neighbour paper.
int holes(const vector<unsigned char>& image,int w,int h) {
	vector<bool> visited(image.size());
	int count=0;
	for(int i=0;i<w*h;++i) if(!image[i]&&!visited[i]) {
		vector<int> stack{i};
		bool outside=false;
		while(!stack.empty()) {
			int u=stack.back();stack.pop_back();
			if(visited[u]||image[u]) continue;
			visited[u]=true;
			int x=u%w,y=u/w;
			if(x==0||x==w-1||y==0||y==h-1) outside=true;
			if(x) stack.push_back(u-1);
			if(x+1<w) stack.push_back(u+1);
			if(y) stack.push_back(u-w);
			if(y+1<h) stack.push_back(u+w);
		}
		if(!outside) ++count;
	}
	return count;
}

int main() {
	for(int bits=0;bits<512;++bits) {
		vector<unsigned char> image(9);
		for(int i=0;i<9;++i) if(bits&(1<<i)) image[i]=255;
		for(bool flip:{false,true}) {
			Graph g(3,3,image,flip);
			assert(g.holes()==holes(image,3,3));
			vector<int> paths{0};
			function<void(int,int)> visit=[&](int i,int mask){
				mask|=1<<i;
				paths.push_back(mask);
				for(int j:g.r[i].out) visit(j,mask);
			};
			for(int i=0;i<int(g.r.size());++i) visit(i,0);
			Flow f(g);
			int best=0;
			for(int a:paths) for(int b:paths) best=max(best,__builtin_popcount(a|b));
			int score=f.augment();
			score+=f.augment();
			assert(score==best);
			auto selected=f.extract(f.history.size());
			int common=~0;
			for(int a:paths) for(int b:paths) if(__builtin_popcount(a|b)==best) common&=a|b;
			auto fixed=f.mandatory(g.r.size());
			for(int i=0;i<int(g.r.size());++i) assert(fixed[i]==bool(common&(1<<i)));
			uncross(selected,g);
			int mask=0;
			for(auto& p:selected) for(int i:p.nodes) mask|=1<<i;
			assert(__builtin_popcount(mask)==best);
		}
	}
	cout<<"512 rasters, both sweeps passed\n";
}

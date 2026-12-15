#define SHARED_TEST
#include "shared.cpp"
#include <cassert>

int main(){
	for(bool flip:{false,true}){
		// Two alternatives around a hole. Reversing the traversal preserves both.
		vector<unsigned char> pixels{0,255,0,255,0,255,0,255,0};
		Index graph(3,3,pixels,flip);
		int a=flip?graph.node(1,0):graph.node(0,1);
		int b=flip?graph.node(1,2):graph.node(2,1);
		assert(graph.walk(a,b)==2&&graph.walk(b,a)==2);
		assert(!graph.walk(a,graph.node(1,1)));
		assert(!graph.walk(a,graph.node(-1,1)));
		pixels[flip?3:1]=0;
		Index one(3,3,pixels,flip);
		auto path=[&](const Index& g){
			return flip?g.walk(g.node(1,0),g.node(1,2)):g.walk(g.node(0,1),g.node(2,1));
		};
		assert(path(one)==1);
		pixels[flip?5:7]=0;
		Index gap(3,3,pixels,flip);
		assert(!path(gap));
	}
}

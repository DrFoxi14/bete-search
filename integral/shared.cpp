#define INTEGRAL_TEST
#include "graph.cpp"

struct Index {
	Graph graph;
	vector<int> pixel;
	vector<bool> staff;
	int w,h;

	Index(int w,int h,const vector<unsigned char>& ink,bool f):
		graph(w,h,ink,f),pixel(w*h,-1),staff(graph.r.size()),w(w),h(h){
		for(int i=0;i<int(graph.r.size());++i){
			auto& r=graph.r[i];
			for(int y=r.a;y<=r.b;++y) pixel[f?r.x*w+y:y*w+r.x]=i;
		}
	}
	int node(int x,int y) const {
		return x>=0&&y>=0&&x<w&&y<h?pixel[y*w+x]:-1;
	}
	// Counts saturate at two. We only need absent, unique or ambiguous.
	int walk(int a,int b) const {
		if(a<0||b<0) return 0;
		if(a>b) swap(a,b);
		vector<unsigned char> ways(b-a+1);
		ways[0]=1;
		for(int i=a+1;i<=b;++i)
			for(int j:graph.r[i].in) if(j>=a)
				ways[i-a]=min(2,ways[i-a]+ways[j-a]);
		return ways.back();
	}
};
#ifndef SHARED_TEST
int main(int argc,char** argv){
	if(argc!=4) return 2;
	int w=stoi(argv[1]),h=stoi(argv[2]);
	bool flip=stoi(argv[3]);
	if(w<1||h<1||w>INT_MAX/h) return 2;
	vector<unsigned char> ink(w*h);
	if(!cin.read((char*)ink.data(),ink.size())) return 2;
	Index g(w,h,ink,flip),dual(w,h,ink,!flip);
	int n;
	if(!(cin>>n)||n<0)return 2;
	while(n--){
		int x,y;if(!(cin>>x>>y))return 2;
		int i=g.node(x,y);
		if(i<0) return 3;
		g.staff[i]=true;
	}
	struct Stem {int end,head,link;};
	vector<Stem> stems;
	if(!(cin>>n)||n<0)return 2;
	while(n--){
		int x,y,u,v;if(!(cin>>x>>y>>u>>v))return 2;
		stems.push_back({g.node(x,y),g.node(u,v),dual.walk(dual.node(x,y),dual.node(u,v))});
	}
	if(!(cin>>n)||n<0)return 2;
	while(n--){
		int i,x,y,u,v;if(!(cin>>i>>x>>y>>u>>v))return 2;
		auto s=stems.at(i);
		if(s.head<0||s.end<0) continue;
		auto a=g.walk(s.head,g.node(x,y));
		auto b=dual.walk(dual.node(u,v),dual.node(x,y));
		if(!a&&!b) continue;
		cout<<"H "<<i<<" "<<a<<" "<<b<<" "<<s.link<<" "<<g.staff[g.node(x,y)]<<"\n";
	}
	// Verify a monotone ink witness, never joining through a paper gap.
	int request,a,b,mid;
	while(cin>>request>>a>>mid>>b){
		auto at=[&](int pixel){return pixel>=0&&pixel<w*h?g.pixel[pixel]:-1;};
		int u=at(a),v=at(b),k=at(mid);
		if(u<0||v<0||k<0||g.staff[k])continue;
		if(u>v)swap(u,v);
		if(u<k&&k<v&&g.walk(u,k)&&g.walk(k,v))
			cout<<"B "<<request<<" "<<mid<<"\n";
	}
}
#endif
